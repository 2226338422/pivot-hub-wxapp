const { createFeaturePage } = require('../../../utils/navigation')
const { authStore } = require('../../../store/index')
const { getSystemSettings, saveSystemSettings } = require('../../../api/settings')
const access = createFeaturePage('system_settings')

const pad = n => String(n).padStart(2, '0')
const range = length => Array.from({ length }, (_, i) => pad(i))

function dateParts(value) {
  const [date, time] = value.split(' ')
  return { date, time: time || '', clock: time ? time.split(':').map(Number) : [0, 0, 0] }
}

function parseTags(value) {
  return [...new Set(value.split(/[,，\s]+/).filter(Boolean))]
}

function toField(config) {
  const { uuid, configKey: key, configType: type, configValue } = config
  let value = configValue == null ? '' : String(configValue)
  if (type === 2) value = String(value === 'true')
  if (type === 7) value = value.trim()
  const tags = type === 8 ? parseTags(value) : []
  if (type === 8) value = tags.join(',')
  return {
    uuid, key, type, value,
    name: config.configName || key,
    editable: [1, 2, 3, 4, 7, 8].includes(type),
    initial: value,
    min: -2147483648,
    display: configValue == null ? ([5, 6].includes(type) ? '暂无可用选项' : '未设置') : value,
    error: '',
    ...(type === 8 ? { tags, pending: '' } : {}),
    ...(type === 7 ? dateParts(value) : {})
  }
}

function validate(field, value) {
  const text = value.trim()
  if (field.type === 3 && (!/^[+-]?\d+$/.test(text) || Number(text) < field.min || Number(text) > 2147483647)) {
    return '请输入有效的 32 位整数'
  }
  if (field.type === 4 && !/^[+-]?(?:\d+(?:\.\d*)?|\.\d+)(?:[eE][+-]?\d+)?$/.test(text)) {
    return '请输入有效的小数'
  }
  if (field.type === 7 && text && !/^\d{4}-\d{2}-\d{2} ([01]\d|2[0-3]):[0-5]\d:[0-5]\d$/.test(text)) {
    return '请选择完整的日期和时间'
  }
  return ''
}

Page({
  ...access,
  data: {
    ...access.data,
    fields: [],
    timeRange: [range(24), range(60), range(60)],
    editable: false,
    canSave: false,
    saving: false,
    error: ''
  },

  async checkAccess(force) {
    const version = authStore.getVersion()
    const token = {}
    this._load = token
    const current = () => this._load === token && !this._unloaded && version === authStore.getVersion()
    await access.checkAccess.call(this, force)
    if (!current() || this.data.accessState !== 'ready') return
    if (!force && this._loadedVersion === version) return
    this.setData({ accessState: 'loading' })
    try {
      const configs = await getSystemSettings()
      if (!current()) return
      if (!Array.isArray(configs)) throw new Error('系统设置数据异常')
      const fields = configs.map(toField)
      this._loadedVersion = version
      this.setData({
        fields,
        editable: fields.some(field => field.editable),
        canSave: false,
        saving: false,
        error: '',
        accessState: 'ready'
      })
    } catch (error) {
      if (current()) this.setData({ accessState: 'error', accessMessage: error.message || '加载系统设置失败' })
    }
  },

  change(event) {
    const { index, action } = event.currentTarget.dataset
    let field = this.data.fields[index]
    if (this.data.saving || !field.editable) return
    let value = event.detail.value
    if (field.type === 8) {
      const removing = action === 'remove'
      const text = removing ? field.pending : value
      const tags = parseTags(field.tags.concat(text).join(','))
        .filter(tag => !removing || tag !== event.currentTarget.dataset.tag)
      value = tags.join(',')
      field = event.type === 'input' ? { ...field, pending: text } : { ...field, tags, pending: '' }
    } else if (action === 'step') {
      const base = Number(field.value)
      const next = Number.isInteger(base) && field.value.trim() ? base + Number(event.currentTarget.dataset.step) : 0
      value = Math.max(field.min, Math.min(2147483647, next))
    } else if (action === 'date') {
      value += ' ' + (field.time || '00:00:00')
    } else if (action === 'time') {
      if (!field.date) return
      value = field.date + ' ' + value.map(pad).join(':')
    } else if (action === 'clear') {
      value = ''
    }
    value = String(value)
    const error = value === field.initial ? '' : validate(field, value)
    const fields = this.data.fields.slice()
    fields[index] = { ...field, value, error, ...(field.type === 7 ? dateParts(value) : {}) }
    const changed = fields.filter(item => item.editable && item.value !== item.initial)
    this.setData({
      ['fields[' + index + ']']: fields[index],
      canSave: changed.length > 0 && changed.every(item => !item.error),
      error: ''
    })
  },

  async save() {
    if (this.data.saving || !this.data.canSave || this._loadedVersion !== authStore.getVersion()) return
    const version = this._loadedVersion
    const current = () => !this._unloaded && version === authStore.getVersion()
    const items = this.data.fields.filter(item => item.editable && item.value !== item.initial)
      .map(({ key, value }) => ({ key, value }))
    this.setData({ saving: true, error: '' })
    try {
      await saveSystemSettings(items)
      if (!current()) return
      const fields = this.data.fields.map(field => ({
        ...field, initial: field.value,
        ...(field.type === 8 ? { tags: parseTags(field.value), pending: '' } : {})
      }))
      this.setData({ fields, canSave: false })
      wx.showToast({ title: '设置已保存' })
    } catch (error) {
      if (current()) this.setData({ error: error.message || '保存失败' })
    } finally {
      if (current()) this.setData({ saving: false })
    }
  }
})
