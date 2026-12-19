const navigation = require('../../../../utils/navigation')
const { authStore, menuStore } = require('../../../../store/index')
const parent = '/pages/system/scheduled-tasks/index'
const { getScheduledTaskRuns, getScheduledTaskRunDetail } = require('../../../../api/scheduledTask')

function formatTime(value) {
  if (!value) return '—'
  if (typeof value === 'string' && /^\d{4}-\d\d-\d\d /.test(value)) return value.slice(0, 19)
  const date = new Date(value)
  if (Number.isNaN(date.getTime())) return String(value)
  const pad = n => String(n).padStart(2, '0')
  return [date.getFullYear(), pad(date.getMonth() + 1), pad(date.getDate())].join('-') +
    ' ' + [date.getHours(), date.getMinutes(), date.getSeconds()].map(pad).join(':')
}

function formatRun(row) {
  return {
    uuid: row.uuid,
    status: row.status,
    result: ['执行中', '成功', '失败'][row.status] || '—',
    started: formatTime(row.startedTime),
    finished: formatTime(row.finishedTime),
    summary: row.resultSummary || '—'
  }
}

function formatJson(value) {
  if (!value) return '—'
  try {
    return JSON.stringify(JSON.parse(value), null, 2)
  } catch {
    return value
  }
}

Page({
  data: {
    pageSize: 10,
    pageNum: 1,
    total: 0,
    items: [],
    loading: false,
    error: '',
    state: 'loading',
    message: '',
    name: '',
    detailId: '',
    detail: null,
    detailError: ''
  },

  onLoad(options) {
    this._version = authStore.getVersion()
    try {
      this._code = decodeURIComponent(options.code || '')
      this.setData({ name: decodeURIComponent(options.name || '') || this._code })
    } catch {
      this._code = ''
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
      if (!menuStore.canAccessPage('scheduled_tasks', parent)) {
        this.setData({ state: 'denied', message: '你没有定时任务权限' })
        return
      }
      await this.loadContent()
    } catch (error) {
      if (this.current()) this.setData({ state: 'error', message: error.message || '加载失败，请重试' })
    }
  },

  loadContent() {
    if (!this._code) throw new Error('缺少任务编码')
    this.setData({ state: 'ready' })
    return this.fetchPage(1)
  },

  onPageChange(event) {
    const { pageNum, pageSize } = event.detail
    this.fetchPage(pageNum, pageSize)
  },

  reload() {
    this.fetchPage(this.data.pageNum)
  },

  async fetchPage(pageNum, pageSize = this.data.pageSize) {
    const query = { pageNum, pageSize }
    const version = authStore.getVersion()
    this._query = query
    const current = () => !this._unloaded && version === authStore.getVersion() && this._query === query
    this.setData({ loading: true, error: '', pageNum, pageSize, items: [] })
    try {
      const page = await getScheduledTaskRuns(this._code, query)
      if (!current()) return
      if (!page || !Array.isArray(page.list) || !Number.isFinite(page.total)) {
        throw new Error('列表数据格式不正确')
      }
      const pages = Math.max(1, Math.ceil(page.total / query.pageSize))
      if (pageNum > pages) return this.fetchPage(pages)
      const items = page.list.map(formatRun)
      this.setData({ items, total: page.total })
    } catch (error) {
      if (current()) this.setData({ error: error.message || '加载失败，请重试' })
    } finally {
      if (current()) this.setData({ loading: false })
    }
  },

  openDetail(event) {
    this.fetchDetail(event.currentTarget.dataset.id)
  },

  retryDetail() {
    this.fetchDetail(this.data.detailId)
  },

  async fetchDetail(id) {
    if (!id || !this.current()) return
    const token = {}
    this._detailRequest = token
    this.setData({ detailId: id, detail: null, detailError: '' })
    try {
      const row = await getScheduledTaskRunDetail(id)
      if (!this.current() || this._detailRequest !== token) return
      if (!row || row.uuid !== id) throw new Error('执行记录详情异常')
      this.setData({
        detail: {
          ...formatRun(row),
          reason: row.errorMessage || '—',
          json: formatJson(row.resultJson)
        }
      })
    } catch (error) {
      if (this.current() && this._detailRequest === token) {
        this.setData({ detailError: error.message || '详情加载失败' })
      }
    }
  },

  closeDetail() {
    this._detailRequest = null
    this.setData({ detailId: '', detail: null, detailError: '' })
  },

  preventScroll() {}
})
