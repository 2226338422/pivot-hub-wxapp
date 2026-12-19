const amap = require('../../../../api/amap')
const api = require('../../../../api/favorite')
const map = require('../../../../utils/map')
const base = map.childPage()

Page({
  ...base,
  data: {
    ...base.data,
    name: '',
    address: '',
    note: '',
    categories: [],
    categoryIndex: 0,
    center: map.overview,
    position: null,
    markers: [],
    nearby: [],
    nearbyAddress: '',
    finding: false,
    hint: ''
  },

  async loadContent({ themeId, pointId }) {
    if (!themeId) throw new Error('缺少主题标识')
    if (pointId) wx.setNavigationBarTitle({ title: '编辑地点' })
    const [list, point, theme] = await Promise.all([
      api.listCategories(themeId),
      pointId ? api.getPoint(pointId) : null,
      pointId ? null : api.getTheme(themeId)
    ])
    if (!this.current()) return
    const categories = [{ uuid: '', name: '未分类' }, ...list]
    this.setData({ categories })
    if (pointId) {
      if (!point || point.uuid !== pointId || point.themeId !== themeId) throw new Error('地点不存在')
      this.setData({
        name: point.name, address: point.address || '', note: point.note || '',
        categoryIndex: Math.max(0, categories.findIndex(item => item.uuid === point.categoryId))
      })
      this.place(point)
    } else if (!this.data.position) {
      this.setData({ center: map.themeCenter(theme) || map.overview })
    }
  },

  receivePoint(point) {
    if (this._options.pointId || !map.coordinate(point)) return
    if (point.manual) this.pick({ detail: point })
    else this.choose(point)
  },

  place(point) {
    const position = map.coordinate(point)
    if (!position) throw new Error('无效的地点坐标')
    this._search = null
    this._poiId = point.poiId || ''
    this.setData({
      position, center: position, markers: [map.marker(position, 1)],
      nearby: [], nearbyAddress: '', hint: '', finding: false, error: ''
    })
  },

  choose(point) {
    this.place(point)
    this.setData({
      name: point.name || this.data.name,
      address: point.address || point.district || ''
    })
  },

  onSearch(event) {
    this.choose(event.detail)
  },

  async pick(event) {
    const position = map.coordinate(event.detail)
    if (!position || this.data.saving) return
    this.place(position)
    const token = {}
    this._search = token
    this.setData({ finding: true })
    try {
      const result = await amap.reverseGeocode(position)
      if (!this.current() || token !== this._search) return
      const address = result.address || result.district || ''
      this.setData({
        nearbyAddress: address,
        address: this.data.address || address,
        hint: address && this.data.address && address !== this.data.address ? '选点地址：' + address : '',
        nearby: result.pois || []
      })
    } catch (error) {
      if (this.current() && token === this._search) {
        this.setData({ hint: '地点已选中，地址查询失败，可手动填写。' })
      }
    } finally {
      if (this.current() && token === this._search) this.setData({ finding: false })
    }
  },

  useAddress() {
    if (this.data.nearbyAddress) this.setData({ address: this.data.nearbyAddress, hint: '' })
  },

  async selectNearby(event) {
    const point = this.data.nearby[event.currentTarget.dataset.index]
    if (!point || this.data.finding || this.data.saving) return
    const token = {}
    this._search = token
    this.setData({ finding: true })
    try {
      const detail = point.poiId ? await amap.poiDetail(point.poiId) : point
      if (this.current() && this._search === token) {
        this.choose({ ...detail, address: map.addressOf(detail), poiId: detail.poiId || point.poiId })
      }
    } catch (error) {
      if (this.current() && this._search === token) {
        this.setData({ finding: false, error: error.message || '获取地点失败' })
      }
    }
  },

  category(event) {
    this.setData({ categoryIndex: Number(event.detail.value) })
  },

  save() {
    this.submit(async () => {
      const { name, address, note, position, categories, categoryIndex } = this.data
      if (!position || !name.trim()) throw new Error('请选择位置并填写地点名称')
      const { themeId, pointId } = this._options
      const data = {
        ...position, name: name.trim(), address, note,
        categoryId: categories[categoryIndex].uuid || null
      }
      if (pointId) data.pointId = pointId
      else {
        data.themeId = themeId
        data.source = this._poiId ? 1 : 0
        if (this._poiId) data.amapPoiId = this._poiId
      }
      const saved = await api.savePoint(data)
      this.finish({ pointId: saved.uuid })
    })
  }
})
