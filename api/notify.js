const { request } = require('../utils/request')

const root = '/system/notify'

function getNotifySettings() {
  return request({ url: root + '/settings' })
}

function updateNotifySettings(channels) {
  return request({ url: root + '/settings', method: 'PUT', data: { channels } })
}

function getMessageSubscriptions() {
  return request({ url: root + '/subscriptions' })
}

function updateMessageSubscription(data) {
  return request({ url: root + '/subscriptions', method: 'PUT', data })
}

function getMessageTypeOptions() {
  return request({ url: root + '/subscriptions/message-types' })
}

function getMessageTemplates(data) {
  return request({ url: root + '/templates', data })
}

function getMessageTemplate(uuid) {
  return request({ url: root + '/templates/' + encodeURIComponent(uuid) })
}

function updateMessageTemplate(data) {
  return request({ url: root + '/templates', method: 'PUT', data })
}

function getInboxMessages({ messageTypes = [], ...data }) {
  const types = messageTypes.map(value => 'messageTypes=' + encodeURIComponent(value))
  const url = root + '/inbox' + (types.length ? '?' + types.join('&') : '')
  return request({ url, data })
}

function getInboxMessage(uuid) {
  return request({ url: root + '/inbox/' + encodeURIComponent(uuid) })
}

function markInboxMessagesRead(uuids) {
  return request({ url: root + '/inbox/read', method: 'PUT', data: { uuids } })
}

function markAllInboxMessagesRead() {
  return request({ url: root + '/inbox/read-all', method: 'PUT' })
}

module.exports = {
  getNotifySettings,
  updateNotifySettings,
  getMessageSubscriptions,
  updateMessageSubscription,
  getMessageTypeOptions,
  getMessageTemplates,
  getMessageTemplate,
  updateMessageTemplate,
  getInboxMessages,
  getInboxMessage,
  markInboxMessagesRead,
  markAllInboxMessagesRead
}
