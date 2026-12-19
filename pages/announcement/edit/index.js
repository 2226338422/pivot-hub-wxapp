const navigation = require('../../../utils/navigation')
const { authStore, menuStore } = require('../../../store/index')
const { getAnnouncementManageDetail, createAnnouncement, updateAnnouncement } = require('../../../api/announcement')
const { uploadFile } = require('../../../api/file')
const { fileUrls } = require('../../../utils/fileUrl')

const maxImages = 9
const maxBytes = 5 * 1024 * 1024

function checkImage(file) {
  return new Promise((resolve, reject) => {
    if (file.size > maxBytes) {
      reject(new Error('单张图片不能超过 5 MB'))
      return
    }
    wx.getImageInfo({
      src: file.tempFilePath,
      success(info) {
        if (!['jpg', 'jpeg', 'png', 'webp'].includes((info.type || '').toLowerCase())) {
          reject(new Error('请选择 JPG、PNG 或 WebP 图片'))
          return
        }
        resolve()
      },
      fail() { reject(new Error('图片读取失败，请重新选择')) }
    })
  })
}

Page({
  data: {
    state: 'loading',
    message: '',
    title: '',
    content: '',
    images: [],
    maxImages,
    choosing: false,
    saving: false,
    progress: '',
    error: ''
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
      if (!this._id) {
        this.setData({ state: 'ready' })
        return
      }
      wx.setNavigationBarTitle({ title: '编辑公告' })
      const article = await getAnnouncementManageDetail(this._id)
      if (!this.current()) return
      if (!article || !article.uuid) throw new Error('公告不存在')
      if (article.status !== 0) {
        this.setData({ state: 'denied', message: '只有草稿可以编辑' })
        return
      }
      const ids = article.fileIds || []
      const urls = await fileUrls(ids)
      if (!this.current()) return
      this.setData({
        state: 'ready',
        title: article.title || '',
        content: article.content || '',
        images: ids.map(id => ({ key: id, id, url: urls[id] || '' }))
      })
    } catch (error) {
      if (this.current()) this.setData({ state: 'error', message: error.message || '草稿加载失败' })
    }
  },

  onTitle(event) {
    this.setData({ title: event.detail.value, error: '' })
  },

  onContent(event) {
    this.setData({ content: event.detail.value, error: '' })
  },

  async chooseImages() {
    const { images, saving, choosing } = this.data
    if (saving || choosing || images.length >= maxImages) return
    this.setData({ choosing: true, error: '' })
    try {
      const { tempFiles } = await wx.chooseMedia({
        count: maxImages - images.length,
        mediaType: ['image'],
        sizeType: ['original'],
        sourceType: ['album', 'camera']
      })
      if (!this.current()) return
      await Promise.all(tempFiles.map(checkImage))
      if (!this.current()) return
      const added = tempFiles.map((file, index) => ({
        key: 'local-' + Date.now() + '-' + index,
        id: '',
        url: file.tempFilePath
      }))
      this.setData({ images: images.concat(added) })
    } catch (error) {
      if (this.current() && !/cancel/i.test(error.errMsg || '')) {
        this.setData({ error: error.message || '选择图片失败，请重试' })
      }
    } finally {
      if (this.current()) this.setData({ choosing: false })
    }
  },

  changeImage(event) {
    if (this.data.saving || this.data.choosing) return
    const { index, step } = event.currentTarget.dataset
    const images = this.data.images.slice()
    if (step === 'remove') {
      images.splice(index, 1)
    } else {
      const target = Number(index) + Number(step)
      if (target < 0 || target >= images.length) return
      const [image] = images.splice(index, 1)
      images.splice(target, 0, image)
    }
    this.setData({ images, error: '' })
  },

  preview(event) {
    const urls = this.data.images.map(image => image.url).filter(Boolean)
    wx.previewImage({ current: event.currentTarget.dataset.url, urls })
  },

  imageError(event) {
    const index = this.data.images.findIndex(image => image.key === event.currentTarget.dataset.key)
    if (index >= 0) this.setData({ ['images[' + index + '].url']: '' })
  },

  async save() {
    if (!this.current() || this.data.saving || this.data.choosing || this.data.state !== 'ready') return
    const title = this.data.title.trim()
    const content = this.data.content.trim()
    if (!title || title.length > 20 || !content || content.length > 500) {
      this.setData({ error: '请填写标题（最多 20 字）和正文（最多 500 字）' })
      return
    }

    this.setData({ saving: true, error: '' })
    try {
      const fileIds = []
      for (let i = 0; i < this.data.images.length; i++) {
        const image = this.data.images[i]
        let id = image.id
        if (!id) {
          if (!image.url) throw new Error('请移除无法读取的图片后重新选择')
          this.setData({ progress: '上传图片 ' + (i + 1) + '/' + this.data.images.length })
          const file = await uploadFile(image.url, 'Announcement', 'announcement_file', 'public')
          if (!this.current()) return
          if (!file || !file.uuid) throw new Error('图片上传失败，请重试')
          id = file.uuid
          this.setData({ ['images[' + i + '].id']: id })
        }
        fileIds.push(id)
      }
      const data = { title, content, fileIds }
      this.setData({ progress: '正在保存' })
      if (this._id) await updateAnnouncement(this._id, data)
      else await createAnnouncement(data)
      if (!this.current()) return
      wx.showToast({ title: '草稿已保存', icon: 'success' })
      const backToManage = () => wx.reLaunch({ url: '/pages/announcement/manage/index' })
      if (getCurrentPages().length > 1) wx.navigateBack({ fail: backToManage })
      else backToManage()
    } catch (error) {
      if (this.current()) this.setData({ error: error.message || '草稿保存失败', saving: false, progress: '' })
    }
  }
})
