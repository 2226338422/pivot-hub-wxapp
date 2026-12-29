const { ensureLogin } = require('../../../../utils/navigation')
const { authStore, menuStore } = require('../../../../store/index')
const { listWeatherDistricts, addWeatherCity } = require('../../../../api/weather')

const WEATHER_PAGE = '/pages/life/weather/index'
const DISTRICT_PAGE_SIZE = 50

Page({
  data: {
    state: 'loading',
    message: '',
    matches: [],
    busy: false
  },

  onLoad() {
    this.load()
  },

  onUnload() {
    this._unloaded = true
  },

  current() {
    return !this._unloaded && this._version === authStore.getVersion()
  },

  async load(force = false) {
    if (!ensureLogin(WEATHER_PAGE)) return
    this._version = authStore.getVersion()
    this.setData({ state: 'loading', message: '' })
    try {
      await menuStore.loadMenus(force)
      if (!this.current()) return
      if (!menuStore.canAccessPage('life_weather', WEATHER_PAGE)) {
        this.setData({ state: 'denied', message: '暂无天气助手访问权限' })
        return
      }
      const cities = await listWeatherDistricts()
      if (!this.current()) return
      this._cities = cities
      this._choices = cities
      this.setData({
        state: 'ready',
        matches: cities.slice(0, DISTRICT_PAGE_SIZE)
      })
    } catch (error) {
      if (this.current()) {
        this.setData({ state: 'error', message: error.message || '地区加载失败' })
      }
    }
  },

  retry() {
    this.load(true)
  },

  search(event) {
    const keyword = event.detail.value.trim()
    this._choices = this._cities.filter(city =>
      (city.province + city.cityName).includes(keyword)
    )
    this.setData({ matches: this._choices.slice(0, DISTRICT_PAGE_SIZE) })
  },

  loadMoreDistricts() {
    const count = this.data.matches.length
    if (count >= this._choices.length) return
    const next = {}
    this._choices.slice(count, count + DISTRICT_PAGE_SIZE).forEach((city, index) => {
      next['matches[' + (count + index) + ']'] = city
    })
    this.setData(next)
  },

  async addCity(event) {
    if (this.data.busy || this.data.state !== 'ready' || !this.current()) return
    const { adcode } = event.currentTarget.dataset
    this.setData({ busy: true })
    try {
      await addWeatherCity(adcode)
      if (!this.current()) return
      this.getOpenerEventChannel().emit('saved', { adcode })
      wx.navigateBack({
        delta: 1,
        fail: () => wx.redirectTo({ url: WEATHER_PAGE })
      })
    } catch (error) {
      if (!this.current()) return
      this.setData({ busy: false })
      wx.showToast({ title: error.message || '添加失败，请重试', icon: 'none' })
    }
  }
})
