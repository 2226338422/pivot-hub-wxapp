const nav = require('../../../../utils/navigation')
const { authStore, menuStore } = require('../../../../store/index')
const api = require('../../../../api/todo')
const parent = '/pages/life/todo/index'

const pad = n => String(n).padStart(2, '0')
const formatDate = d => [d.getFullYear(), pad(d.getMonth() + 1), pad(d.getDate())].join('-')
const hours = Array.from({ length: 24 }, (_, i) => pad(i))
const minutes = Array.from({ length: 12 }, (_, i) => pad(i * 5))

const types = ['不重复', '每天', '每周', '每月']

function dayOptions(type) {
  if (type !== 2 && type !== 3) return []
  return Array.from({ length: type === 2 ? 7 : 32 }, (_, index) => {
    const value = index === 31 ? -1 : index + 1
    const label = type === 2 ? '一二三四五六日'[index] : value === -1 ? '月底' : String(value)
    return { value, label, active: false }
  })
}

function repeatLabel(rule) {
  const days = (rule.repeatDays || '').split(',').map(Number)
  if (rule.repeatType === 2) return '每周' + days.map(d => '一二三四五六日'[d - 1]).join('、')
  if (rule.repeatType === 3) return '每月' + days.map(d => d === -1 ? '最后一天' : d + '日').join('、')
  return types[rule.repeatType]
}

function withinYear(start, end) {
  return Date.parse(end + 'T00:00:00Z') - Date.parse(start + 'T00:00:00Z') <= 365 * 86400000
}

function estimate({ repeatType, repeatEndDate, endDay, endClock, days }) {
  if (!repeatType || !repeatEndDate || !endClock || endDay > repeatEndDate) return ''
  const [year, month, day] = endDay.split('-').map(Number)
  const [hour, minute] = endClock.split(':').map(Number)
  if (!withinYear(endDay, repeatEndDate)) return '重复周期不能超过一年'
  const selected = days.filter(item => item.active).map(item => item.value)
  const today = new Date(Date.now() + 8 * 3600000).toISOString().slice(0, 10)
  let count = 0
  const date = new Date(year, month - 1, day, hour, minute)
  while (formatDate(date) <= repeatEndDate) {
    const last = new Date(date.getFullYear(), date.getMonth() + 1, 0).getDate()
    const hit = repeatType === 1 || (repeatType === 2
      ? selected.includes(date.getDay() || 7)
      : selected.includes(date.getDate()) || (selected.includes(-1) && date.getDate() === last))
    if (hit && formatDate(date) >= today) count++
    date.setDate(date.getDate() + 1)
  }
  return '预计生成 ' + count + ' 条待办'
}

function fields(key, value) {
  const time = value.slice(11, 16)
  return {
    [key + 'Day']: value.slice(0, 10),
    [key + 'Clock']: time,
    [key + 'Index']: time ? [Number(time.slice(0,2)), Number(time.slice(3)) / 5] : [0,0]
  }
}

Page({
  data: {
    state: 'loading', message: '', title: '', remark: '', autoClose: false, remindEnabled: false,
    types, repeatType: 0, days: [], repeatEndDate: '', series: false, creating: false,
    times: [hours, minutes], saving: false, readonly: false
  },
  onLoad(options) {
    this._version = authStore.getVersion()
    this._id = options.uuid
    this._day = options.day
    this._rule = options.rule === '1'
    this._series = options.rule === 'edit' || this._rule
    this.load()
  },
  current() { return !this._unloaded && this._version === authStore.getVersion() },
  onUnload() { this._unloaded = true },
  onShow() {
    if (!this.current()) return nav.goRoot('functions')
  },
  async load() {
    if (!nav.ensureLogin(parent)) return
    this.setData({ state: 'loading' })
    try {
      await menuStore.loadMenus(false)
      if (!this.current()) return
      if (!menuStore.canAccessPage('life_todo', parent)) {
        return this.setData({ state: 'denied', message: '没有待办清单权限' })
      }
      const instance = this._id && !this._series ? await api.detail(this._id) : {}
      if (!this.current()) return
      const row = this._series ? await api.repeatDetail(this._id) : instance
      if (!this.current()) return
      const expired = instance.autoClose && new Date(instance.deadline.replace(/-/g, '/')).getTime() <= Date.now()
      const readonly = this._series ? this._rule || row.status === 2 : !!instance.repeatUuid || !!instance.status || !!expired
      const repeatType = row.repeatType || 0
      const d = new Date(Math.ceil((Date.now() + 3600000) / 300000) * 300000)
      const next = this._day
        ? this._day + ' 20:00'
        : formatDate(d) + ' ' + hours[d.getHours()] + ':' + minutes[d.getMinutes()/5]
      const title = this._series ? (readonly ? '周期规则' : '编辑周期规则') : (readonly ? '待办详情' : this._id ? '编辑待办' : '新增待办')
      wx.setNavigationBarTitle({ title })
      this.setData({
        isOccurrence: !!instance.repeatUuid, creating: !this._id, series: this._series, ruleStatus: ['生效', '已取消', '已删除'][row.status] || '', repeatType,
        repeatLabel: this._series ? repeatLabel(row) : '', repeatDays: row.repeatDays || null,
        repeatEndDate: row.repeatEndDate || '',
        state: 'ready', readonly, title: row.title || '', remark: row.remark || '',
        autoClose: !!row.autoClose, remindEnabled: !!row.remindEnabled,
        ...fields('end', row.deadline || next), ...fields('remind', row.remindTime || ''),
        endDay: this._series
          ? row.repeatStartDate
          : (row.deadline || next).slice(0, 10)
      })
    } catch (e) {
      if (this.current()) this.setData({ state: 'error', message: e.message || '加载失败' })
    }
  },
  refreshForm(updates) {
    if (this.data.creating) updates.estimate = estimate({ ...this.data, ...updates })
    this.setData(updates)
  },
  changeType(e) {
    const repeatType = Number(e.currentTarget.dataset.type)
    if (!this.data.creating || this.data.repeatType === repeatType) return
    this.refreshForm({ repeatType, days: dayOptions(repeatType) })
  },
  toggleDay(e) {
    if (!this.data.creating) return
    const index = e.currentTarget.dataset.index
    const days = this.data.days.slice()
    days[index] = { ...days[index], active: !days[index].active }
    this.refreshForm({ days })
  },
  input(e) {
    const key = e.currentTarget.dataset.key
    const value = e.detail.value
    const updates = { [key]: value }
    if (key === 'remindEnabled' && value && !this.data.remindDay && !this.data.remindClock) {
      updates.remindDay = this.data.endDay
      updates.remindClock = this.data.endClock
      updates.remindIndex = [...this.data.endIndex]
    }
    this.refreshForm(updates)
  },
  clock(e) {
    const key = e.currentTarget.dataset.key
    const [h,m] = e.detail.value
    this.refreshForm({ [key + 'Clock']: hours[h] + ':' + minutes[m], [key + 'Index']: [h,m] })
  },
  back() { wx.navigateBack({ fail: () => wx.redirectTo({ url: parent }) }) },
  async save() {
    if (!this.current() || this.data.readonly || this.data.saving) return
    const { title, remark, autoClose, remindEnabled, endDay, endClock, remindDay, remindClock } = this.data
    const { repeatType, repeatEndDate, days } = this.data
    const warn = msg => wx.showToast({ title: msg, icon: 'none' })
    if (!title.trim()) return warn('请输入标题')
    if (!endDay || !endClock) return warn('请选择截止时间')
    let repeatDays = this.data.repeatDays
    if (repeatType && this.data.creating) {
      repeatDays = days.filter(day => day.active).map(day => day.value).join(',')
      if (!repeatEndDate || endDay > repeatEndDate) return warn('请选择有效的重复日期范围')
      if (repeatType >= 2 && !repeatDays) return warn('请选择重复日期')
      if (!withinYear(endDay, repeatEndDate)) return warn('重复周期不能超过一年')
    }
    if (remindEnabled && ((!repeatType && !remindDay) || !remindClock)) return warn('请选择提醒时间')
    const deadline = endDay + ' ' + endClock + ':00'
    const remindTime = remindEnabled ? (repeatType ? endDay : remindDay) + ' ' + remindClock + ':00' : null
    if (remindTime && remindTime > deadline) return warn('提醒不能晚于截止时间')
    this.setData({ saving: true })
    try {
      const data = { title: title.trim(), remark, autoClose, remindEnabled, deadline, remindTime }
      if (repeatType) {
        Object.assign(data, { repeatType, repeatDays: repeatDays || null, repeatStartDate: endDay, repeatEndDate })
      }
      if (this._id) {
        const update = this._series ? api.updateRepeat : api.updateTodo
        await update({ ...data, uuid: this._id })
      } else {
        await api.addTodo(data)
      }
      if (this.current()) this.back()
    } catch (e) {
      if (this.current()) {
        this.setData({ saving: false })
        warn(e.message || '保存失败')
      }
    }
  }
})
