const { createFeaturePage } = require('../../../utils/navigation')
const { authStore } = require('../../../store/index')
const api = require('../../../api/notify')
const access = createFeaturePage('inbox')

function formatTime(value) {
  if (!value) return '—'
  if (typeof value === 'string' && /^\d{4}-\d\d-\d\d /.test(value)) return value.slice(0, 19)
  const date = new Date(value)
  if (Number.isNaN(date.getTime())) return String(value)
  return [date.getFullYear(), pad(date.getMonth() + 1), pad(date.getDate())].join('-') +
    ' ' + [date.getHours(), date.getMinutes(), date.getSeconds()].map(pad).join(':')
}

const pad = n => String(n).padStart(2, '0')
const range = length => Array.from({ length }, (_, i) => pad(i))

function emptyDates() {
  return [
    { key: 'createTimeStart', label: '开始日期', date: '', clock: [0, 0, 0], time: '00:00:00' },
    { key: 'createTimeEnd', label: '结束日期', date: '', clock: [23, 59, 59], time: '23:59:59' }
  ]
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
    options: [],
    optionsLoading: false,
    optionsError: '',
    messageTypes: [],
    statuses: ['全部状态', '已读', '未读'],
    statusIndex: 0,
    dates: emptyDates(),
    timeRange: [range(24), range(60), range(60)],
    sortFields: [{ key: 'createTimeOrder', label: '创建时间', required: true }],
    sort: { createTimeOrder: 0 },
    selected: [],
    marking: '',
    opening: '',
    message: null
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
    this.setData({ marking: '', opening: '', message: null, options: [] })
    this.loadOptions()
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
    const query = { ...this._filters, ...this.data.sort, pageNum, pageSize }
    this._query = query
    const current = () => this.current(token) && this._query === query
    this.setData({ loading: true, error: '', pageNum, pageSize, items: [], selected: [] })
    try {
      const page = await api.getInboxMessages(query)
      if (!current()) return
      if (!page || !Array.isArray(page.list) || !Number.isFinite(page.total)) {
        throw new Error('列表数据格式不正确')
      }
      const last = Math.max(1, Math.ceil(page.total / pageSize))
      if (pageNum > last) return this.load(last)
      const items = page.list.map(row => ({
        uuid: row.uuid,
        title: row.title,
        messageType: row.messageType,
        typeName: this.typeName(row.messageType),
        read: !!row.readTime,
        selected: false,
        created: formatTime(row.createTime)
      }))
      this.setData({ items, total: page.total })
    } catch (error) {
      if (current()) this.setData({ error: error.message || '加载失败，请重试' })
    } finally {
      if (current()) this.setData({ loading: false })
    }
  },

  async loadOptions() {
    const token = this._token
    const request = {}
    this._optionsRequest = request
    const current = () => this.current(token) && this._optionsRequest === request
    this.setData({ optionsLoading: true, optionsError: '' })
    try {
      const options = await api.getMessageTypeOptions()
      if (!current()) return
      if (!Array.isArray(options)) throw new Error('消息类型数据异常')
      const items = this.data.items.map(item => ({
        ...item, typeName: this.typeName(item.messageType, options)
      }))
      this.setData({ options, items })
    } catch (error) {
      if (current()) this.setData({ optionsError: error.message || '消息类型加载失败' })
    } finally {
      if (current()) this.setData({ optionsLoading: false })
    }
  },

  typeName(value, options = this.data.options) {
    const option = options.find(item => item.value === value)
    return option ? option.label : value
  },

  onTypes(event) {
    this.setData({ messageTypes: event.detail.value })
  },

  onStatus(event) {
    this.setData({ statusIndex: Number(event.detail.value) })
  },

  onDate(event) {
    const index = event.currentTarget.dataset.index
    this.setData({ ['dates[' + index + '].date']: event.detail.value })
  },

  onTime(event) {
    const index = event.currentTarget.dataset.index
    const clock = event.detail.value
    this.setData({
      ['dates[' + index + '].clock']: clock,
      ['dates[' + index + '].time']: clock.map(pad).join(':')
    })
  },

  clearDate(event) {
    const index = event.currentTarget.dataset.index
    this.setData({ ['dates[' + index + ']']: emptyDates()[index] })
  },

  search() {
    const { messageTypes, statusIndex, dates } = this.data
    const filters = { messageTypes: messageTypes.slice() }
    if (statusIndex) filters.read = statusIndex === 1
    for (const item of dates) {
      if (item.date) filters[item.key] = item.date + ' ' + item.time
    }
    if (filters.createTimeStart && filters.createTimeEnd && filters.createTimeStart > filters.createTimeEnd) {
      wx.showToast({ title: '开始时间不能晚于结束时间', icon: 'none' })
      return
    }
    this._filters = filters
    this.load(1)
  },

  reset() {
    this.setData({ messageTypes: [], statusIndex: 0, dates: emptyDates() })
    this.search()
  },

  onSort(event) {
    this.setData({ sort: event.detail.value })
    this.load(1)
  },

  toggle(event) {
    const { items, marking, opening } = this.data
    const index = event.currentTarget.dataset.index
    const item = items[index]
    if (!item || item.read || marking || opening) return
    const selected = new Set(this.data.selected)
    if (item.selected) selected.delete(item.uuid)
    else selected.add(item.uuid)
    this.setData({
      selected: Array.from(selected),
      ['items[' + index + '].selected']: !item.selected
    })
  },

  confirmAll() {
    if (this.data.marking || this.data.opening) return
    const token = this._token
    wx.showModal({
      title: '一键已读',
      content: '将全部未读消息设为已读，包括当前筛选范围外的消息。确定继续吗？',
      confirmText: '全部已读',
      success: result => {
        if (result.confirm && this.current(token)) this.markRead(true)
      }
    })
  },

  markSelected() {
    this.markRead(false)
  },

  async markRead(all) {
    const { selected, marking, opening } = this.data
    if (marking || opening || (!all && !selected.length)) return
    const token = this._token
    this.setData({ marking: all ? 'all' : 'selected' })
    try {
      const count = all ? await api.markAllInboxMessagesRead() : await api.markInboxMessagesRead(selected)
      if (!this.current(token)) return
      const title = count > 0 ? '已将 ' + count + ' 条消息设为已读' : '暂无需要标记的未读消息'
      wx.showToast({ title, icon: 'none' })
      await this.reload()
    } catch (error) {
      if (this.current(token)) wx.showToast({ title: error.message || '设置已读失败', icon: 'none' })
    } finally {
      if (this.current(token)) this.setData({ marking: '' })
    }
  },

  async open(event) {
    if (this.data.opening || this.data.marking) return
    const id = event.currentTarget.dataset.id
    const token = this._token
    this.setData({ opening: id })
    let failure = '消息详情加载失败'
    try {
      const row = await api.getInboxMessage(id)
      if (!this.current(token)) return
      if (!row || row.uuid !== id) throw new Error('消息详情异常')
      this.setData({
        message: { title: row.title, body: row.body, created: formatTime(row.createTime) }
      })
      if (!row.readTime) {
        failure = '设置已读失败'
        await api.markInboxMessagesRead([id])
        if (this.current(token)) await this.reload()
      } else if (this.data.items.some(item => item.uuid === id && !item.read)) {
        await this.reload()
      }
    } catch (error) {
      if (this.current(token)) wx.showToast({ title: error.message || failure, icon: 'none' })
    } finally {
      if (this.current(token)) this.setData({ opening: '' })
    }
  },

  close() {
    this.setData({ message: null })
  },

  preventScroll() {}
})
