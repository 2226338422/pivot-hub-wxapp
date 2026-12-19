function buildRows(fields, value = {}) {
  return fields.map(field => ({
    ...field,
    order: value[field.key] === 1 ? 1 : (field.required || value[field.key] === 0 ? 0 : null)
  }))
}

Component({
  properties: {
    fields: { type: Array, value: [] },
    value: { type: Object, value: {} },
    disabled: Boolean
  },

  data: {
    visible: false,
    rows: [],
    summary: '',
    priority: ''
  },

  observers: {
    'fields, value'(fields, value) {
      const active = buildRows(fields, value).filter(row => row.order !== null)
      const summary = active.map(row => row.label + (row.order ? ' ↑' : ' ↓')).join('  ')
      this.setData({ summary, priority: fields.map(field => field.label).join(' → ') })
    }
  },

  methods: {
    open() {
      if (this.data.disabled) return
      this.setData({ visible: true, rows: buildRows(this.data.fields, this.data.value) })
    },
    close() {
      this.setData({ visible: false })
    },
    select(event) {
      const { index, order } = event.currentTarget.dataset
      this.setData({ ['rows[' + index + '].order']: order === 'none' ? null : Number(order) })
    },
    reset() {
      this.setData({ rows: buildRows(this.data.fields, {}) })
    },
    confirm() {
      const value = {}
      for (const row of this.data.rows) {
        if (row.order !== null) value[row.key] = row.order
      }
      this.close()
      this.triggerEvent('change', { value })
    },
    preventScroll() {}
  }
})
