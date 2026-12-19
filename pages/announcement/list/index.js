const { createFeaturePage } = require('../../../utils/navigation')
const { getLatestAnnouncement, getAnnouncementFeed } = require('../../../api/announcement')
const { fileUrls } = require('../../../utils/fileUrl')
const { authStore } = require('../../../store/index')

const access = createFeaturePage('notice_list')

function formatTime(value) {
  if (!value) return '—'
  if (typeof value === 'string' && /^\d{4}-\d\d-\d\d /.test(value)) return value.slice(0, 16)
  const date = new Date(value)
  if (Number.isNaN(date.getTime())) return String(value)
  const pad = n => String(n).padStart(2, '0')
  return date.getFullYear() + '-' + pad(date.getMonth() + 1) + '-' + pad(date.getDate()) +
    ' ' + pad(date.getHours()) + ':' + pad(date.getMinutes())
}

Page({
  ...access,
  data: {
    ...access.data,
    title: '',
    limits: [10, 20, 50],
    limitIndex: 0,
    fields: [{ key: 'publishTimeOrder', label: '发布时间', required: true }],
    sort: { publishTimeOrder: 0 },
    latest: null,
    items: [],
    loading: false,
    hasMore: false,
    error: ''
  },

  async checkAccess(force) {
    await access.checkAccess.call(this, force)
    if (this._unloaded || this.data.accessState !== 'ready') return
    if (this._previewing) {
      this._previewing = false
      return
    }
    this.search()
  },

  onTitle(event) {
    this.setData({ title: event.detail.value })
  },

  changeLimit(event) {
    this.setData({ limitIndex: Number(event.detail.value) })
    this.search()
  },

  changeSort(event) {
    this.setData({ sort: event.detail.value })
    this.search()
  },

  search() {
    const { title, sort, limits, limitIndex } = this.data
    this._query = { title: title.trim(), limit: limits[limitIndex], ...sort }
    this._cursor = null
    this.setData({ items: [], hasMore: false, latest: null })
    this.loadLatest(this._query)
    this.loadBatch()
  },

  async loadLatest(query) {
    try {
      const latest = await getLatestAnnouncement()
      if (!this._unloaded && query === this._query && latest && latest.title) {
        this.setData({ latest: { title: latest.title, time: formatTime(latest.publishTime) } })
      }
    } catch (error) {
      if (!this._unloaded && query === this._query && !error.cancelled) this.setData({ latest: null })
    }
  },

  onReachBottom() {
    if (this.data.hasMore && !this.data.error) this.loadMore()
  },

  loadMore() {
    if (!this.data.loading && this.data.accessState === 'ready') this.loadBatch()
  },

  async loadBatch() {
    const query = this._query
    const version = authStore.getVersion()
    const current = () => !this._unloaded && query === this._query && version === authStore.getVersion()
    this.setData({ loading: true, error: '' })
    try {
      const page = await getAnnouncementFeed(this._cursor ? { ...query, cursorId: this._cursor } : query)
      if (!current()) return
      if (!page || !Array.isArray(page.list) || typeof page.hasMore !== 'boolean' ||
          (page.hasMore && (!page.nextCursorId || page.nextCursorId === this._cursor))) {
        throw new Error('公告列表数据格式不正确')
      }
      const seen = new Set(this.data.items.map(item => item.uuid))
      const rows = page.list.filter(item => !seen.has(item.uuid))
      const ids = rows.reduce((all, item) => all.concat(item.fileIds || []), [])
      const urls = {}
      for (let i = 0; i < ids.length; i += 36) {
        Object.assign(urls, await fileUrls(ids.slice(i, i + 36)))
        if (!current()) return
      }
      const items = rows.map(item => ({
        uuid: item.uuid,
        title: item.title,
        content: item.content,
        time: formatTime(item.publishTime),
        images: (item.fileIds || []).map(id => ({ id, url: urls[id] || '' }))
      }))
      this._cursor = page.nextCursorId
      const updates = { hasMore: page.hasMore }
      const offset = this.data.items.length
      items.forEach((item, index) => {
        updates['items[' + (offset + index) + ']'] = item
      })
      this.setData(updates)
    } catch (error) {
      if (current() && !error.cancelled) this.setData({ error: error.message || '公告加载失败' })
    } finally {
      if (current()) this.setData({ loading: false })
    }
  },

  imageError(event) {
    const { row, image, id } = event.currentTarget.dataset
    const item = this.data.items[row]
    if (!item || !item.images[image] || item.images[image].id !== id) return
    this.setData({ ['items[' + row + '].images[' + image + '].url']: '' })
  },

  preview(event) {
    const { row, image } = event.currentTarget.dataset
    const urls = this.data.items[row].images.map(item => item.url)
    this._previewing = true
    wx.previewImage({
      current: urls[image],
      urls: urls.filter(Boolean),
      fail: () => { this._previewing = false }
    })
  }
})
