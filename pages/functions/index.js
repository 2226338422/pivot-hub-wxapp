const { authStore: auth, menuStore: menu } = require('../../store/index')
const navigation = require('../../utils/navigation')
Page({
  data: { groups: [], state: 'loading', message: '' },
  onShow() { this._unloaded = false; this.load(true) },
  onUnload() { this._unloaded = true },
  onPullDownRefresh() { this.load(true).finally(() => wx.stopPullDownRefresh()) },
  retry() { this.load(true) },
  load(force) {
    if (!navigation.ensureLogin('/pages/functions/index')) return Promise.resolve()
    const version = auth.getVersion()
    this.setData({ state: 'loading', message: '' })
    return menu.loadMenus(force).then(groups => {
      if (this._unloaded || version !== auth.getVersion()) return
      this.setData({ groups, state: groups.length ? 'ready' : 'empty' })
    }).catch(error => {
      if (this._unloaded || error.cancelled || version !== auth.getVersion()) return
      this.setData({ state: 'error', message: error.message || '功能加载失败' })
    })
  },
  openGroup(event) {
    const item = this.data.groups.find(group => group.uuid === event.currentTarget.dataset.uuid)
    if (!item) return
    if (item.children.length) {
      wx.navigateTo({ url: '/pages/functions/group/index?uuid=' + encodeURIComponent(item.uuid) })
      return
    }
    navigation.openFeature(item.code).catch(error => {
      if (!error.cancelled) wx.showToast({ title: error.message, icon: 'none' })
    })
  }
})
