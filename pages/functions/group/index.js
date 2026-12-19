const { authStore: auth, menuStore: menu } = require('../../../store/index')
const navigation = require('../../../utils/navigation')
Page({
  data: { state: 'loading', message: '', children: [] },
  onLoad(options) { this.groupId = options.uuid || '' },
  onShow() { this._unloaded = false; this.load(false) },
  onUnload() { this._unloaded = true },
  retry() { this.load(true) },
  load(force) {
    if (!navigation.ensureLogin()) return
    const version = auth.getVersion()
    this.setData({ state: 'loading', message: '' })
    menu.loadMenus(force).then(() => {
      if (this._unloaded || version !== auth.getVersion()) return
      const group = menu.getGroup(this.groupId)
      if (!group || !group.children.length) {
        this.setData({ state: 'denied', message: '该分组暂无可访问的功能' })
        return
      }
      wx.setNavigationBarTitle({ title: group.menuName })
      this.setData({ state: 'ready', children: group.children })
    }).catch(error => {
      if (this._unloaded || error.cancelled || version !== auth.getVersion()) return
      this.setData({ state: 'error', message: error.message || '加载失败，请重试' })
    })
  },
  openFeature(event) {
    navigation.openFeature(event.currentTarget.dataset.code).catch(error => {
      if (!error.cancelled) wx.showToast({ title: error.message, icon: 'none' })
    })
  }
})
