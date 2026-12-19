const { createFeaturePage } = require('../../../utils/navigation')
const { authStore } = require('../../../store/index')
const api = require('../../../api/role')
const access = createFeaturePage('role_management')

function formatTime(value) {
  if (!value) return '—'
  if (typeof value === 'string' && /^\d{4}-\d\d-\d\d /.test(value)) return value.slice(0, 19)
  const date = new Date(value)
  if (Number.isNaN(date.getTime())) return String(value)
  const pad = n => String(n).padStart(2, '0')
  return [date.getFullYear(), pad(date.getMonth() + 1), pad(date.getDate())].join('-') +
    ' ' + [date.getHours(), date.getMinutes(), date.getSeconds()].map(pad).join(':')
}

Page({
  ...access,
  data: {
    ...access.data,
    pageSize: 10,
    pageNum: 1,
    total: 0,
    items: [],
    loading: false,
    error: '',
    name: '',
    code: '',
    deleting: ''
  },

  async checkAccess(force) {
    await access.checkAccess.call(this, force)
    if (!this._unloaded && this.data.accessState === 'ready') this.reload()
  },

  input(event) {
    this.setData({ [event.currentTarget.dataset.key]: event.detail.value })
  },

  search() {
    const { name, code } = this.data
    this._filters = { name: name.trim(), code: code.trim() }
    this.fetchPage(1)
  },

  reset() {
    this.setData({ name: '', code: '' })
    this.search()
  },

  onPageChange(event) {
    const { pageNum, pageSize } = event.detail
    this.fetchPage(pageNum, pageSize)
  },

  reload() {
    this.fetchPage(this.data.pageNum)
  },

  async fetchPage(pageNum, pageSize = this.data.pageSize) {
    const query = { ...this._filters, pageNum, pageSize }
    const version = authStore.getVersion()
    this._query = query
    const current = () => !this._unloaded && version === authStore.getVersion() && this._query === query
    this.setData({ loading: true, error: '', pageNum, pageSize, items: [] })
    try {
      const page = await api.getRolePage(query)
      if (!current()) return
      if (!page || !Array.isArray(page.list) || !Number.isFinite(page.total)) {
        throw new Error('列表数据格式不正确')
      }
      const pages = Math.max(1, Math.ceil(page.total / query.pageSize))
      if (pageNum > pages) return this.fetchPage(pages)
      const items = page.list.map(row => ({
        ...row,
        updated: formatTime(row.updateTime)
      }))
      this.setData({ items, total: page.total })
    } catch (error) {
      if (current()) this.setData({ error: error.message || '加载失败，请重试' })
    } finally {
      if (current()) this.setData({ loading: false })
    }
  },

  edit(event) {
    const id = event.currentTarget.dataset.id
    wx.navigateTo({ url: '/pages/system/roles/edit/index' + (id ? '?id=' + encodeURIComponent(id) : '') })
  },

  permissions(event) {
    const { id, mode } = event.currentTarget.dataset
    wx.navigateTo({
      url: '/pages/system/roles/permissions/index?id=' + encodeURIComponent(id) + '&mode=' + mode
    })
  },

  remove(event) {
    const role = this.data.items[event.currentTarget.dataset.index]
    if (!role || role.defa === 1 || this.data.deleting) return
    const version = authStore.getVersion()
    const current = () => !this._unloaded && version === authStore.getVersion()
    wx.showModal({
      title: '删除角色',
      content: '确定删除「' + role.name + '」吗？删除后该角色将不再可用。',
      confirmText: '删除',
      confirmColor: '#c54a50',
      success: async result => {
        if (!result.confirm || !current() || this.data.deleting) return
        this.setData({ deleting: role.uuid })
        try {
          await api.deleteRole(role.uuid)
          if (current()) {
            wx.showToast({ title: '角色已删除' })
            this.reload()
          }
        } catch (error) {
          if (current()) wx.showToast({ title: error.message || '删除失败', icon: 'none' })
        } finally {
          if (current()) this.setData({ deleting: '' })
        }
      }
    })
  }
})
