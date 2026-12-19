const { createFeaturePage } = require('../../../utils/navigation')
const { authStore } = require('../../../store/index')
const api = require('../../../api/announcement')
const access = createFeaturePage('notice_manage')

function formatTime(value) {
  if (!value) return '—'
  if (typeof value === 'string' && /^\d{4}-\d\d-\d\d /.test(value)) return value.slice(0, 16)
  const date = new Date(value)
  if (Number.isNaN(date.getTime())) return String(value)
  const pad = n => String(n).padStart(2, '0')
  return date.getFullYear() + '-' + pad(date.getMonth() + 1) + '-' + pad(date.getDate()) +
    ' ' + pad(date.getHours()) + ':' + pad(date.getMinutes())
}

Page({
  ...access,
  data: {
    ...access.data,
    title: '',
    statuses: ['全部状态', '草稿', '已发布', '已撤回'],
    statusIndex: 0,
    fields: [
      { key: 'publishTimeOrder', label: '发布时间', required: true },
      { key: 'createTimeOrder', label: '创建时间' },
      { key: 'updateTimeOrder', label: '更新时间' }
    ],
    sort: { publishTimeOrder: 0 },
    pageSize: 10,
    pageNum: 1,
    total: 0,
    items: [],
    loading: false,
    busyId: '',
    error: ''
  },

  async checkAccess(force) {
    await access.checkAccess.call(this, force)
    if (this._unloaded || this.data.accessState !== 'ready') return
    this.load(this.data.pageNum)
  },

  onTitle(event) {
    this.setData({ title: event.detail.value })
  },

  onStatus(event) {
    this.setData({ statusIndex: Number(event.detail.value) })
  },

  search() {
    const { title, statusIndex } = this.data
    this._filters = { title: title.trim() }
    if (statusIndex) this._filters.status = statusIndex - 1
    this.load(1)
  },

  reset() {
    this.setData({ title: '', statusIndex: 0, sort: { publishTimeOrder: 0 } })
    this.search()
  },

  onSort(event) {
    this.setData({ sort: event.detail.value })
    this.load(1)
  },

  onPageChange(event) {
    const { pageNum, pageSize } = event.detail
    this.load(pageNum, pageSize)
  },

  retry() {
    this.load(this.data.pageNum)
  },

  async load(pageNum, pageSize = this.data.pageSize) {
    const { sort, statuses } = this.data
    const version = authStore.getVersion()
    const query = { ...(this._filters || {}), ...sort, pageNum, pageSize }
    this._query = query
    const current = () => !this._unloaded && this._query === query && authStore.getVersion() === version
    this.setData({ loading: true, error: '', pageNum, pageSize, items: [] })
    try {
      const page = await api.getAnnouncementManagePage(query)
      if (!current()) return
      if (!page || !Array.isArray(page.list)) throw new Error('公告管理数据格式不正确')
      const pages = Number(page.pages) || Math.ceil(page.total / query.pageSize)
      if (pageNum > 1 && pageNum > pages) return this.load(Math.max(1, pages))
      const items = page.list.map(row => ({
        uuid: row.uuid,
        title: row.title,
        status: row.status,
        statusName: statuses[row.status + 1],
        created: formatTime(row.createTime),
        published: formatTime(row.publishTime)
      }))
      this.setData({ items, total: Number(page.total) })
    } catch (error) {
      if (current() && !error.cancelled) this.setData({ error: error.message || '公告加载失败' })
    } finally {
      if (current()) this.setData({ loading: false })
    }
  },

  create() {
    wx.navigateTo({ url: '/pages/announcement/edit/index' })
  },

  open(event) {
    const { id, page } = event.currentTarget.dataset
    wx.navigateTo({ url: '/pages/announcement/' + page + '/index?id=' + encodeURIComponent(id) })
  },

  changeStatus(event) {
    if (this.data.busyId) return
    const item = this.data.items[event.currentTarget.dataset.index]
    if (!item || ![0, 1].includes(item.status)) return
    const publish = item.status === 0
    const label = publish ? '发布' : '撤回'
    const version = authStore.getVersion()
    const current = () => !this._unloaded && version === authStore.getVersion()
    wx.showModal({
      title: label + '公告',
      content: '确定' + label + '「' + item.title + '」吗？',
      confirmText: label,
      confirmColor: publish ? '#5365d8' : '#d04b50',
      success: async result => {
        if (!result.confirm || !current() || this.data.busyId) return
        this.setData({ busyId: item.uuid })
        try {
          if (publish) await api.publishAnnouncement(item.uuid)
          else await api.withdrawAnnouncement(item.uuid)
          if (current()) wx.showToast({ title: '公告已' + label, icon: 'success' })
        } catch (error) {
          if (current()) wx.showToast({ title: error.message || label + '失败', icon: 'none' })
        } finally {
          if (current()) {
            this.setData({ busyId: '' })
            this.load(this.data.pageNum)
          }
        }
      }
    })
  }
})
