const { createFeaturePage } = require('../../../utils/navigation')
const { authStore } = require('../../../store/index')
const { getMessageSubscriptions, updateMessageSubscription } = require('../../../api/notify')

const access = createFeaturePage('message_subscription')

Page({
  ...access,
  data: {
    ...access.data,
    items: [],
    saving: false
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
      const items = await getMessageSubscriptions()
      if (!this.current(token)) return
      if (!Array.isArray(items)) throw new Error('消息订阅数据异常')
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
    if (!this.current(token) || !item || this.data.saving) return
    const enabled = event.detail.value
    const key = 'items[' + index + '].enabled'
    this.setData({ saving: true, [key]: enabled })
    try {
      await updateMessageSubscription({ messageType: item.messageType, enabled })
      if (this.current(token)) wx.showToast({ title: '已保存' })
    } catch (error) {
      if (!this.current(token)) return
      this.setData({ [key]: !enabled })
      wx.showToast({ title: error.message || '保存失败', icon: 'none' })
    } finally {
      if (this.current(token)) this.setData({ saving: false })
    }
  }
})
