Component({
  properties: {
    pageNum: { type: Number, value: 1 },
    pageSize: { type: Number, value: 10 },
    sizes: { type: Array, value: [10, 20, 50] },
    total: Number,
    label: String
  },

  data: {
    pages: 1,
    sizeIndex: 0
  },

  observers: {
    'total, pageSize, sizes'(total, pageSize, sizes) {
      this.setData({
        pages: Math.max(1, Math.ceil(total / pageSize)),
        sizeIndex: Math.max(0, sizes.indexOf(pageSize))
      })
    }
  },

  methods: {
    onSize(event) {
      const pageSize = this.data.sizes[Number(event.detail.value)]
      if (!pageSize || pageSize === this.data.pageSize) return
      this.triggerEvent('change', { pageNum: 1, pageSize })
    },

    changePage(event) {
      const { pageNum, pageSize, pages } = this.data
      const next = pageNum + Number(event.currentTarget.dataset.step)
      if (next < 1 || next > pages) return
      this.triggerEvent('change', { pageNum: next, pageSize })
    }
  }
})
