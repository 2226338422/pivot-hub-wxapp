Component({
  properties: {
    options: { type: Array, value: [] },
    value: { type: Array, value: [] },
    title: { type: String, value: '请选择' },
    placeholder: { type: String, value: '请选择（可多选）' },
    disabled: { type: Boolean, value: false },
    loading: { type: Boolean, value: false },
    error: { type: String, value: '' }
  },

  data: {
    visible: false,
    keyword: '',
    tags: [],
    draft: [],
    rows: []
  },

  observers: {
    'value, options'(value, options) {
      const labels = new Map(options.map(item => [item.value, item.label]))
      const tags = value.map(code => ({ value: code, label: labels.get(code) || code }))
      this.setData({ tags })
    },
    'options, draft, keyword'(options, draft, keyword) {
      const selected = new Set(draft)
      const query = keyword.trim().toLowerCase()
      const rows = options
        .filter(item => item.label.toLowerCase().includes(query) || item.value.toLowerCase().includes(query))
        .map(item => ({ ...item, checked: selected.has(item.value) }))
      this.setData({ rows })
    }
  },

  methods: {
    open() {
      if (this.data.disabled) return
      this.setData({ visible: true, keyword: '', draft: this.data.value.slice() })
    },
    cancel() {
      this.setData({ visible: false })
    },
    search(event) {
      this.setData({ keyword: event.detail.value })
    },
    toggle(event) {
      const code = event.currentTarget.dataset.value
      const draft = this.data.draft.slice()
      const index = draft.indexOf(code)
      if (index < 0) draft.push(code)
      else draft.splice(index, 1)
      this.setData({ draft })
    },
    clear() {
      this.setData({ draft: [] })
    },
    confirm() {
      if (this.data.disabled || this.data.loading || this.data.error) return
      this.triggerEvent('change', { value: this.data.draft.slice() })
      this.cancel()
    },
    remove(event) {
      if (this.data.disabled) return
      const code = event.currentTarget.dataset.value
      this.triggerEvent('change', { value: this.data.value.filter(item => item !== code) })
    },
    retry() {
      this.triggerEvent('retry')
    },
    preventScroll() {}
  }
})
