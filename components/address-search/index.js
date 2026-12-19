const api = require('../../api/amap')
const { coordinate, addressOf } = require('../../utils/map')

let cities = null

Component({
  properties: {
    placeholder: { type: String, value: '搜索地址或地点' },
    disabled: Boolean
  },

  data: {
    city: { name: '全国', adcode: '' },
    choosing: false,
    cities: [],
    cityKeyword: '',
    keyword: '',
    results: [],
    loading: false,
    error: '',
    page: 0,
    more: false
  },

  lifetimes: {
    detached() {
      this.cancel()
    }
  },

  methods: {
    cancel() {
      clearTimeout(this._timer)
      this._request = null
    },

    async chooseCity() {
      if (this.data.disabled) return
      this.cancel()
      this.setData({ choosing: true, cityKeyword: '', results: [], loading: true, error: '', more: false })
      const token = {}
      this._request = token
      try {
        if (!cities) {
          const list = await api.listMapCities()
          cities = [{ name: '全国', adcode: '' }, ...list]
        }
        if (token === this._request) this.setData({ cities, loading: false })
      } catch (error) {
        if (token === this._request) this.setData({ loading: false, error: error.message || '城市加载失败' })
      }
    },

    filterCity(event) {
      const cityKeyword = event.detail.value
      const query = cityKeyword.trim()
      const list = (cities || []).filter(item =>
        [item.name, item.province, item.adcode, item.parentCity].some(value => value && value.includes(query)))
      this.setData({ cityKeyword, cities: list })
    },

    closeCity(event) {
      this.cancel()
      const city = this.data.cities[event.currentTarget.dataset.index] || this.data.city
      this.setData({ city, choosing: false, loading: false, error: '' })
      if (this.data.keyword.trim().length >= 2) this.query(0)
    },

    input(event) {
      this.cancel()
      const keyword = event.detail.value
      this.setData({ keyword, results: [], error: '', more: false, loading: false })
      if (keyword.trim().length >= 2) this._timer = setTimeout(() => this.query(0), 350)
    },

    clear() {
      this.cancel()
      this.setData({ keyword: '', results: [], error: '', more: false, loading: false })
    },

    search() {
      this.query(1)
    },

    next() {
      this.query(this.data.page + 1)
    },

    async query(page) {
      this.cancel()
      const keyword = this.data.keyword.trim()
      if (keyword.length < 2) {
        this.setData({ error: '请输入至少两个字', loading: false })
        return
      }
      const token = {}
      this._request = token
      const params = { keyword }
      if (this.data.city.adcode) params.city = this.data.city.adcode
      this.setData({ loading: true, error: '', more: false })
      try {
        const response = page
          ? await api.searchPois({ ...params, pageNum: page, pageSize: 10 })
          : await api.searchTips(params)
        if (this._request !== token) return
        const list = page ? response.list : response
        if (!page && !list.length) return this.query(1)
        this.setData({
          results: page > 1 ? this.data.results.concat(list) : list,
          page,
          more: !page || (page < 100 && page * 10 < response.total),
          error: list.length ? '' : '没有匹配的地点'
        })
      } catch (error) {
        if (this._request === token) this.setData({ error: error.message || '地址查询失败' })
      } finally {
        if (this._request === token) this.setData({ loading: false })
      }
    },

    async select(event) {
      const item = this.data.results[event.currentTarget.dataset.index]
      if (!item || this.data.disabled || this.data.loading) return
      if (!item.poiId && !coordinate(item)) {
        this.setData({ keyword: item.name })
        return this.query(1)
      }
      const token = {}
      this._request = token
      this.setData({ loading: true, error: '' })
      try {
        const point = item.poiId ? await api.poiDetail(item.poiId) : item
        if (this._request !== token) return
        const position = coordinate(point)
        if (!position) throw new Error('地点缺少有效坐标，请重新选择')
        this.clear()
        this.triggerEvent('select', {
          ...point, ...position, address: addressOf(point),
          poiId: point.poiId || item.poiId || '', name: point.name || item.name
        })
      } catch (error) {
        if (this._request === token) this.setData({ loading: false, error: error.message || '地点详情加载失败' })
      }
    },

    preventScroll() {}
  }
})
