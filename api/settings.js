const { request } = require('../utils/request')

const url = '/system/settings'

function getSystemSettings() {
  return request({ url })
}

function saveSystemSettings(items) {
  return request({ url, method: 'PUT', data: { items } })
}

module.exports = { getSystemSettings, saveSystemSettings }
