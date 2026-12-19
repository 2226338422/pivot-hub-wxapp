const api = require('../../../../api/favorite')
const map = require('../../../../utils/map')
const base = map.childPage()

Page({
  ...base,
  data: {
    ...base.data,
    name: '',
    description: '',
    sort: '0',
    zoom: '14',
    center: map.overview,
    centerName: '',
    locating: false,
    selected: false,
    markers: []
  },

  async loadContent({ themeId }) {
    if (!themeId) return
    wx.setNavigationBarTitle({ title: '编辑主题' })
    const theme = await api.getTheme(themeId)
    if (!this.current()) return
    if (!theme || theme.uuid !== themeId) throw new Error('主题不存在')
    this.setData({
      name: theme.name,
      description: theme.description || '',
      zoom: String(theme.defaultZoom),
      sort: String(theme.sort)
    })
    const center = map.themeCenter(theme)
    if (center) this.select(center)
  },

  select(center, centerName = '') {
    this.setData({ center, centerName, selected: true, markers: [map.marker(center, 1, '主题中心')] })
  },

  async locate() {
    if (this.data.locating || this.data.saving) return
    this.setData({ locating: true })
    try {
      const position = await map.locate()
      if (!position) throw new Error('未获取到有效位置')
      if (this.current()) this.select(position, '当前位置')
    } catch (error) {
      if (this.current()) wx.showToast({ title: error.message, icon: 'none' })
    } finally {
      if (this.current()) this.setData({ locating: false })
    }
  },

  onSearch(event) {
    const point = map.coordinate(event.detail)
    if (point && !this.data.saving && !this.data.locating) this.select(point, event.detail.name)
  },

  pick(event) {
    const point = map.coordinate(event.detail)
    if (point && !this.data.saving && !this.data.locating) this.select(point)
  },

  clear() {
    this.setData({ selected: false, centerName: '', markers: [] })
  },

  save() {
    this.submit(async () => {
      const { name, description, zoom, sort, selected, center } = this.data
      if (!name.trim()) throw new Error('请输入主题名称')
      if (!Number.isInteger(Number(zoom)) || zoom < 3 || zoom > 20) throw new Error('缩放级别为 3 至 20 的整数')
      const data = {
        name: name.trim(), description, defaultZoom: Number(zoom), sort: map.sortValue(sort),
        centerLongitude: selected ? center.longitude : null,
        centerLatitude: selected ? center.latitude : null
      }
      if (this._options.themeId) data.themeId = this._options.themeId
      const theme = await api.saveTheme(data)
      this.finish({ themeId: theme.uuid })
    })
  }
})
