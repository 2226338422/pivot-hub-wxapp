const { createFeaturePage } = require('../../../utils/navigation')
const { authStore } = require('../../../store/index')
const api = require('../../../api/todo')
const access = createFeaturePage('life_todo')

const pad = n => String(n).padStart(2, '0')
const formatDate = d => [d.getFullYear(), pad(d.getMonth() + 1), pad(d.getDate())].join('-')

const statuses = [
  { label: '全部状态', params: {} },
  { label: '待完成', params: { status: 0 } },
  { label: '已完成', params: { status: 1 } },
  { label: '已截止', params: { status: 2 } },
  { label: '已取消', params: { status: 3 } }
]

const periods = [
  { label: '全部时间', key: 'all' },
  { label: '今天', key: 'today' },
  { label: '明天', key: 'tomorrow' },
  { label: '近7天', key: 'week' },
  { label: '自定义', key: 'custom' }
]

function deadlineParams(period, start, end) {
  if (period === 'all') return {}
  let last
  if (period === 'custom') {
    if (!start || !end || start > end) return null
    const [year, month, day] = end.split('-').map(Number)
    last = new Date(year, month - 1, day + 1)
  } else {
    const first = new Date()
    if (period === 'tomorrow') first.setDate(first.getDate() + 1)
    start = formatDate(first)
    last = new Date(first)
    last.setDate(last.getDate() + (period === 'week' ? 7 : 1))
  }
  return { deadlineStart: start + ' 00:00:00', deadlineEnd: formatDate(last) + ' 00:00:00' }
}

const actions = { complete: '完成', 'undo-complete': '撤销完成', cancel: '取消待办', restore: '恢复', delete: '删除' }
const actionHandlers = {
  complete: api.completeTodo,
  'undo-complete': api.undoCompleteTodo,
  cancel: api.cancelTodo,
  restore: api.restoreTodo,
  delete: api.deleteTodo
}

function present(row) {
  const expired = row.autoClose && new Date(row.deadline.replace(/-/g, '/')).getTime() <= Date.now()
  return {
    ...row,
    label: ['待完成', '已完成', '已截止', '已取消'][row.status],
    primary: expired ? '' : ['complete', 'undo-complete', '', 'restore'][row.status],
    end: row.deadline.slice(0, 16),
    reminder: row.remindEnabled ? row.remindTime.slice(0, 16) : ''
  }
}

Page({
  ...access,
  data: {
    ...access.data,
    actions,
    statuses,
    periods,
    title: '', statusIndex: 0, periodIndex: 0, startDay: '', endDay: '',
    items: [], total: 0, pageNum: 1, pageSize: 20,
    loading: false, error: '', busy: false, calendar: false
  },
  async checkAccess(force) {
    await access.checkAccess.call(this, force)
    if (this._unloaded || this.data.accessState !== 'ready') return
    if (!this.data.calendar) this.load(this.data.pageNum)
  },
  input(e) { this.setData({ title: e.detail.value }) },
  filter(e) { this.setData({ [e.currentTarget.dataset.key]: Number(e.detail.value) }) },
  chooseDate(e) { this.setData({ [e.currentTarget.dataset.key]: e.detail.value }) },
  search() {
    const { title, statusIndex, periodIndex, startDay, endDay } = this.data
    const dates = deadlineParams(periods[periodIndex].key, startDay, endDay)
    if (!dates) return wx.showToast({ title: '请选择有效的起止日期', icon: 'none' })
    this._filter = { title: title.trim(), ...statuses[statusIndex].params, ...dates }
    this.load(1)
  },
  pick(e) {
    const day = e.type === 'pick' ? e.detail : ''
    this.setData({
      calendar: false, title: '', statusIndex: 0, startDay: day, endDay: day,
      periodIndex: day ? periods.findIndex(item => item.key === 'custom') : 0
    })
    this.search()
  },
  calendarView() { this.setData({ calendar: true }) },
  paginate(e) { this.load(e.detail.pageNum, e.detail.pageSize) },
  retry() { this.load(this.data.pageNum) },
  async load(pageNum, pageSize = this.data.pageSize) {
    const version = authStore.getVersion()
    const token = this._query = {}
    const current = () => !this._unloaded && version === authStore.getVersion() && token === this._query
    this.setData({ pageNum, pageSize, loading: true, error: '', items: [] })
    try {
      const page = await api.page({ ...this._filter, pageNum, pageSize })
      if (!current()) return
      if (!page.list.length && pageNum > 1) return this.load(Math.max(page.pages, 1))
      this.setData({ items: page.list.map(present), total: page.total })
    } catch (e) {
      if (current()) this.setData({ error: e.message || '加载失败' })
    } finally { if (current()) this.setData({ loading: false }) }
  },
  edit(e) {
    const row = this.data.items[e.currentTarget.dataset.index]
    const { periodIndex, startDay, endDay } = this.data
    const day = periods[periodIndex].key === 'custom' && startDay === endDay ? startDay : ''
    const query = row ? '?uuid=' + encodeURIComponent(row.uuid) : '?day=' + day
    wx.navigateTo({ url: '/pages/life/todo/edit/index' + query })
  },
  async act(e) {
    if (this.data.busy) return
    const { index, key } = e.currentTarget.dataset
    const row = this.data.items[index]
    const version = authStore.getVersion()
    this.setData({ busy: true })
    try {
      if (['cancel','delete'].includes(key)) {
        const answer = await wx.showModal({ title: actions[key], content: '确定' + actions[key] + '「' + row.title + '」？' })
        if (!answer.confirm || version !== authStore.getVersion() || this._unloaded) return
      }
      await actionHandlers[key](row.uuid)
      wx.showToast({ title: '操作成功' })
    } catch (e) { wx.showToast({ title: e.message || '操作失败', icon: 'none' }) }
    finally {
      if (!this._unloaded && version === authStore.getVersion()) {
        this.setData({ busy: false })
        this.retry()
      }
    }
  }
})
