const api = require('../../../../api/favorite')
const map = require('../../../../utils/map')
const base = map.childPage()

Page({
  ...base,
  data: {
    ...base.data,
    themeName: '',
    visible: false,
    highlightId: '',
    keyboard: 0,
    categories: [],
    categoryId: '',
    name: '',
    sort: '0'
  },

  onLoad(options) {
    this._keyboardListener = ({ height }) => {
      if (this.data.visible && !this._unloaded) this.setData({ keyboard: Math.max(0, height || 0) })
    }
    wx.onKeyboardHeightChange(this._keyboardListener)
    base.onLoad.call(this, options)
  },

  onHide() {
    clearTimeout(this._blurTimer)
    if (this.data.keyboard) this.setData({ keyboard: 0 })
  },

  onUnload() {
    clearTimeout(this._blurTimer)
    clearTimeout(this._highlightTimer)
    wx.offKeyboardHeightChange(this._keyboardListener)
    base.onUnload.call(this)
  },

  async loadContent({ themeId }) {
    if (!themeId) throw new Error('缺少主题标识')
    const [theme, categories] = await Promise.all([api.getTheme(themeId), api.listCategories(themeId)])
    if (!theme || theme.uuid !== themeId) throw new Error('主题不存在')
    if (this.current()) this.setData({ themeName: theme.name, categories })
  },

  create() {
    if (this.data.saving) return
    const { categories } = this.data
    const max = categories.reduce((value, item) => Math.max(value, Number(item.sort)), -Infinity)
    const sort = categories.length ? Math.min(max + 1, 2147483647) : 1
    this.setData({ visible: true, categoryId: '', name: '', sort: String(sort), error: '' })
  },

  edit(event) {
    const item = this.data.categories[event.currentTarget.dataset.index]
    if (!item || this.data.saving) return
    this.setData({ visible: true, categoryId: item.uuid, name: item.name, sort: String(item.sort), error: '' })
  },

  close() {
    if (!this.data.saving) this.setData({ visible: false, keyboard: 0, error: '' })
  },

  inputFocus(event) {
    clearTimeout(this._blurTimer)
    if (event.detail.height > 0) this._keyboardListener(event.detail)
  },

  inputBlur() {
    clearTimeout(this._blurTimer)
    this._blurTimer = setTimeout(() => this._keyboardListener({ height: 0 }), 120)
  },

  step(event) {
    if (this.data.saving) return
    try {
      const next = map.sortValue(this.data.sort || '0') + Number(event.currentTarget.dataset.delta)
      this.setData({ sort: String(map.sortValue(next)), error: '' })
    } catch (error) {
      this.setData({ error: error.message })
    }
  },

  save() {
    this.submit(async () => {
      const { name, sort, categoryId, categories } = this.data
      if (!name.trim()) throw new Error('请输入分类名称')
      const target = categoryId ? { categoryId } : { themeId: this._options.themeId }
      const saved = await api.saveCategory({ ...target, name: name.trim(), sort: map.sortValue(sort) })
      if (!this.current()) return
      const list = categories.filter(item => item.uuid !== saved.uuid).concat(saved)
      this.setData({
        categories: list.sort((a, b) => a.sort - b.sort),
        visible: false, keyboard: 0, highlightId: saved.uuid
      })
      clearTimeout(this._highlightTimer)
      this._highlightTimer = setTimeout(() => {
        if (this.current()) this.setData({ highlightId: '' })
      }, 1600)
      wx.showToast({ title: categoryId ? '修改已保存' : '分类已创建' })
    })
  },

  more(event) {
    const item = this.data.categories[event.currentTarget.dataset.index]
    if (!item || this.data.saving) return
    wx.showActionSheet({
      itemList: ['删除分类'],
      itemColor: '#c54a50',
      success: ({ tapIndex }) => {
        if (tapIndex === 0 && this.current()) this.remove(item)
      }
    })
  },

  remove(item) {
    this.submit(async () => {
      if (!await map.confirmDelete('确定删除分类「' + item.name + '」吗？') || !this.current()) return
      await api.deleteCategory(item.uuid)
      if (!this.current()) return
      this.setData({ categories: this.data.categories.filter(row => row.uuid !== item.uuid) })
      wx.showToast({ title: '分类已删除' })
    })
  }
})
