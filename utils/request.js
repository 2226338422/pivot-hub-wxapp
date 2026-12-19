const { getBaseUrl } = require('../config/index')
const auth = require('../store/modules/auth')

let refreshPending = null

function sendRequest(options, accessToken) {
  const { url, method = 'GET', data, headers, timeout = 60000, isUpload } = options
  return new Promise((resolve, reject) => {
    const header = isUpload ? {} : { 'content-type': 'application/json' }
    for (const [name, value] of Object.entries(headers || {})) {
      const key = name.toLowerCase()
      if (key === 'authorization' || (isUpload && key === 'content-type')) continue
      header[key] = value
    }
    if (accessToken) header.Authorization = `Bearer ${accessToken}`

    const config = {
      url: `${getBaseUrl()}/${url.replace(/^\/+/, '')}`,
      header,
      timeout,
      success({ statusCode, data: body }) {
        if (isUpload && typeof body === 'string') {
          try {
            body = JSON.parse(body)
          } catch (error) {
            body = null
          }
        }
        const code = body && body.code
        if (statusCode >= 200 && statusCode < 300 && (code === 200 || code === 201)) {
          resolve(body.data)
          return
        }

        const error = new Error((body && body.msg) || `请求失败（HTTP ${statusCode}）`)
        error.statusCode = statusCode
        error.code = code
        reject(error)
      },
      fail() {
        reject(new Error('网络请求失败，请稍后重试'))
      }
    }

    if (!isUpload) {
      wx.request({ ...config, method, data })
      return
    }

    const { filePath, name, formData, onProgress } = options
    const task = wx.uploadFile({ ...config, filePath, name, formData })
    if (typeof onProgress === 'function') {
      task.onProgressUpdate(event => onProgress(event.progress))
    }
  })
}

function cancelledError() {
  const error = new Error('登录状态已变化')
  error.cancelled = true
  return error
}

function checkVersion(version) {
  if (auth.getVersion() !== version) throw cancelledError()
}

function refreshOnce(version, refreshToken, timeout) {
  if (refreshPending && refreshPending.version === version) return refreshPending.promise

  const pending = { version, promise: null }
  refreshPending = pending
  pending.promise = sendRequest({
    url: '/system/auth/refresh',
    method: 'POST',
    data: { refreshToken },
    timeout
  }).then(tokens => {
    if (!auth.updateSession(tokens, version)) throw cancelledError()
  }).catch(error => {
    checkVersion(version)
    if (error.code === 40301 || error.statusCode === 401) auth.clearSession()
    throw error
  }).finally(() => {
    if (refreshPending === pending) refreshPending = null
  })

  return pending.promise
}

async function requestWithSession(options, session, version, retried) {
  const { requiresAuth = true } = options
  if (requiresAuth && !session) throw new Error('请先登录')

  try {
    const data = await sendRequest(options, requiresAuth ? session.accessToken : undefined)
    checkVersion(version)
    return data
  } catch (error) {
    checkVersion(version)
    const expired = error.statusCode === 401 && error.code === 40302
    if (!requiresAuth || (!expired && error.code !== 40301)) throw error
    let currentSession = auth.getSession()
    if (session.accessToken === currentSession.accessToken) {
      if (!expired || retried) {
        auth.clearSession()
        throw error
      }
      await refreshOnce(version, currentSession.refreshToken, options.timeout)
      checkVersion(version)
      currentSession = auth.getSession()
    } else if (retried) {
      throw error
    }

    return requestWithSession(options, currentSession, version, true)
  }
}

async function request(options) {
  const version = auth.getVersion()
  if (options.requiresAuth !== false && refreshPending && refreshPending.version === version) {
    await refreshPending.promise
    checkVersion(version)
  }
  return requestWithSession(options, auth.getSession(), version, false)
}

function upload(options) {
  if (typeof options.filePath !== 'string' || !options.filePath.trim()) {
    return Promise.reject(new Error('请选择要上传的文件'))
  }
  return request({ ...options, isUpload: true })
}

module.exports = { request, upload }
