const { createFeaturePage } = require('../../../utils/navigation')
const { authStore } = require('../../../store/index')
const api = require('../../../api/favorite')
const amap = require('../../../api/amap')
const map = require('../../../utils/map')
const access = createFeaturePage('map_favorites')

const filters = [{ name: '全部分类' }, { name: '未分类', uncategorized: true }]

Page({
  ...access,
  data: {
    ...access.data,
    themes: [],
    theme: null,
    themeIndex: 0,
    categories: filters,
    categoryIndex: 0,
    keyword: '',
    center: map.overview,
    scale: 4,
    markers: [],
    selectedId: '',
    items: [],
    pageNum: 1,
    pageSize: 20,
    total: 0,
    loading: false,
    error: '',
    busy: false,
    detail: null,
    expanded: true
  },

  current(token) {
    return !this._unloaded && this._token === token && authStore.getVersion() === this._version
  },

  async checkAccess(force) {
    const token = {}
    this._token = token
    this._version = authStore.getVersion()
    this.setData({ detail: null, busy: false })
    await access.checkAccess.call(this, force)
    if (!this.current(token) || this.data.accessState !== 'ready') return
    this.setData({ accessState: 'loading' })
    try {
      const themes = await api.listThemes()
      if (!this.current(token)) return
      const id = this._savedTheme || (this.data.theme && this.data.theme.uuid)
      const themeIndex = Math.max(0, themes.findIndex(theme => theme.uuid === id))
      this._savedTheme = ''
      this.setData({ themes, themeIndex })
      if (themes.length) await this.showTheme(themes[themeIndex], token)
      else this.setData({ theme: null, accessState: 'ready' })
    } catch (error) {
      if (this.current(token)) this.setData({ accessState: 'error', accessMessage: error.message || '主题加载失败' })
    }
  },

  async showTheme(theme, token) {
    const [list, points] = await Promise.all([api.listCategories(theme.uuid), api.listMarkers(theme.uuid)])
    if (!this.current(token)) return
    const same = this.data.theme && this.data.theme.uuid === theme.uuid
    const categories = filters.concat(list)
    const previous = this.data.categories[this.data.categoryIndex]
    const categoryIndex = same ? Math.max(0, categories.findIndex(item =>
      item.uuid === previous.uuid && item.uncategorized === previous.uncategorized)) : 0
    if (!same) this._keyword = ''
    this._points = points.filter(point => map.coordinate(point))
    const focus = this._points.find(point => point.uuid === this._savedPoint)
    this._savedPoint = ''
    const themeCenter = map.themeCenter(theme)
    const center = map.coordinate(focus) || themeCenter || map.coordinate(this._points[0])
    this._markers = this._points.map((point, i) => map.marker(point, i + 1, point === focus ? point.name : '', point === focus ? 32 : 22))
    if (themeCenter) this._markers.push(map.themeMarker(themeCenter, this._markers.length + 1))
    this.setData({
      theme, categories, categoryIndex, markers: this._markers.slice(0, 1000),
      selectedId: focus ? focus.uuid : '',
      keyword: same ? this.data.keyword : '',
      center: center || map.overview,
      scale: center ? theme.defaultZoom || 14 : 4,
      accessState: 'ready'
    }, () => this.appendMarkers(token, 1000))
    if (!center) this.cityCenter(token)
    this.load(same ? this.data.pageNum : 1)
  },

  appendMarkers(token, start) {
    if (!this.current(token) || start >= this._markers.length) return
    const patch = {}
    const end = Math.min(start + 1000, this._markers.length)
    for (let i = start; i < end; i++) patch['markers[' + i + ']'] = this._markers[i]
    this.setData(patch, () => this.appendMarkers(token, end))
  },

  async cityCenter(token) {
    const task = {}
    this._centerTask = task
    try {
      const city = await amap.getMapCity()
      if (!this.current(token) || task !== this._centerTask || !city.available || !city.bounds) return
      const { southWest, northEast } = city.bounds
      const center = map.coordinate({
        longitude: (+southWest[0] + +northEast[0]) / 2,
        latitude: (+southWest[1] + +northEast[1]) / 2
      })
      if (center) this.setData({ center, scale: 11 })
    } catch {
      return
    }
  },

  switchTheme(event) {
    this._savedTheme = this.data.themes[event.detail.value].uuid
    this.checkAccess(false)
  },

  openPage(path, query, point) {
    wx.navigateTo({
      url: '/pages/map/favorites/' + path + '/index' + (query ? '?' + query : ''),
      events: {
        saved: result => {
          this._savedTheme = result.themeId
          this._savedPoint = result.pointId
        }
      },
      success: result => {
        if (point) result.eventChannel.emit('selection', point)
      }
    })
  },

  createTheme() {
    this.openPage('theme')
  },

  manage() {
    const theme = this.data.theme
    const token = this._token
    wx.showActionSheet({
      itemList: ['创建主题', '编辑主题', '删除主题'],
      success: async ({ tapIndex }) => {
        if (!this.current(token)) return
        if (tapIndex === 0) return this.createTheme()
        if (tapIndex === 1) return this.openPage('theme', 'themeId=' + theme.uuid)
        if (!await map.confirmDelete('删除主题「' + theme.name + '」及其所有分类、地点和笔记？')) return
        this.remove(token, () => api.deleteTheme(theme.uuid))
      }
    })
  },

  manageCategories() {
    this.openPage('category', 'themeId=' + this.data.theme.uuid)
  },

  async remove(token, action) {
    if (!this.current(token) || this.data.busy) return
    this.setData({ busy: true })
    try {
      await action()
      if (this.current(token)) this.checkAccess(false)
    } catch (error) {
      if (!this.current(token)) return
      this.setData({ busy: false })
      wx.showToast({ title: error.message || '删除失败', icon: 'none' })
    }
  },

  async removePoint() {
    const point = this.data.detail
    const token = this._token
    if (!point || !point.uuid || !await map.confirmDelete('删除「' + point.name + '」及其笔记？')) return
    this.remove(token, () => api.deletePoint(point.uuid))
  },

  add() {
    this.openPage('edit', 'themeId=' + this.data.theme.uuid)
  },

  edit() {
    const point = this.data.detail
    if (!point) return
    const query = 'themeId=' + this.data.theme.uuid
    if (point.uuid) this.openPage('edit', query + '&pointId=' + point.uuid)
    else this.openPage('edit', query, point)
  },

  navigate(event) {
    const index = event.currentTarget.dataset.index
    const point = index == null ? this.data.detail : this.data.items[index]
    const position = map.coordinate(point)
    if (!position) return wx.showToast({ title: '地点坐标无效', icon: 'none' })
    wx.openLocation({
      ...position, name: point.name || '选中地点', address: point.address || point.district || '',
      fail: () => wx.showToast({ title: '无法打开位置，请稍后重试', icon: 'none' })
    })
  },

  input(event) {
    this.setData({ keyword: event.detail.value })
  },

  search() {
    this._keyword = this.data.keyword.trim()
    this.load(1)
  },

  category(event) {
    this.setData({ categoryIndex: Number(event.detail.value) })
    this.search()
  },

  onPageChange(event) {
    this.load(event.detail.pageNum, event.detail.pageSize)
  },

  retry() {
    this.load(this.data.pageNum)
  },

  async load(pageNum, pageSize = this.data.pageSize) {
    const { theme, categories, categoryIndex } = this.data
    const token = this._token
    const category = categories[categoryIndex]
    const query = { themeId: theme.uuid, keyword: this._keyword || '', pageNum, pageSize }
    if (category.uuid) query.categoryId = category.uuid
    if (category.uncategorized) query.uncategorized = true
    this._query = query
    this.setData({ pageNum, pageSize, loading: true, error: '', items: [] })
    try {
      const page = await api.pagePoints(query)
      if (!this.current(token) || this._query !== query) return
      const last = Math.max(1, Math.ceil(page.total / pageSize))
      if (pageNum > last) return this.load(last)
      this.setData({ items: page.list, total: Number(page.total), loading: false })
    } catch (error) {
      if (this.current(token) && this._query === query) {
        this.setData({ error: error.message || '地点加载失败', loading: false })
      }
    }
  },

  toggleList() {
    this.setData({ expanded: !this.data.expanded })
  },

  focus(point, scale = 15) {
    this._centerTask = null
    this.setData({ center: map.coordinate(point), scale })
    wx.createMapContext('favorites', this).moveToLocation(map.coordinate(point))
  },

  home() {
    this.highlight(null)
    const center = map.themeCenter(this.data.theme)
    if (center) this.focus(center, this.data.theme.defaultZoom)
    else if (this._points.length > 1) {
      wx.createMapContext('favorites', this).includePoints({
        points: this._points.map(map.coordinate), padding: [40, 40, 40, 40]
      })
    } else if (this._points.length) this.focus(this._points[0])
    else this.focus(map.overview, 4)
  },

  async locate() {
    const token = this._token
    try {
      const point = await map.locate()
      if (!this.current(token)) return
      this.preview({ ...point, name: '我的位置', manual: true })
    } catch (error) {
      if (this.current(token)) wx.showToast({ title: error.message, icon: 'none' })
    }
  },

  preview(point) {
    if (!this.highlight(point.uuid)) this.focus(point)
    const patch = { detail: point }
    if (!point.uuid) {
      patch['markers[' + this._markers.length + ']'] = map.marker(point, this._markers.length + 1, point.name)
    }
    this.setData(patch)
  },

  pick(event) {
    const position = map.coordinate(event.detail)
    if (position && !this.data.busy) this.preview({ ...position, manual: true, name: '地图选点' })
  },

  selected(event) {
    this.preview(event.detail)
  },

  marker(event) {
    const point = this._points[event.detail.markerId - 1]
    if (point && !this.data.busy) this.highlight(point.uuid)
  },

  highlight(id) {
    const patch = { selectedId: id || '' }
    let target
    this._points.forEach((point, i) => {
      const active = point.uuid === id
      if (!active && point.uuid !== this.data.selectedId) return
      if (active) target = point
      const marker = map.marker(point, i + 1, active ? point.name : '', active ? 32 : 22)
      this._markers[i] = marker
      patch['markers[' + i + ']'] = marker
    })
    this.setData(patch)
    if (target) this.focus(target, 16)
    return target
  },

  focusPoint(event) {
    if (this.data.busy) return
    this.highlight(event.currentTarget.dataset.id)
    wx.pageScrollTo({ selector: '#favorites', duration: 250 })
  },

  showDetail(event) {
    this.openDetail(event.currentTarget.dataset.id)
  },

  async openDetail(id) {
    if (this.data.busy) return
    const token = this._token
    this.setData({ busy: true })
    try {
      const detail = await api.getPoint(id)
      if (!this.current(token)) return
      if (!detail || detail.themeId !== this.data.theme.uuid) throw new Error('地点不存在')
      this.preview(detail)
    } catch (error) {
      if (this.current(token)) wx.showToast({ title: error.message || '详情加载失败', icon: 'none' })
    } finally {
      if (this.current(token)) this.setData({ busy: false })
    }
  },

  copy() {
    const { longitude, latitude } = this.data.detail
    wx.setClipboardData({ data: longitude + ',' + latitude })
  },

  close() {
    if (this.data.detail && !this.data.detail.uuid) {
      this.setData({ detail: null, markers: this._markers.slice(0, 1000) },
        () => this.appendMarkers(this._token, 1000))
    } else this.setData({ detail: null })
  },

  preventScroll() {}
})
