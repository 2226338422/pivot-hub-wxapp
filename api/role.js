const { request } = require('../utils/request')

const root = '/system/role'

function getRolePage(data) {
  return request({ url: root + '/page', data })
}

function getRoleDetail(roleId) {
  return request({ url: root + '/detail', data: { roleId } })
}

function addRole(data) {
  return request({ url: root + '/add', method: 'POST', data })
}

function updateRole(data) {
  return request({ url: root + '/update', method: 'PUT', data })
}

function deleteRole(roleId) {
  return request({ url: root + '/delete?roleId=' + encodeURIComponent(roleId), method: 'DELETE' })
}

function getRoleMenuIds(roleId) {
  return request({ url: root + '/getMenuIds', data: { roleId } })
}

function saveRoleMenuPermissions(roleId, menuIds) {
  return request({ url: root + '/saveMenuPermissions', method: 'PUT', data: { roleId, menuIds } })
}

module.exports = {
  getRolePage,
  getRoleDetail,
  addRole,
  updateRole,
  deleteRole,
  getRoleMenuIds,
  saveRoleMenuPermissions
}
