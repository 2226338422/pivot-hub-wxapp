const { authStore: auth, userStore, menuStore } = require('../../store/index')
const { fileUrl } = require('../../utils/fileUrl')
const navigation = require('../../utils/navigation')

Page({
  data: {
    state: 'loading',
    message: '',
    user: null,
    avatarUrl: '',
    avatarText: '',
    shortcuts: [
      { code: 'map_favorites', name: '地图', icon: 'icon-pin' },
      { code: 'life_todo', name: '待办清单', icon: 'icon-check' },
      { code: 'life_ledger', name: '记账', icon: 'icon-wallet' },
      { code: 'life_weather', name: '天气订阅', icon: 'icon-sun' }
    ]
  },
  onShow() {
    this.loadHome()
  },
  async loadHome() {
    if (!navigation.ensureLogin('/pages/home/index')) return
    const version = auth.getVersion()
    this.setData({ state: 'loading', message: '' })
    try {
      const groups = await menuStore.loadMenus(true)
      if (this._unloaded || version !== auth.getVersion()) return
      if (!groups.length) {
        this.setData({ state: 'empty' })
        return
      }
    } catch (error) {
      if (this._unloaded || error.cancelled || version !== auth.getVersion()) return
      this.setData({ state: 'error', message: error.message || '菜单加载失败，请重试' })
      return
    }

    const user = userStore.getUserInfo()
    const fileId = user.avatarFileId
    const avatarText = Array.from(user.nickname || user.email)[0] || '枢'
    const avatarChanged = this._avatarId !== fileId
    this._avatarId = fileId
    this.setData({ state: 'ready', user, avatarText, avatarUrl: avatarChanged ? '' : this.data.avatarUrl })
    if (!fileId) return

    const avatarUrl = await fileUrl(fileId)
    if (this._avatarId === fileId && version === auth.getVersion()) this.setData({ avatarUrl })
  },
  onUnload() {
    this._unloaded = true
    this._avatarId = null
  },
  onAvatarError() { this.setData({ avatarUrl: '' }) },
  openShortcut(event) {
    navigation.openFeature(event.currentTarget.dataset.code).catch(error => {
      if (!error.cancelled) wx.showToast({ title: error.message || '暂时无法打开', icon: 'none' })
    })
  }
})
