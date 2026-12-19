const navigation = require('../../../../utils/navigation')
const { authStore, menuStore } = require('../../../../store/index')
const parent = '/pages/system/roles/index'
const { getRoleDetail, addRole, updateRole } = require('../../../../api/role')

Page({
  data: {
    state: 'loading',
    message: '',
    editing: false,
    saving: false,
    error: '',
    code: '',
    name: '',
    sort: '0',
    defa: false,
    remark: ''
  },

  onLoad(options) {
    this._version = authStore.getVersion()
    this._id = options.id || ''
    if (this._id) wx.setNavigationBarTitle({ title: '编辑角色' })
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
      if (!menuStore.canAccessPage('role_management', parent)) {
        this.setData({ state: 'denied', message: '你没有角色管理权限' })
        return
      }
      await this.loadContent()
    } catch (error) {
      if (this.current()) this.setData({ state: 'error', message: error.message || '加载失败，请重试' })
    }
  },

  async loadContent() {
    if (!this._id) {
      this.setData({ state: 'ready' })
      return
    }
    const role = await getRoleDetail(this._id)
    if (!this.current()) return
    if (!role || role.uuid !== this._id) throw new Error('角色详情数据异常')
    this.setData({
      state: 'ready',
      editing: true,
      code: role.code,
      name: role.name,
      sort: String(role.sort),
      defa: role.defa === 1,
      remark: role.remark || ''
    })
  },

  input(event) {
    this.setData({ [event.currentTarget.dataset.key]: event.detail.value, error: '' })
  },

  async save() {
    if (!this.current() || this.data.saving || this.data.state !== 'ready') return
    const { name, code, sort, defa, remark } = this.data
    if (!this._id && !/^[A-Za-z0-9_-]{1,64}$/.test(code.trim())) {
      this.setData({ error: '角色编码限 1–64 位字母、数字、下划线或短横线' })
      return
    }
    if (!name.trim()) {
      this.setData({ error: '请输入角色名称' })
      return
    }
    if (!/^\d+$/.test(sort) || Number(sort) > 2147483647) {
      this.setData({ error: '排序必须是 0 至 2147483647 的整数' })
      return
    }
    const data = { name: name.trim(), defa: defa ? 1 : 0, sort: Number(sort), remark }
    this.setData({ saving: true, error: '' })
    try {
      if (this._id) await updateRole({ ...data, roleId: this._id })
      else await addRole({ ...data, code: code.trim() })
      if (!this.current()) return
      wx.showToast({ title: this._id ? '角色已更新' : '角色已新增' })
      wx.navigateBack({ fail: () => navigation.goRoot('functions') })
    } catch (error) {
      if (this.current()) this.setData({ saving: false, error: error.message || '保存失败' })
    }
  }
})
