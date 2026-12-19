const navigation = require('../../../../utils/navigation')
const { authStore, menuStore } = require('../../../../store/index')
const parent = '/pages/system/roles/index'
const { getAllMenuTree } = require('../../../../api/menu')
const { getRoleDetail, getRoleMenuIds, saveRoleMenuPermissions } = require('../../../../api/role')

function buildTree(tree, ids, nodes, depth = 0) {
  if (!Array.isArray(tree)) throw new Error('菜单树格式错误')
  return tree.map(item => {
    if (!item || !item.uuid || nodes.has(item.uuid)) throw new Error('菜单数据异常')
    const node = {
      id: item.uuid,
      name: item.menuName || item.code,
      disabled: item.disabled || item.status === 0,
      granted: ids.has(item.uuid),
      checked: ids.has(item.uuid),
      partial: false,
      expanded: true,
      depth
    }
    nodes.set(node.id, node)
    node.children = buildTree(item.children, ids, nodes, depth + 1)
    return node
  })
}

function updateParent(node) {
  const available = node.children.filter(child => !child.disabled)
  if (node.disabled || !available.length) return
  node.checked = available.every(child => child.checked)
  node.partial = !node.checked && available.some(child => child.checked || child.partial)
}

function selectBranch(node, checked) {
  if (node.disabled) return
  node.checked = checked
  node.partial = false
  node.children.forEach(child => selectBranch(child, checked))
}

Page({
  data: {
    state: 'loading',
    message: '',
    name: '',
    rows: [],
    canExpand: false,
    canCollapse: false,
    readonly: true,
    saving: false,
    error: ''
  },

  onLoad(options) {
    this._version = authStore.getVersion()
    this._id = options.id
    const readonly = options.mode !== 'edit'
    this.setData({ readonly })
    wx.setNavigationBarTitle({ title: readonly ? '查看菜单权限' : '修改菜单权限' })
    this.load(false)
  },

  onShow() {
    if (!this.current()) navigation.goRoot('functions')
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
    if (!navigation.ensureLogin(parent)) return
    this.setData({ state: 'loading', message: '' })
    try {
      await menuStore.loadMenus(force)
      if (!this.current()) return
      if (!menuStore.canAccessPage('role_management', parent)) {
        this.setData({ state: 'denied', message: '你没有角色管理权限' })
        return
      }
      await this.loadContent()
    } catch (error) {
      if (this.current()) this.setData({ state: 'error', message: error.message || '加载失败，请重试' })
    }
  },

  async loadContent() {
    if (!this._id) throw new Error('缺少角色标识')
    const [role, tree, ids] = await Promise.all([
      getRoleDetail(this._id), getAllMenuTree(), getRoleMenuIds(this._id)
    ])
    if (!this.current()) return
    if (!role || role.uuid !== this._id || !Array.isArray(ids) || ids.some(id => typeof id !== 'string')) {
      throw new Error('角色权限数据异常')
    }
    this._nodes = new Map()
    this._roots = buildTree(tree, new Set(ids), this._nodes)
    this._ordered = Array.from(this._nodes.values()).reverse()
    for (const node of this._ordered) {
      if (node.children.some(child => !child.disabled && (child.checked || child.partial))) {
        updateParent(node)
      }
    }
    this.setData({ name: role.name, state: 'ready', saving: false, error: '' })
    this.renderRows()
  },

  renderRows() {
    const rows = []
    const visit = node => {
      const { children, ...row } = node
      rows.push({ ...row, branch: children.length > 0 })
      if (node.expanded) children.forEach(visit)
    }
    this._roots.forEach(visit)
    this.setData({
      rows,
      canExpand: rows.some(row => row.branch && !row.expanded),
      canCollapse: rows.some(row => row.branch && row.expanded)
    })
  },

  setAllExpanded(event) {
    const expanded = event.currentTarget.dataset.action === 'expand'
    for (const node of this._nodes.values()) {
      if (node.children.length) node.expanded = expanded
    }
    this.renderRows()
  },

  expand(event) {
    const node = this._nodes.get(event.currentTarget.dataset.id)
    node.expanded = !node.expanded
    this.renderRows()
  },

  toggle(event) {
    const node = this._nodes.get(event.currentTarget.dataset.id)
    if (this.data.readonly || this.data.saving || node.disabled) return
    selectBranch(node, !node.checked)
    const parents = new Set([node])
    for (const ancestor of this._ordered) {
      if (ancestor.children.some(child => parents.has(child))) {
        updateParent(ancestor)
        parents.add(ancestor)
      }
    }
    this.setData({ error: '' })
    this.renderRows()
  },

  async save() {
    if (!this.current() || this.data.readonly || this.data.saving || !this._nodes.size) return
    const menuIds = []
    for (const node of this._nodes.values()) {
      if (node.disabled ? node.granted : node.checked || node.partial) menuIds.push(node.id)
    }
    this.setData({ saving: true, error: '' })
    try {
      const result = await saveRoleMenuPermissions(this._id, menuIds)
      if (this._version !== authStore.getVersion()) return
      menuStore.clearMenus()
      try {
        await menuStore.loadMenus(true)
      } catch {
        if (this.current()) {
          this.setData({ state: 'error', saving: false, message: '权限已保存，菜单刷新失败，请重新加载' })
        }
        return
      }
      if (!this.current()) return
      if (!Array.isArray(result)) throw new Error('权限已提交，请重新进入页面确认')
      wx.showToast({ title: '权限已保存' })
      wx.navigateBack({ fail: () => navigation.goRoot('functions') })
    } catch (error) {
      if (!this.current()) return
      this.setData({ saving: false, error: error.message || '保存失败' })
    }
  }
})
