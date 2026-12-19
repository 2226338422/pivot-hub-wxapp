const navigation = require('../../../../utils/navigation')
const { authStore, menuStore } = require('../../../../store/index')
const { getMessageTemplate, updateMessageTemplate } = require('../../../../api/notify')
const parent = '/pages/notify/templates/index'

Page({
  data: {
    state: 'loading',
    message: '',
    readonly: true,
    name: '',
    bodyTemplate: '',
    itemTemplate: '',
    saving: false,
    canSave: false,
    error: ''
  },

  onLoad(options) {
    this._version = authStore.getVersion()
    this._id = options.id
    const readonly = options.mode !== 'edit'
    this.setData({ readonly })
    wx.setNavigationBarTitle({ title: readonly ? '消息模板详情' : '编辑消息模板' })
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
      if (!menuStore.canAccessPage('message_template', parent)) {
        this.setData({ state: 'denied', message: '你没有消息模板管理权限' })
        return
      }
      if (!this._id) throw new Error('缺少模板标识')
      const template = await getMessageTemplate(this._id)
      if (!this.current()) return
      if (!template || template.uuid !== this._id) throw new Error('消息模板详情异常')
      const bodyTemplate = template.bodyTemplate || ''
      this.setData({
        state: 'ready',
        name: template.messageTypeName || template.messageType,
        bodyTemplate,
        itemTemplate: template.itemTemplate || '',
        canSave: !!bodyTemplate.trim()
      })
    } catch (error) {
      if (this.current()) this.setData({ state: 'error', message: error.message || '模板加载失败' })
    }
  },

  input(event) {
    if (this.data.readonly || this.data.saving) return
    const key = event.currentTarget.dataset.key
    const value = event.detail.value
    const body = key === 'bodyTemplate' ? value : this.data.bodyTemplate
    this.setData({ [key]: value, canSave: !!body.trim(), error: '' })
  },

  async save() {
    const { state, readonly, saving, bodyTemplate, itemTemplate } = this.data
    if (!this.current() || state !== 'ready' || readonly || saving || !bodyTemplate.trim()) return
    this.setData({ saving: true, error: '' })
    try {
      await updateMessageTemplate({ uuid: this._id, bodyTemplate, itemTemplate })
      if (!this.current()) return
      wx.showToast({ title: '模板已保存' })
      wx.navigateBack({ fail: () => navigation.goRoot('functions') })
    } catch (error) {
      if (this.current()) this.setData({ saving: false, error: error.message || '模板保存失败' })
    }
  }
})
