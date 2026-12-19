const { request } = require('../utils/request')

const root = '/system/announcement'
const manage = root + '/manage'

function getAnnouncementFeed(data) {
  return request({ url: root + '/feed', data })
}

function getLatestAnnouncement() {
  return request({ url: root + '/latest' })
}

function getAnnouncementManagePage(data) {
  return request({ url: manage + '/page', data })
}

function getAnnouncementManageDetail(id) {
  return request({ url: manage + '/detail', data: { id } })
}

function createAnnouncement(data) {
  return request({ url: manage + '/create', method: 'POST', data })
}

function updateAnnouncement(id, data) {
  return request({ url: manage + '/update?id=' + encodeURIComponent(id), method: 'PUT', data })
}

function publishAnnouncement(id) {
  return request({ url: manage + '/publish?id=' + encodeURIComponent(id), method: 'POST' })
}

function withdrawAnnouncement(id) {
  return request({ url: manage + '/withdraw?id=' + encodeURIComponent(id), method: 'POST' })
}

module.exports = {
  getAnnouncementFeed,
  getLatestAnnouncement,
  getAnnouncementManagePage,
  getAnnouncementManageDetail,
  createAnnouncement,
  updateAnnouncement,
  publishAnnouncement,
  withdrawAnnouncement
}
