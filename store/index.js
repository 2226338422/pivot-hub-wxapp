const authStore = require('./modules/auth')
const userStore = require('./modules/user')
const menuStore = require('./modules/menu')
const { clearFileUrlCache } = require('../utils/fileUrl')

let sessionVersion = authStore.getVersion()

authStore.onChange(() => {
  const version = authStore.getVersion()
  if (version === sessionVersion) return
  sessionVersion = version
  userStore.clearUserInfo()
  menuStore.clearMenus()
  clearFileUrlCache()
})

module.exports = {
  authStore,
  userStore,
  menuStore,
  restoreSession: authStore.restoreSession,
  clearSession: authStore.clearSession
}
