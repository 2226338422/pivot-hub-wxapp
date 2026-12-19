const { authStore: auth, userStore, clearSession } = require('../../store/index')
const api = require('../../api/auth')
const { fileUrl } = require('../../utils/fileUrl')
const navigation = require('../../utils/navigation')

Page({
  data: { user: null, avatarUrl: '', avatarText: '', loggingOut: false },
  async onShow() {
    if (!navigation.ensureLogin('/pages/mine/index')) return
    const user = userStore.getUserInfo()
    const version = auth.getVersion()
    const fileId = user.avatarFileId
    const avatarText = Array.from(user.nickname || user.email)[0] || '枢'
    const avatarUrl = this._avatarId === fileId ? this.data.avatarUrl : ''
    this._avatarId = fileId
    this.setData({ user, avatarText, avatarUrl })
    if (!fileId) return

    const url = await fileUrl(fileId)
    if (this._avatarId === fileId && version === auth.getVersion()) {
      this.setData({ avatarUrl: url })
    }
  },
  onUnload() { this._avatarId = null },
  onAvatarError() { this.setData({ avatarUrl: '' }) },
  openPage(event) {
    const routes = { profile: '/pages/profile/index', email: '/pages/rebind-email/index', about: '/pages/about/index' }
    const url = routes[event.currentTarget.dataset.page]
    if (url) wx.navigateTo({ url })
  },
  logout() {
    if (this.data.loggingOut) return
    const version = auth.getVersion()
    wx.showModal({
      title: '退出登录', content: '确定退出当前账号吗？', confirmText: '退出', confirmColor: '#f16b73',
      success: async result => {
        if (!result.confirm || this.data.loggingOut || version !== auth.getVersion()) return
        this.setData({ loggingOut: true })
        try {
          await api.logout()
        } catch (error) {
          if (version === auth.getVersion()) {
            wx.showToast({ title: '仅本地退出，服务端注销未确认', icon: 'none' })
          }
        } finally {
          if (version === auth.getVersion()) clearSession()
        }
      }
    })
  }
})
