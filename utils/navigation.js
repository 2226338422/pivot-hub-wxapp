const { authStore, menuStore } = require('../store/index')

const ROOTS = {
  home: '/pages/home/index',
  functions: '/pages/functions/index',
  mine: '/pages/mine/index'
}
const LOCAL_PATHS = [
  ROOTS.home, ROOTS.functions, ROOTS.mine,
  '/pages/functions/group/index', '/pages/profile/index', '/pages/rebind-email/index', '/pages/about/index'
]

function safeRedirect(url) {
  if (typeof url !== 'string') return ROOTS.home
  if (/^%2f/i.test(url)) {
    try { url = decodeURIComponent(url) } catch (error) { return ROOTS.home }
  }
  const path = url.split('?')[0]
  if (LOCAL_PATHS.includes(path)) return url
  return menuStore.isFeaturePath(path) ? url : ROOTS.home
}

function currentUrl() {
  const pages = getCurrentPages()
  const page = pages[pages.length - 1]
  if (!page) return ROOTS.home
  const query = Object.keys(page.options || {}).map(function (key) {
    return encodeURIComponent(key) + '=' + encodeURIComponent(page.options[key])
  }).join('&')
  return '/' + page.route + (query ? '?' + query : '')
}

let openingLogin = false

function openLogin(redirect) {
  if (openingLogin) return
  const destination = safeRedirect(redirect || currentUrl())
  const pages = getCurrentPages()
  const page = pages[pages.length - 1]
  if (page && page.route === 'pages/login/index') return
  openingLogin = true
  wx.reLaunch({
    url: '/pages/login/index?redirect=' + encodeURIComponent(destination),
    complete() { openingLogin = false }
  })
}

function ensureLogin(redirect) {
  if (authStore.isLoggedIn()) return true
  openLogin(redirect)
  return false
}

function goRoot(name) {
  const url = ROOTS[name] || ROOTS.home
  if (!ensureLogin(url)) return
  const pages = getCurrentPages()
  if (pages.length === 1 && '/' + pages[0].route === url) return
  wx.reLaunch({ url })
}

async function openFeature(code) {
  if (!ensureLogin()) return
  await menuStore.loadMenus()
  const item = menuStore.getMenu(code)
  if (!item || item.children.length || !item.wxappUrl) {
    throw new Error('暂无该功能的访问权限')
  }
  return new Promise((resolve, reject) => {
    wx.navigateTo({
      url: item.wxappUrl,
      success: resolve,
      fail: () => reject(new Error('功能页面打开失败，请检查菜单路径和页面注册'))
    })
  })
}

function createFeaturePage(code) {
  return {
    data: { accessState: 'loading', accessMessage: '' },
    onShow() {
      this._unloaded = false
      this.checkAccess(false)
    },
    onUnload() {
      this._unloaded = true
    },
    retryAccess() {
      this.checkAccess(true)
    },
    async checkAccess(force) {
      if (!ensureLogin()) return
      const version = authStore.getVersion()
      this.setData({ accessState: 'loading', accessMessage: '' })
      try {
        await menuStore.loadMenus(force)
        if (this._unloaded || version !== authStore.getVersion()) return
        const allowed = menuStore.canAccessPage(code, '/' + this.route)
        this.setData({
          accessState: allowed ? 'ready' : 'denied',
          accessMessage: allowed ? '' : '你暂时没有这个功能的访问权限'
        })
      } catch (error) {
        if (this._unloaded || error.cancelled || version !== authStore.getVersion()) return
        this.setData({ accessState: 'error', accessMessage: error.message || '功能加载失败，请重试' })
      }
    }
  }
}

module.exports = {
  ROOTS,
  safeRedirect,
  currentUrl,
  openLogin,
  ensureLogin,
  goRoot,
  openFeature,
  createFeaturePage
}
