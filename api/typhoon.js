const { request } = require('../utils/request')

const root = '/business/map/typhoon'

function listTyphoons(replayAt) {
  return request({ url: root + '/list', data: replayAt ? { replayAt } : {} })
}

function getTyphoonDetail(data) {
  return request({ url: root + '/detail', data })
}

module.exports = { listTyphoons, getTyphoonDetail }
