const { request } = require('../utils/request')

const root = '/business/map/amap'
const get = (path, data) => request({ url: root + path, data })

function getProvinceOptions() {
  return get('/province-options')
}

function getMapCity() {
  return request({ url: root + '/city', timeout: 8000 })
}

function listMapCities() {
  return get('/cities')
}

function searchTips(data) {
  return get('/searchTips', data)
}

function searchPois(data) {
  return get('/searchPois', data)
}

function poiDetail(poiId) {
  return get('/poiDetail', { poiId })
}

function reverseGeocode(data) {
  return get('/reverseGeocode', data)
}

module.exports = {
  getProvinceOptions,
  getMapCity,
  listMapCities,
  searchTips,
  searchPois,
  poiDetail,
  reverseGeocode
}
