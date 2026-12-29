const { createFeaturePage } = require('../../../utils/navigation')
const { authStore } = require('../../../store/index')
const { listWeatherCities, deleteWeatherCity } = require('../../../api/weather')

const access = createFeaturePage('life_weather')

function showError(error) {
  wx.showToast({ title: error.message || '操作失败，请重试', icon: 'none' })
}

Page({
  ...access,
  data: {
    ...access.data,
    items: [],
    selected: null,
    busy: false
  },

  current(token) {
    return !this._unloaded && token === this._load && token.version === authStore.getVersion()
  },

  async checkAccess(force) {
    const token = this._load = { version: authStore.getVersion() }
    await access.checkAccess.call(this, force)
    if (!this.current(token) || this.data.accessState !== 'ready') return
    const adcode = this._addedAdcode || (this.data.selected && this.data.selected.adcode)
    this.setData({ busy: false })
    await this.load(token, adcode)
  },

  async load(token, adcode) {
    this.setData({ accessState: 'loading' })
    try {
      const items = await listWeatherCities()
      if (!this.current(token)) return
      const selected = items.find(city => city.adcode === adcode) || items[0] || null
      this._addedAdcode = null
      this.setData({ items, selected, accessState: 'ready' })
    } catch (error) {
      if (this.current(token)) {
        this.setData({ accessState: 'error', accessMessage: error.message || '天气加载失败' })
      }
    }
  },

  selectCity(event) {
    const selected = this.data.items.find(city => city.adcode === event.detail.value)
    if (selected && !this.data.busy) this.setData({ selected })
  },

  openPicker() {
    if (this.data.busy || this._opening) return
    this._opening = true
    wx.navigateTo({
      url: '/pages/life/weather/add/index',
      events: {
        saved: ({ adcode }) => {
          this._addedAdcode = adcode
        }
      },
      fail: () => showError(new Error('无法打开添加城市页面')),
      complete: () => {
        this._opening = false
      }
    })
  },

  showCityActions() {
    const { selected, busy } = this.data
    if (!selected || busy) return
    const token = this._load
    wx.showActionSheet({
      itemList: ['删除城市'],
      itemColor: '#cf4444',
      success: ({ tapIndex }) => {
        if (tapIndex === 0 && this.current(token)) {
          return this.removeCity(selected, token)
        }
      }
    })
  },

  async removeCity(city, token) {
    try {
      const result = await wx.showModal({
        title: '删除城市',
        content: '确定删除「' + city.cityName + '」吗？',
        confirmText: '删除',
        confirmColor: '#cf4444'
      })
      if (!result.confirm || !this.current(token) || this.data.busy) return
      this.setData({ busy: true })
      await deleteWeatherCity(city.uuid)
      if (this.current(token)) await this.load(token)
    } catch (error) {
      if (this.current(token)) showError(error)
    } finally {
      if (this.current(token)) this.setData({ busy: false })
    }
  }
})
