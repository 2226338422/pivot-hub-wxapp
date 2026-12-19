const { createFeaturePage } = require('../../../utils/navigation')
const { authStore } = require('../../../store/index')
const api = require('../../../api/scheduledTask')
const access = createFeaturePage('scheduled_tasks')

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
    statuses: ['全部状态', '启用', '停用'],
    statusIndex: 0,
    running: ''
  },

  async checkAccess(force) {
    await access.checkAccess.call(this, force)
    if (!this._unloaded && this.data.accessState === 'ready') this.reload()
  },

  input(event) {
    this.setData({ [event.currentTarget.dataset.key]: event.detail.value })
  },

  onStatus(event) {
    this.setData({ statusIndex: Number(event.detail.value) })
  },

  search() {
    const { name, code, statusIndex } = this.data
    this._filters = { name: name.trim(), code: code.trim() }
    if (statusIndex) this._filters.status = statusIndex === 1 ? 1 : 0
    this.fetchPage(1)
  },

  reset() {
    this.setData({ name: '', code: '', statusIndex: 0 })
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
      const page = await api.getScheduledTaskPage(query)
      if (!current()) return
      if (!page || !Array.isArray(page.list) || !Number.isFinite(page.total)) {
        throw new Error('列表数据格式不正确')
      }
      const pages = Math.max(1, Math.ceil(page.total / query.pageSize))
      if (pageNum > pages) return this.fetchPage(pages)
      const items = page.list.map(row => ({
        ...row,
        started: formatTime(row.latestStartedTime),
        result: ['执行中', '成功', '失败'][row.latestRunStatus] || '—'
      }))
      this.setData({ items, total: page.total })
    } catch (error) {
      if (current()) this.setData({ error: error.message || '加载失败，请重试' })
    } finally {
      if (current()) this.setData({ loading: false })
    }
  },

  records(event) {
    const task = this.data.items[event.currentTarget.dataset.index]
    if (!task) return
    wx.navigateTo({
      url: '/pages/system/scheduled-tasks/runs/index?code=' + encodeURIComponent(task.taskCode) +
        '&name=' + encodeURIComponent(task.taskName)
    })
  },

  run(event) {
    const task = this.data.items[event.currentTarget.dataset.index]
    if (!task || task.status !== 1 || this.data.running) return
    const version = authStore.getVersion()
    const current = () => !this._unloaded && version === authStore.getVersion()
    wx.showModal({
      title: '手动执行',
      content: '确定立即执行「' + task.taskName + '」一次吗？符合条件的提醒将正常发送。',
      confirmText: '执行',
      success: async result => {
        if (!result.confirm || !current() || this.data.running) return
        this.setData({ running: task.taskCode })
        try {
          const status = await api.runScheduledTask(task.taskCode)
          if (!current()) return
          if (status === 1) wx.showToast({ title: '任务执行完成' })
          else wx.showToast({ title: '任务执行失败，请查看执行记录', icon: 'none' })
        } catch (error) {
          if (current()) wx.showToast({ title: error.message || '请求失败，请查看执行记录', icon: 'none' })
        } finally {
          if (current()) {
            this.setData({ running: '' })
            this.reload()
          }
        }
      }
    })
  }
})
