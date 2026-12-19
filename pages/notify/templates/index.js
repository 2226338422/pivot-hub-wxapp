const { createFeaturePage } = require('../../../utils/navigation')
const { authStore } = require('../../../store/index')
const api = require('../../../api/notify')
const access = createFeaturePage('message_template')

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
    pageNum: 1,
    pageSize: 10,
    total: 0,
    loading: false,
    error: '',
    items: [],
    keyWord: ''
  },

  current(token) {
    return !this._unloaded && this._token === token && this._version === authStore.getVersion()
  },

  async checkAccess(force) {
    const token = {}
    this._token = token
    this._version = authStore.getVersion()
    await access.checkAccess.call(this, force)
    if (!this.current(token) || this.data.accessState !== 'ready') return
    this.reload()
  },

  onPageChange(event) {
    const { pageNum, pageSize } = event.detail
    this.load(pageNum, pageSize)
  },

  reload() {
    return this.load(this.data.pageNum)
  },

  async load(pageNum, pageSize = this.data.pageSize) {
    const token = this._token
    const query = { keyWord: this._keyWord || '', pageNum, pageSize }
    this._query = query
    const current = () => this.current(token) && this._query === query
    this.setData({ loading: true, error: '', pageNum, pageSize, items: [] })
    try {
      const page = await api.getMessageTemplates(query)
      if (!current()) return
      if (!page || !Array.isArray(page.list) || !Number.isFinite(page.total)) {
        throw new Error('列表数据格式不正确')
      }
      const last = Math.max(1, Math.ceil(page.total / pageSize))
      if (pageNum > last) return this.load(last)
      const items = page.list.map(row => ({
        uuid: row.uuid,
        name: row.messageTypeName || row.messageType,
        body: row.bodyTemplate,
        updated: formatTime(row.updateTime)
      }))
      this.setData({ items, total: page.total })
    } catch (error) {
      if (current()) this.setData({ error: error.message || '加载失败，请重试' })
    } finally {
      if (current()) this.setData({ loading: false })
    }
  },

  onKeyword(event) {
    this.setData({ keyWord: event.detail.value })
  },

  search() {
    this._keyWord = this.data.keyWord.trim()
    this.load(1)
  },

  open(event) {
    const { id, mode } = event.currentTarget.dataset
    wx.navigateTo({
      url: '/pages/notify/templates/edit/index?id=' + encodeURIComponent(id) + '&mode=' + mode
    })
  }
})
