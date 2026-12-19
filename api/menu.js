const { request } = require('../utils/request')

function getCurrentUserMenuTree() {
  return request({ url: '/system/menu/getCurrentUserMenuTree' })
}

function getAllMenuTree() {
  return request({ url: '/system/menu/getAllMenuTree' })
}

module.exports = { getCurrentUserMenuTree, getAllMenuTree }
