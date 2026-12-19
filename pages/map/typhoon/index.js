const { createFeaturePage } = require('../../../utils/navigation')
const { authStore } = require('../../../store/index')
const api = require('../../../api/typhoon')
const { layers, timeText, valueText } = require('../../../utils/typhoon')
const access = createFeaturePage('map_typhoon')

function emptyMap() {
  return {
    ready: false,
    center: { longitude: 125, latitude: 22 },
    scale: 5,
    markers: [],
    lines: [],
    polygons: [],
    fit: [],
    panel: ''
  }
}

function sourceInfo(data) {
  return {
    source: data.source || '来源未提供',
    url: data.sourceUrl || '',
    updated: timeText(data.sourceUpdatedAt),
    fetched: timeText(data.fetchedAt),
    stale: !!data.stale
  }
}

function forecastInfo(value) {
  const forecast = value || {}
  return {
    agency: forecast.agency || '预报机构未提供',
    issued: timeText(forecast.issuedAt),
    updated: timeText(forecast.updatedAt),
    points: (forecast.points || []).map(point => ({
      time: timeText(point.time),
      level: valueText(point.level),
      speed: valueText(point.windSpeed)
    }))
  }
}

Page({
  ...access,
  data: {
    ...access.data,
    replay: false,
    date: '',
    time: '',
    today: '',
    loading: false,
    error: '',
    storms: [],
    stormIndex: 0,
    info: null,
    ...emptyMap(),
    enabled: { observed: true, forecast: true, wind: true },
    point: null,
    times: [],
    index: 0,
    forecast: null
  },

  async checkAccess(force) {
    this.stop()
    const context = {}
    this._context = context
    this._version = authStore.getVersion()
    await access.checkAccess.call(this, force)
    if (this._context !== context || this._unloaded || this.data.accessState !== 'ready') return
    const now = timeText(Date.now())
    this.setData({ today: now.slice(0, 10), panel: '' })
    this.refresh()
    this._timer = setInterval(() => {
      if (!this.data.replay && !this.data.loading && !this.data.panel) this.refresh()
    }, 60000)
  },

  stop() {
    clearInterval(this._timer)
    this._context = null
    this._request = null
  },

  onHide() {
    this.stop()
  },

  onUnload() {
    this.stop()
    access.onUnload.call(this)
  },

  live() {
    if (this.data.replay) this.changeTime(false, '', '')
  },

  startReplay() {
    if (this.data.replay) return
    const now = timeText(Date.now())
    this.changeTime(true, now.slice(0, 10), now.slice(11, 16))
  },

  onDate(event) {
    this.changeTime(true, event.detail.value, this.data.time)
  },

  onTime(event) {
    this.changeTime(true, this.data.date, event.detail.value)
  },

  changeTime(replay, date, time) {
    this._replayAt = replay ? new Date(date + 'T' + time + ':00+08:00').toISOString() : ''
    this._request = null
    this._chosen = null
    this._detail = null
    this.setData({ ...emptyMap(), replay, date, time, storms: [], info: null, stormIndex: 0 })
    this.refresh()
  },

  current(request) {
    return this._context && this._request === request && this._version === authStore.getVersion()
  },

  async refresh() {
    const request = {}
    this._request = request
    this.setData({ loading: true, error: '' })
    try {
      const data = await api.listTyphoons(this._replayAt)
      if (!this.current(request)) return
      const storms = data.typhoons.filter(item => item && item.id != null && item.active !== false)
        .map(item => ({
          ...item,
          label: [item.number, item.name || '未命名台风', item.level].filter(Boolean).join(' · ')
        }))
      this._listInfo = sourceInfo(data)
      const old = this.data.storms[this.data.stormIndex]
      const index = storms.findIndex(item => old && item.id === old.id)
      const keep = index >= 0 && this.data.ready
      if (!keep) {
        this._detail = null
        this._chosen = null
      }
      this.setData({
        ...(!keep && this.data.ready ? emptyMap() : {}),
        storms, stormIndex: Math.max(0, index),
        info: keep ? { ...this.data.info, stale: this.data.info.stale || data.stale } : this._listInfo
      })
      if (storms.length) await this.loadDetail(request, !keep)
    } catch (error) {
      if (this.current(request)) this.setData({ error: error.message || '台风数据加载失败' })
    } finally {
      if (this.current(request)) this.setData({ loading: false })
    }
  },

  async selectStorm(event) {
    const request = {}
    this._request = request
    this._detail = null
    this._chosen = null
    this.setData({
      ...emptyMap(),
      stormIndex: Number(event.detail.value), loading: true, error: '', info: this._listInfo
    })
    try {
      await this.loadDetail(request, true)
    } catch (error) {
      if (this.current(request)) this.setData({ error: error.message || '台风详情加载失败' })
    } finally {
      if (this.current(request)) this.setData({ loading: false })
    }
  },

  async loadDetail(request, fit) {
    const storm = this.data.storms[this.data.stormIndex]
    const detail = await api.getTyphoonDetail({ typhoonId: storm.id, replayAt: this._replayAt })
    if (!this.current(request)) return
    if (!detail || !detail.typhoon || !Array.isArray(detail.observations)) throw new Error('台风详情数据异常')
    const points = detail.observations.filter(Boolean).sort((a, b) => Date.parse(a.time) - Date.parse(b.time))
    this._detail = { ...detail, observations: points }
    const chosen = this._chosen ? points.findIndex(point => point.time === this._chosen) : -1
    const info = sourceInfo(detail)
    info.stale = info.stale || this._listInfo.stale
    this.setData({ times: points.map(point => timeText(point.time)), forecast: forecastInfo(detail.forecast), info })
    this.draw(chosen < 0 ? points.length - 1 : chosen, fit)
  },

  draw(index, fit) {
    const { enabled } = this.data
    const data = layers(this._detail, index, enabled)
    const source = this._detail.observations[index]
    const point = source ? {
      time: timeText(source.time),
      level: valueText(source.level),
      wind: valueText(source.windSpeed, ' m/s'),
      pressure: valueText(source.pressure, ' hPa'),
      speed: valueText(source.moveSpeed, ' km/h'),
      direction: valueText(source.moveDirection),
      longitude: valueText(source.longitude, '°'),
      latitude: valueText(source.latitude, '°'),
      circles: (source.windCircles || []).map(circle => ({
        level: circle.level,
        values: [circle.northeast, circle.southeast, circle.southwest, circle.northwest].map(v => valueText(v))
      }))
    } : null
    const { markers, lines, polygons } = data
    this._fit = data.fit
    const patch = { index, point, markers, lines, polygons, ready: true }
    if (fit && data.fit.length) {
      patch.center = data.fit[0]
      patch.fit = data.fit.length > 1 ? data.fit : []
    }
    this.setData(patch)
  },

  selectPoint(index) {
    if (!this._detail || !this._detail.observations[index]) return
    this._chosen = this._detail.observations[index].time
    this.draw(index, false)
  },

  marker(event) {
    this.selectPoint(event.detail.markerId - 1)
  },

  onObservation(event) {
    this.selectPoint(Number(event.detail.value))
  },

  toggle(event) {
    const key = event.currentTarget.dataset.key
    this.setData({ ['enabled.' + key]: !this.data.enabled[key] })
    this.draw(this.data.index, false)
  },

  fitMap() {
    if (!this._fit || !this._fit.length) return
    wx.createMapContext('typhoon', this).includePoints({
      points: this._fit, padding: [38, 36, 38, 36]
    })
  },

  open(event) {
    this.setData({ panel: event.currentTarget.dataset.panel })
  },

  close() {
    this.setData({ panel: '' })
  },

  copySource() {
    wx.setClipboardData({ data: this.data.info.url })
  },

  preventScroll() {}
})
