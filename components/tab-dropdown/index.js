Component({
  properties: {
    options: {
      type: Array,
      value: []
    },
    value: {
      type: null,
      value: null
    },
    labelKey: {
      type: String,
      value: 'label'
    },
    valueKey: {
      type: String,
      value: 'value'
    },
    maxLabelWidth: {
      type: Number,
      value: 152
    },
    dropdownTitle: {
      type: String,
      value: '全部选项'
    },
    searchPlaceholder: {
      type: String,
      value: '搜索选项'
    },
    addLabel: {
      type: String,
      value: '添加'
    },
    searchable: Boolean,
    showAdd: Boolean,
    disabled: Boolean
  },

  data: {
    expanded: false,
    tabs: [],
    target: '',
    matches: [],
    keyword: ''
  },

  observers: {
    'options, value, labelKey, valueKey, disabled, searchable'() {
      const { options, value, labelKey, valueKey } = this.data
      const tabs = (options || []).map((item, index) => ({
        index,
        label: item[labelKey] == null ? '' : String(item[labelKey]),
        active: item[valueKey] === value
      }))
      const selected = tabs.find(tab => tab.active)
      this.setData({
        tabs,
        target: selected ? 'tab-' + selected.index : '',
        expanded: false,
        keyword: '',
        matches: []
      })
    }
  },

  pageLifetimes: {
    hide() {
      this.close()
    }
  },

  methods: {
    toggle() {
      const { disabled, expanded, tabs } = this.data
      if (disabled || !tabs.length) return
      if (expanded) {
        this.close()
        return
      }
      this.setData({
        expanded: true,
        matches: tabs,
        keyword: ''
      })
    },

    close() {
      if (!this.data.expanded) return
      this.setData({
        expanded: false,
        matches: [],
        keyword: ''
      })
    },

    search(event) {
      if (!this.data.searchable || !this.data.expanded) return
      const keyword = event.detail.value
      const query = keyword.trim().toLowerCase()
      this.setData({
        keyword,
        matches: this.data.tabs.filter(tab => tab.label.toLowerCase().includes(query))
      })
    },

    select(event) {
      const { options, valueKey, disabled } = this.data
      const index = event.currentTarget.dataset.index
      const item = options[index]
      if (disabled || !item) return
      this.close()
      const value = item[valueKey]
      if (value === this.data.value) {
        this.setData({ target: '' }, () => {
          this.setData({ target: 'tab-' + index })
        })
        return
      }
      this.triggerEvent('change', { value, item, index })
    },

    add() {
      if (this.data.disabled || !this.data.showAdd) return
      this.close()
      this.triggerEvent('add')
    },

    preventScroll() {}
  }
})
