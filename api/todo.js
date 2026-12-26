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

function repeatDetail(uuid) {
  return get('repeat/detail', { uuid })
}

function updateRepeat(data) {
  return request({ url: root + 'repeat/update', method: 'PUT', data })
}

function cancelReminder(uuid) {
  return request({ url: root + 'cancel-reminder', method: 'PUT', data: { uuid } })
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

function cancelRepeat(uuid) {
  return request({ url: root + 'repeat/cancel', method: 'PUT', data: { uuid } })
}

function restoreRepeat(uuid) {
  return request({ url: root + 'repeat/restore', method: 'PUT', data: { uuid } })
}

function deleteRepeat(uuid) {
  return request({
    url: root + 'repeat/delete?uuid=' + encodeURIComponent(uuid),
    method: 'DELETE'
  })
}

function cancelRepeatReminder(uuid) {
  return request({ url: root + 'repeat/cancel-reminder', method: 'PUT', data: { uuid } })
}

module.exports = {
  cancelRepeat,
  restoreRepeat,
  deleteRepeat,
  cancelRepeatReminder,
  page,
  detail,
  calendar,
  addTodo,
  updateTodo,
  completeTodo,
  undoCompleteTodo,
  repeatDetail,
  updateRepeat,
  cancelReminder,
  cancelTodo,
  restoreTodo,
  deleteTodo
}
