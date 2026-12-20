const { request } = require('../utils/request')

const root = '/business/life/todo/'
const get = (path, data) => request({ url: root + path, data })

function page(data) {
  return get('page', data)
}

function detail(uuid) {
  return get('detail', { uuid })
}

function calendar(month) {
  return get('calendar', { month })
}

function addTodo(data) {
  return request({ url: root + 'add', method: 'POST', data })
}

function updateTodo(data) {
  return request({ url: root + 'update', method: 'PUT', data })
}

function completeTodo(uuid) {
  return request({ url: root + 'complete', method: 'PUT', data: { uuid } })
}

function undoCompleteTodo(uuid) {
  return request({ url: root + 'undo-complete', method: 'PUT', data: { uuid } })
}

function cancelTodo(uuid) {
  return request({ url: root + 'cancel', method: 'PUT', data: { uuid } })
}

function restoreTodo(uuid) {
  return request({ url: root + 'restore', method: 'PUT', data: { uuid } })
}

function deleteTodo(uuid) {
  return request({
    url: root + 'delete?uuid=' + encodeURIComponent(uuid),
    method: 'DELETE'
  })
}

module.exports = {
  page,
  detail,
  calendar,
  addTodo,
  updateTodo,
  completeTodo,
  undoCompleteTodo,
  cancelTodo,
  restoreTodo,
  deleteTodo
}
