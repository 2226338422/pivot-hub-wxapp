const { request } = require('../utils/request')

const root = '/business/life/weather/'

function listWeatherCities() {
  return request({
    url: root + 'list'
  })
}

function listWeatherDistricts() {
  return request({
    url: root + 'districts'
  })
}

function addWeatherCity(adcode) {
  return request({
    url: root + 'add',
    method: 'POST',
    data: { adcode }
  })
}

function deleteWeatherCity(uuid) {
  return request({
    url: root + 'delete?uuid=' + encodeURIComponent(uuid),
    method: 'DELETE'
  })
}

module.exports = {
  listWeatherCities,
  listWeatherDistricts,
  addWeatherCity,
  deleteWeatherCity
}
