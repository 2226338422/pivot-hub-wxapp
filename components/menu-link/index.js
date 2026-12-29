const { menuStore } = require('../../store/index')
const { openFeature } = require('../../utils/navigation')

Component({
  properties: {
    menuCode: String,
    title: String,
    description: String,
    icon: String,
    type: {
      type: String,
      value: 'card'
    }
  },

  data: {
    menu: null
  },

  observers: {
    menuCode() {
      if (this._unsubscribe) this.syncMenu()
    }
  },

  lifetimes: {
    attached() {
      this._unsubscribe = menuStore.onChange(() => this.syncMenu())
      this.syncMenu()
    },

    detached() {
      if (this._unsubscribe) this._unsubscribe()
      this._unsubscribe = null
    }
  },

  methods: {
    syncMenu() {
      const menu = menuStore.getMenu(this.data.menuCode)
      const visible = menu && !menu.children.length && menuStore.isFeaturePath(menu.wxappUrl)
      this.setData({ menu: visible ? menu : null })
    },

    async navigate() {
      if (!this.data.menu || this._opening) return
      this._opening = true
      try {
        await openFeature(this.data.menuCode)
      } catch (error) {
        if (!error.cancelled) wx.showToast({ title: error.message || '页面打开失败', icon: 'none' })
      } finally {
        this._opening = false
      }
    }
  }
})
