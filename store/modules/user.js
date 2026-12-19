let userInfo = null

function setUserInfo(user) {
  if (!user || !user.uuid) throw new Error('用户信息无效')
  userInfo = {
    uuid: user.uuid,
    nickname: user.nickname || '',
    email: user.email || '',
    avatarFileId: user.avatarFileId || '',
    provinceCodes: Array.isArray(user.provinceCodes) ? user.provinceCodes.slice() : [],
    remark: user.remark || ''
  }
}

function getUserInfo() {
  return userInfo && { ...userInfo, provinceCodes: userInfo.provinceCodes.slice() }
}

function clearUserInfo() {
  userInfo = null
}

module.exports = { setUserInfo, getUserInfo, clearUserInfo }
