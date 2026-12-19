const { request } = require('../utils/request')

const root = '/system/wxpusher'

function getBindQrcode() {
  return request({ url: root + '/qrcode' })
}

function getWxPusherStatus() {
  return request({ url: root + '/status' })
}

function unbindWxPusher() {
  return request({ url: root + '/unbind', method: 'DELETE' })
}

module.exports = { getBindQrcode, getWxPusherStatus, unbindWxPusher }
