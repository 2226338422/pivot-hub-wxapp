const navigation = require('../../../utils/navigation')
const { authStore, menuStore } = require('../../../store/index')
const { getAnnouncementManageDetail } = require('../../../api/announcement')
const { fileUrls } = require('../../../utils/fileUrl')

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
  data: {
    state: 'loading',
    message: '',
    article: null,
    images: []
  },

  onLoad(options) {
    this._id = options.id || ''
    this._version = authStore.getVersion()
    this.load(false)
  },

  onShow() {
    if (this._version !== authStore.getVersion()) {
      navigation.goRoot('functions')
    }
  },

  onUnload() {
    this._unloaded = true
  },

  current() {
    return !this._unloaded && this._version === authStore.getVersion()
  },

  retry() {
    this.load(true)
  },

  async load(force) {
    if (!navigation.ensureLogin('/pages/announcement/manage/index')) return
    this.setData({ state: 'loading', message: '' })
    try {
      await menuStore.loadMenus(force)
      if (!this.current()) return
      if (!menuStore.canAccessPage('notice_manage', '/pages/announcement/manage/index')) {
        this.setData({ state: 'denied', message: '你没有公告管理权限' })
        return
      }
      if (!this._id) throw new Error('缺少公告 ID')
      const article = await getAnnouncementManageDetail(this._id)
      if (!this.current()) return
      if (!article || !article.uuid) throw new Error('公告不存在')
      const ids = article.fileIds || []
      const urls = await fileUrls(ids)
      if (!this.current()) return
      this.setData({
        state: 'ready',
        article,
        statusName: ['草稿', '已发布', '已撤回'][article.status],
        time: formatTime(article.publishTime || article.createTime),
        images: ids.map(id => ({ id, url: urls[id] || '' }))
      })
    } catch (error) {
      if (this.current()) this.setData({ state: 'error', message: error.message || '公告加载失败' })
    }
  },

  imageError(event) {
    this.setData({ ['images[' + event.currentTarget.dataset.index + '].url']: '' })
  },

  preview(event) {
    const urls = this.data.images.map(image => image.url).filter(Boolean)
    wx.previewImage({ current: event.currentTarget.dataset.url, urls })
  }
})
