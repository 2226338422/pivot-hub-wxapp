const { request } = require('../utils/request')

function sendLoginCode(email) {
  return request({
    url: `/system/auth/mail/code?email=${encodeURIComponent(email)}&scene=login`,
    method: 'POST',
    requiresAuth: false
  })
}

function sendRebindCode(email) {
  return request({
    url: `/system/auth/mail/code?email=${encodeURIComponent(email)}&scene=rebind`,
    method: 'POST'
  })
}

function loginByEmail(email, code) {
  return request({
    url: '/system/auth/login/email',
    method: 'POST',
    data: { email, code, clientType: 3 },
    requiresAuth: false
  })
}

function logout() {
  return request({ url: '/system/auth/logout', method: 'POST', timeout: 10000 })
}

module.exports = { sendLoginCode, sendRebindCode, loginByEmail, logout }
