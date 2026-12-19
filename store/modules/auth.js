const storage = require('../../utils/storage')
const { AUTH_SESSION, LOGIN_CODE_COOLDOWN } = require('../../constants/storageKeys')
const userStore = require('./user')

const CLIENT_TYPE = 3
const listeners = new Set()

let session = null
let version = 0
let restored = false

function validTokens(tokens) {
  return tokens && tokens.clientType === CLIENT_TYPE &&
    typeof tokens.accessToken === 'string' && tokens.accessToken.trim() &&
    typeof tokens.refreshToken === 'string' && tokens.refreshToken.trim()
}

function copyTokens({ accessToken, refreshToken, clientType, expiresIn, refreshExpiresIn }) {
  return { accessToken, refreshToken, clientType, expiresIn, refreshExpiresIn }
}

function notify() {
  const currentSession = session
  for (const listener of Array.from(listeners)) {
    try {
      listener(currentSession && copyTokens(currentSession))
    } catch (error) {
      console.error('登录状态监听回调执行失败', error)
    }
  }
}

function getSession() {
  return session && copyTokens(session)
}

function restoreSession() {
  if (restored) return getSession()

  const saved = storage.get(AUTH_SESSION)
  restored = true
  if (!saved) return null

  if (!validTokens(saved)) {
    clearSession()
    return null
  }

  session = saved
  version += 1
  notify()
  return getSession()
}

function getVersion() {
  return version
}

function isLoggedIn() {
  return session !== null && userStore.getUserInfo() !== null
}

function saveTokens(tokens) {
  if (!validTokens(tokens) || !Number.isFinite(tokens.expiresIn) || tokens.expiresIn <= 0 ||
      !Number.isFinite(tokens.refreshExpiresIn) || tokens.refreshExpiresIn <= 0) {
    throw new Error('登录凭证无效')
  }

  const now = Date.now()
  const nextSession = {
    ...copyTokens(tokens),
    accessExpiresAt: now + tokens.expiresIn * 1000,
    refreshExpiresAt: now + tokens.refreshExpiresIn * 1000
  }
  if (!storage.set(AUTH_SESSION, nextSession)) {
    clearSession()
    throw new Error('登录凭证保存失败，请检查本地存储空间')
  }
  session = nextSession
  restored = true
}

function setSession(tokens) {
  saveTokens(tokens)
  version += 1
  notify()
}

function updateSession(tokens, expectedVersion) {
  if (version !== expectedVersion || !session) return false

  saveTokens(tokens)
  notify()
  return true
}

function clearSession() {
  session = null
  version += 1
  restored = true
  const removed = storage.remove(AUTH_SESSION)
  const cooldownRemoved = storage.remove(LOGIN_CODE_COOLDOWN)
  if (!removed || !cooldownRemoved) {
    wx.showToast({ title: '本地缓存清理失败', icon: 'none' })
  }
  notify()
}

function onChange(listener) {
  listeners.add(listener)
  return () => listeners.delete(listener)
}

module.exports = {
  restoreSession,
  getSession,
  getVersion,
  isLoggedIn,
  setSession,
  updateSession,
  clearSession,
  onChange
}
