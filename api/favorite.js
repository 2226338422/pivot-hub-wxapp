const { request } = require('../utils/request')

const root = '/business/map'
const get = (path, data) => request({ url: root + path, data })
const post = (path, data) => request({ url: root + path, method: 'POST', data })

function listThemes() {
  return get('/theme/list')
}

function getTheme(themeId) {
  return get('/theme/detail', { themeId })
}

function saveTheme(data) {
  return post(data.themeId ? '/theme/update' : '/theme/add', data)
}

function deleteTheme(themeId) {
  return post('/theme/delete', { themeId })
}

function listCategories(themeId) {
  return get('/category/list', { themeId })
}

function saveCategory(data) {
  return post(data.categoryId ? '/category/update' : '/category/add', data)
}

function deleteCategory(categoryId) {
  return post('/category/delete', { categoryId })
}

function pagePoints(data) {
  return get('/point/page', data)
}

function listMarkers(themeId) {
  return get('/point/markers', { themeId })
}

function getPoint(pointId) {
  return get('/point/detail', { pointId })
}

function savePoint(data) {
  return post(data.pointId ? '/point/update' : '/point/add', data)
}

function deletePoint(pointId) {
  return post('/point/delete', { pointId })
}

module.exports = {
  listThemes,
  getTheme,
  saveTheme,
  deleteTheme,
  listCategories,
  saveCategory,
  deleteCategory,
  pagePoints,
  listMarkers,
  getPoint,
  savePoint,
  deletePoint
}
