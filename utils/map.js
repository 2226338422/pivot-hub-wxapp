const { authStore, menuStore } = require('../store/index')
const navigation = require('./navigation')

const parent = '/pages/map/favorites/index'
const overview = { longitude: 104.1, latitude: 35.6 }
const iconPath = '/assets/pivothub-dot.png'

function coordinate(point) {
  if (!point || point.longitude == null || point.latitude == null ||
      point.longitude === '' || point.latitude === '') return null
  const x = Number(point.longitude)
  const y = Number(point.latitude)
  if (!(Math.abs(x) <= 180 && Math.abs(y) <= 90)) return null
  return { longitude: Number(x.toFixed(6)), latitude: Number(y.toFixed(6)) }
}

function addressOf(point) {
  const address = (point.address || '').trim()
  const district = (point.district || '').trim()
  return address.startsWith(district) ? address : district + address
}

function marker(point, id, label = '', size = 22) {
  const item = {
    ...coordinate(point), id, iconPath, width: size, height: size,
    anchor: { x: 0.5, y: 0.5 }
  }
  if (label) {
    item.callout = {
      content: label, display: 'ALWAYS', padding: 6, borderRadius: 6,
      color: '#34373e', bgColor: '#ffffff', fontSize: 12
    }
  }
  return item
}

function locate() {
  return new Promise((resolve, reject) => {
    wx.getLocation({
      type: 'gcj02',
      success: result => resolve(coordinate(result)),
      fail: () => reject(new Error('无法定位，请检查定位权限或在地图上选点'))
    })
  })
}

function themeCenter(theme) {
  return theme && coordinate({ longitude: theme.centerLongitude, latitude: theme.centerLatitude })
}

function themeMarker(center, id) {
  return {
    ...center, id, iconPath: '/assets/theme-center.png', width: 40, height: 40,
    anchor: { x: 0.5, y: 0.99 }
  }
}

function confirmDelete(content) {
  return new Promise(resolve => wx.showModal({
    title: '确认删除', content, confirmText: '删除', confirmColor: '#c54a50',
    success: result => resolve(result.confirm),
    fail: () => resolve(false)
  }))
}

function sortValue(value) {
  const number = Number(value)
  if (!/^-?\d+$/.test(String(value).trim()) || number < -2147483648 || number > 2147483647) {
    throw new Error('排序请输入有效整数')
  }
  return number
}

function childPage() {
  return {
    data: { state: 'loading', message: '', saving: false, error: '' },

    onLoad(options) {
      this._version = authStore.getVersion()
      this._options = options
      this._channel = this.getOpenerEventChannel()
      if (this._channel && this._channel.on) {
        this._channel.on('selection', point => {
          if (this.current() && this.receivePoint) this.receivePoint(point)
        })
      }
      this.load(false)
    },

    onShow() {
      if (!this.current()) navigation.goRoot('functions')
    },

    onUnload() {
      this._unloaded = true
    },

    current() {
      return !this._unloaded && this._version === authStore.getVersion()
    },

    retry() {
      this.load(true)
    },

    async load(force) {
      if (!navigation.ensureLogin(parent)) return
      this.setData({ state: 'loading', message: '' })
      try {
        await menuStore.loadMenus(force)
        if (!this.current()) return
        if (!menuStore.canAccessPage('map_favorites', parent)) {
          this.setData({ state: 'denied', message: '你没有地点收藏权限' })
          return
        }
        await this.loadContent(this._options)
        if (this.current()) this.setData({ state: 'ready' })
      } catch (error) {
        if (this.current()) this.setData({ state: 'error', message: error.message || '加载失败' })
      }
    },

    input(event) {
      const key = event.currentTarget.dataset.key
      this.setData({ [key]: event.detail.value, error: '' })
    },

    async submit(action) {
      if (!this.current() || this.data.saving || this.data.state !== 'ready') return
      this.setData({ saving: true, error: '' })
      try {
        await action()
      } catch (error) {
        if (this.current()) this.setData({ error: error.message || '操作失败，请重试' })
      } finally {
        if (this.current()) this.setData({ saving: false })
      }
    },

    finish(result) {
      if (!this.current()) return
      if (this._channel && this._channel.emit) this._channel.emit('saved', result)
      wx.navigateBack({ fail: () => navigation.goRoot('functions') })
    }
  }
}

module.exports = {
  overview, coordinate, addressOf, marker, locate, themeCenter, themeMarker,
  confirmDelete, sortValue, childPage
}
