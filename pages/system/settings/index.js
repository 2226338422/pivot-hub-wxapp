const { createFeaturePage } = require('../../../utils/navigation')
const { authStore } = require('../../../store/index')
const { getSystemSettings, saveSystemSettings } = require('../../../api/settings')
const access = createFeaturePage('system_settings')

const CONFIG_TYPES = Object.freeze({
  TEXT: 1,
  SWITCH: 2,
  INTEGER: 3,
  DECIMAL: 4,
  SINGLE_SELECT: 5,
  MULTI_SELECT: 6,
  DATETIME: 7,
  CUSTOM_MULTI_SELECT: 8
})

const pad = n => String(n).padStart(2, '0')
const range = length => Array.from({ length }, (_, i) => pad(i))

function dateParts(value) {
  const [date, time] = value.split(' ')
  return { date, time: time || '', clock: time ? time.split(':').map(Number) : [0, 0, 0] }
}

function parseTags(value) {
  return [...new Set(value.split(/[,，\s]+/).filter(Boolean))]
}

function multiSelection(options, values) {
  const selected = new Set(values)
  const choices = options.map(option => ({ ...option, checked: selected.has(option.value) }))
  return {
    options: choices,
    value: choices.filter(option => option.checked).map(option => option.value).join(',')
  }
}

function toField(config) {
  const { uuid, configKey: key, configType: type, configValue } = config
  let value = configValue == null ? '' : String(configValue)
  const choice = type === CONFIG_TYPES.SINGLE_SELECT || type === CONFIG_TYPES.MULTI_SELECT
  const options = choice && Array.isArray(config.options) ? config.options : []
  const selection = type === CONFIG_TYPES.MULTI_SELECT ? multiSelection(options, value.split(',')) : { options }
  if (type === CONFIG_TYPES.MULTI_SELECT) value = selection.value
  if (type === CONFIG_TYPES.SWITCH) value = String(value === 'true')
  if (type === CONFIG_TYPES.DATETIME) value = value.trim()
  const tags = type === CONFIG_TYPES.CUSTOM_MULTI_SELECT ? parseTags(value) : []
  if (type === CONFIG_TYPES.CUSTOM_MULTI_SELECT) value = tags.join(',')
  return {
    uuid, key, type, value,
    choiceLabel: type === CONFIG_TYPES.SINGLE_SELECT ? (options.find(option => option.value === value) || {}).label || '' : '',
    selectedCount: type === CONFIG_TYPES.MULTI_SELECT && value ? value.split(',').length : 0,
    name: config.configName || key,
    editable: choice ? options.length > 0 : [
      CONFIG_TYPES.TEXT, CONFIG_TYPES.SWITCH, CONFIG_TYPES.INTEGER,
      CONFIG_TYPES.DECIMAL, CONFIG_TYPES.DATETIME, CONFIG_TYPES.CUSTOM_MULTI_SELECT
    ].includes(type),
    options: selection.options,
    initial: value,
    min: -2147483648,
    display: choice ? '暂无可用选项' : (configValue == null ? '未设置' : value),
    error: '',
    ...(type === CONFIG_TYPES.CUSTOM_MULTI_SELECT ? { tags, pending: '' } : {}),
    ...(type === CONFIG_TYPES.DATETIME ? dateParts(value) : {})
  }
}

function validate(field, value) {
  const text = value.trim()
  if (field.type === CONFIG_TYPES.INTEGER && (!/^[+-]?\d+$/.test(text) || Number(text) < field.min || Number(text) > 2147483647)) {
    return '请输入有效的 32 位整数'
  }
  if (field.type === CONFIG_TYPES.DECIMAL && !/^[+-]?(?:\d+(?:\.\d*)?|\.\d+)(?:[eE][+-]?\d+)?$/.test(text)) {
    return '请输入有效的小数'
  }
  if (field.type === CONFIG_TYPES.DATETIME && text && !/^\d{4}-\d{2}-\d{2} ([01]\d|2[0-3]):[0-5]\d:[0-5]\d$/.test(text)) {
    return '请选择完整的日期和时间'
  }
  return ''
}

Page({
  ...access,
  data: {
    ...access.data,
    configTypes: CONFIG_TYPES,
    fields: [],
    groups: [],
    keyword: '',
    openIndex: -1,
    revealCode: false,
    changedCount: 0,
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
      const groups = await getSystemSettings()
      if (!current()) return
      if (!Array.isArray(groups)) throw new Error('系统设置数据异常')
      const fields = []
      this._groups = groups.map(({ groupUuid, groupName, configs }) => {
        const indexes = configs.map(config => {
          const index = fields.length
          fields.push(toField(config))
          return index
        })
        return { groupUuid, groupName, indexes }
      })
      this._loadedVersion = version
      this.setData({
        fields,
        groups: this._groups,
        keyword: '',
        openIndex: -1,
        revealCode: false,
        changedCount: 0,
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

  search(event) {
    const keyword = event.detail.value
    const query = keyword.trim().toLowerCase()
    const groups = !query ? this._groups : this._groups.map(group => {
      const indexes = group.indexes.filter(index => {
        const field = this.data.fields[index]
        return [group.groupName, field.name, field.key].join(' ').toLowerCase().includes(query)
      })
      return { ...group, indexes }
    }).filter(group => group.indexes.length)
    this.setData({ keyword, groups, openIndex: -1 })
  },

  toggleOptions(event) {
    if (this.data.saving) return
    const index = Number(event.currentTarget.dataset.index)
    this.setData({ openIndex: this.data.openIndex === index ? -1 : index })
  },

  toggleCode() {
    this.setData({ revealCode: !this.data.revealCode })
  },

  change(event) {
    const { index, action } = event.currentTarget.dataset
    let field = this.data.fields[index]
    if (this.data.saving || !field.editable) return
    let value = event.detail.value
    if (field.type === CONFIG_TYPES.SINGLE_SELECT) {
      const option = field.options.find(item => item.value === value)
      if (!option) return
      field = { ...field, choiceLabel: option.label }
    } else if (field.type === CONFIG_TYPES.MULTI_SELECT) {
      const selection = multiSelection(field.options, value)
      field = { ...field, options: selection.options, selectedCount: value.length }
      value = selection.value
    } else if (field.type === CONFIG_TYPES.CUSTOM_MULTI_SELECT) {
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
    fields[index] = { ...field, value, error, ...(field.type === CONFIG_TYPES.DATETIME ? dateParts(value) : {}) }
    const changed = fields.filter(item => item.editable && item.value !== item.initial)
    this.setData({
      ['fields[' + index + ']']: fields[index],
      changedCount: changed.length,
      ...(field.type === CONFIG_TYPES.SINGLE_SELECT ? { openIndex: -1 } : {}),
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
        ...(field.type === CONFIG_TYPES.CUSTOM_MULTI_SELECT ? { tags: parseTags(field.value), pending: '' } : {})
      }))
      this.setData({ fields, canSave: false, changedCount: 0, openIndex: -1, revealCode: false })
      wx.showToast({ title: '设置已保存' })
    } catch (error) {
      if (current()) this.setData({ error: error.message || '保存失败' })
    } finally {
      if (current()) this.setData({ saving: false })
    }
  }
})
