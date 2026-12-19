const { request } = require('../utils/request')

const root = '/system/scheduled-tasks'

function getScheduledTaskPage(data) {
  return request({ url: root + '/page', data })
}

function getScheduledTaskRuns(taskCode, data) {
  return request({ url: root + '/' + encodeURIComponent(taskCode) + '/runs', data })
}

function getScheduledTaskRunDetail(runId) {
  return request({ url: root + '/runs/' + encodeURIComponent(runId) })
}

function runScheduledTask(taskCode) {
  return request({ url: root + '/run?taskCode=' + encodeURIComponent(taskCode), method: 'POST' })
}

module.exports = {
  getScheduledTaskPage,
  getScheduledTaskRuns,
  getScheduledTaskRunDetail,
  runScheduledTask
}
