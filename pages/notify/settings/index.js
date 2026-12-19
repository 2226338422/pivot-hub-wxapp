const { createFeaturePage } = require('../../../utils/navigation')
const { authStore } = require('../../../store/index')
const { getNotifySettings, updateNotifySettings } = require('../../../api/notify')
const wxpusher = require('../../../api/wxpusher')

const bindings = new Map([
  ['wxpusher', {
    qrcode: wxpusher.getBindQrcode,
    status: wxpusher.getWxPusherStatus,
    unbind: wxpusher.unbindWxPusher
  }]
])

const access = createFeaturePage('notify_setting')

Page({
  ...access,
  data: {
    ...access.data,
    items: [],
    saving: false,
    visible: false,
    bindTitle: '',
    qrUrl: '',
    link: '',
    bindError: ''
  },

  current(token) {
    return !this._unloaded && this._load === token && this._version === authStore.getVersion()
  },

  async checkAccess(force) {
    const token = {}
    this._load = token
    this._version = authStore.getVersion()
    await access.checkAccess.call(this, force)
    if (!this.current(token) || this.data.accessState !== 'ready') return
    this.setData({ accessState: 'loading', saving: false, items: [] })
    try {
      const data = await getNotifySettings()
      if (!this.current(token)) return
      if (!data || !Array.isArray(data.channels)) throw new Error('通知渠道数据异常')
      const items = data.channels.map(item => ({
        ...item,
        canBind: bindings.has(item.channel)
      }))
      this.setData({ items, accessState: 'ready' })
    } catch (error) {
      if (this.current(token)) {
        this.setData({ accessState: 'error', accessMessage: error.message || '加载失败，请重试' })
      }
    }
  },

  async toggle(event) {
    const token = this._load
    const index = event.currentTarget.dataset.index
    const item = this.data.items[index]
    if (!this.current(token) || !item || !item.available || this.data.saving) return
    const enabled = event.detail.value
    const key = 'items[' + index + '].enabled'
    this.setData({ saving: true, [key]: enabled })
    try {
      await updateNotifySettings([{ channel: item.channel, enabled }])
      if (this.current(token)) wx.showToast({ title: '已保存' })
    } catch (error) {
      if (!this.current(token)) return
      this.setData({ [key]: !enabled })
      wx.showToast({ title: error.message || '保存失败', icon: 'none' })
    } finally {
      if (this.current(token)) this.setData({ saving: false })
    }
  },

  binding(event) {
    const item = this.data.items[event.currentTarget.dataset.index]
    const provider = item && bindings.get(item.channel)
    if (!provider || this.data.saving || this.data.visible) return
    if (!item.available) {
      this._provider = provider
      this.setData({ visible: true, bindTitle: item.name })
      this.loadQr()
      return
    }
    const token = this._load
    wx.showModal({
      title: '解除绑定',
      content: '解除后将不再接收' + item.name + '，确定解除绑定吗？',
      confirmText: '解绑',
      confirmColor: '#c54a50',
      success: async result => {
        if (!result.confirm || !this.current(token) || this.data.saving) return
        this.setData({ saving: true })
        try {
          await provider.unbind()
          if (!this.current(token)) return
          wx.showToast({ title: '已解除绑定' })
          this.checkAccess(false)
        } catch (error) {
          if (!this.current(token)) return
          this.setData({ saving: false })
          wx.showToast({ title: error.message || '解绑失败', icon: 'none' })
        }
      }
    })
  },

  async loadQr() {
    if (!this.data.visible) return
    this.stopPolling()
    const token = this._load
    const attempt = {}
    this._attempt = attempt
    const active = () => this.current(token) && this._attempt === attempt
    this.setData({ qrUrl: '', link: '', bindError: '' })
    try {
      const data = await this._provider.qrcode()
      if (!active()) return
      if (data && data.bound) return this.bound()
      if (!data || !data.url) throw new Error('未获取到绑定二维码')
      this.setData({ qrUrl: data.url, link: data.shortUrl || data.url })
      const poll = async () => {
        if (!active()) return
        try {
          const bound = await this._provider.status()
          if (active() && bound === true) return this.bound()
        } catch (error) {
          if (error.cancelled || !active()) return
        }
        if (active()) this._poll = setTimeout(poll, 3000)
      }
      this._poll = setTimeout(poll, 3000)
      const seconds = Number(data.expiresIn)
      this._expiration = setTimeout(() => {
        if (active()) this.loadQr()
      }, (seconds > 0 ? seconds : 1800) * 1000)
    } catch (error) {
      if (active()) this.setData({ bindError: error.message || '二维码加载失败' })
    }
  },

  imageError() {
    if (this.data.visible) this.setData({ bindError: '二维码显示失败，可复制链接完成绑定' })
  },

  copyLink() {
    if (!this.data.link) return
    wx.setClipboardData({
      data: this.data.link,
      fail: () => wx.showToast({ title: '复制失败，请长按链接复制', icon: 'none' })
    })
  },

  bound() {
    this.close()
    wx.showToast({ title: '绑定成功' })
    this.checkAccess(false)
  },

  stopPolling() {
    this._attempt = null
    clearTimeout(this._poll)
    clearTimeout(this._expiration)
  },

  close() {
    this.stopPolling()
    this.setData({ visible: false, qrUrl: '', link: '', bindError: '' })
  },

  onHide() {
    if (this.data.visible) this.close()
  },

  onUnload() {
    this.stopPolling()
    access.onUnload.call(this)
  },

  preventScroll() {}
})
