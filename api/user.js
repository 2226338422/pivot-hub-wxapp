const { request } = require('../utils/request')

function getUserInfo() {
  return request({ url: '/system/user/getUserInfo' })
}

function updateUserInfo(data) {
  return request({ url: '/system/user/updateUserInfo', method: 'PUT', data })
}

function rebindEmail(email, code) {
  return request({
    url: '/system/user/rebindEmail',
    method: 'PUT',
    data: { email, code }
  })
}

module.exports = { getUserInfo, updateUserInfo, rebindEmail }
