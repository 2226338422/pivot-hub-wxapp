const auth = require('./auth')
const { getCurrentUserMenuTree } = require('../../api/menu')

let groups = null
let pending = null
const listeners = new Set()

function onChange(listener) {
  listeners.add(listener)
  return () => listeners.delete(listener)
}

function setGroups(value) {
  groups = value
  listeners.forEach(listener => listener())
}

function clearMenus() {
  pending = null
  setGroups(null)
}

function isFeaturePath(path) {
  return typeof path === 'string' &&
    /^\/pages\/(?:[\w-]+\/)+index$/.test(path) &&
    path !== '/pages/login/index'
}

function toItem(node) {
  if (!node || typeof node.uuid !== 'string' || !node.uuid.trim() ||
      typeof node.code !== 'string' || !node.code.trim()) return null
  const path = typeof node.wxappUrl === 'string' ? node.wxappUrl.trim() : ''
  if (!isFeaturePath(path)) return null
  return {
    uuid: node.uuid,
    code: node.code,
    menuName: node.menuName || node.code,
    wxappUrl: path,
    icon: node.wxappIcon || 'icon-grid',
    sort: Number(node.sort) || 0,
    children: []
  }
}

function normalize(nodes) {
  if (!Array.isArray(nodes)) throw new Error('功能菜单返回格式不正确')
  return nodes.map(function (node) {
    if (!node || !node.uuid || !node.code) return null
    const children = (Array.isArray(node.children) ? node.children : []).map(toItem).filter(Boolean)
    if (!children.length) return toItem(node)
    children.sort(function (a, b) { return a.sort - b.sort })
    return {
      uuid: node.uuid,
      code: node.code,
      menuName: node.menuName || node.code,
      icon: node.wxappIcon || 'icon-grid',
      sort: Number(node.sort) || 0,
      children,
      count: children.length
    }
  }).filter(Boolean).sort(function (a, b) { return a.sort - b.sort })
}

function loadMenus(force) {
  if (!auth.isLoggedIn()) return Promise.reject(new Error('请先登录'))
  const version = auth.getVersion()
  if (pending && pending.version === version) return pending.promise
  if (force) setGroups(null)
  if (groups) return Promise.resolve(groups)
  const task = { version, promise: null }
  task.promise = getCurrentUserMenuTree().then(function (data) {
    if (version !== auth.getVersion()) {
      const error = new Error('登录状态已变化')
      error.cancelled = true
      throw error
    }
    setGroups(normalize(data))
    return groups
  }).finally(function () {
    if (pending === task) pending = null
  })
  pending = task
  return task.promise
}

function getMenu(code) {
  for (const group of groups || []) {
    if (group.code === code) return group
    const child = group.children.find(function (item) { return item.code === code })
    if (child) return child
  }
  return null
}

function getGroup(uuid) {
  return (groups || []).find(function (group) { return group.uuid === uuid }) || null
}

function canAccessPage(code, path) {
  const item = getMenu(code)
  return Boolean(item && !item.children.length && item.wxappUrl === path)
}

module.exports = { loadMenus, clearMenus, getMenu, getGroup, canAccessPage, isFeaturePath, onChange }
