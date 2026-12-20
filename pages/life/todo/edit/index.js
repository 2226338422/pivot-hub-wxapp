const nav = require('../../../../utils/navigation')
const { authStore, menuStore } = require('../../../../store/index')
const api = require('../../../../api/todo')
const parent = '/pages/life/todo/index'

const pad = n => String(n).padStart(2, '0')
const formatDate = d => [d.getFullYear(), pad(d.getMonth() + 1), pad(d.getDate())].join('-')
const hours = Array.from({ length: 24 }, (_, i) => pad(i))
const minutes = Array.from({ length: 12 }, (_, i) => pad(i * 5))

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
    times: [hours, minutes], saving: false, readonly: false
  },
  onLoad(options) {
    this._version = authStore.getVersion()
    this._id = options.uuid
    this._day = options.day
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
      const row = this._id ? await api.detail(this._id) : {}
      if (!this.current()) return
      const readonly = !!row.status
      const d = new Date(Math.ceil((Date.now() + 3600000) / 300000) * 300000)
      const next = this._day
        ? this._day + ' 20:00'
        : formatDate(d) + ' ' + hours[d.getHours()] + ':' + minutes[d.getMinutes()/5]
      wx.setNavigationBarTitle({ title: readonly ? '待办详情' : this._id ? '编辑待办' : '新增待办' })
      this.setData({
        state: 'ready', readonly, title: row.title || '', remark: row.remark || '',
        autoClose: !!row.autoClose, remindEnabled: !!row.remindEnabled,
        ...fields('end', row.deadline || next), ...fields('remind', row.remindTime || '')
      })
    } catch (e) {
      if (this.current()) this.setData({ state: 'error', message: e.message || '加载失败' })
    }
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
    this.setData(updates)
  },
  clock(e) {
    const key = e.currentTarget.dataset.key
    const [h,m] = e.detail.value
    this.setData({ [key + 'Clock']: hours[h] + ':' + minutes[m], [key + 'Index']: [h,m] })
  },
  back() { wx.navigateBack({ fail: () => wx.redirectTo({ url: parent }) }) },
  async save() {
    if (!this.current() || this.data.readonly || this.data.saving) return
    const { title, remark, autoClose, remindEnabled, endDay, endClock, remindDay, remindClock } = this.data
    const warn = msg => wx.showToast({ title: msg, icon: 'none' })
    if (!title.trim()) return warn('请输入标题')
    if (!endDay || !endClock) return warn('请选择截止时间')
    if (remindEnabled && (!remindDay || !remindClock)) return warn('请选择提醒时间')
    const deadline = endDay + ' ' + endClock + ':00'
    const remindTime = remindEnabled ? remindDay + ' ' + remindClock + ':00' : null
    if (remindTime && remindTime > deadline) return warn('提醒不能晚于截止时间')
    this.setData({ saving: true })
    try {
      const data = { title: title.trim(), remark, autoClose, remindEnabled, deadline, remindTime }
      if (this._id) {
        await api.updateTodo({ ...data, uuid: this._id })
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
