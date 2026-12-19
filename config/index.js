const BASE_URLS = {
  develop: 'http://127.0.0.1:10010/api',
  trial: '',
  release: ''
}

function getBaseUrl() {
  const accountInfo = wx.getAccountInfoSync()
  const miniProgram = accountInfo && accountInfo.miniProgram
  const envVersion = (miniProgram && miniProgram.envVersion) || 'develop'
  const baseUrl = BASE_URLS[envVersion]

  if (typeof baseUrl !== 'string' || !baseUrl.trim()) {
    throw new Error(`请在 config/index.js 中配置小程序 ${envVersion} 环境的 API 地址`)
  }

  return baseUrl.trim().replace(/\/+$/, '')
}

module.exports = { getBaseUrl }
