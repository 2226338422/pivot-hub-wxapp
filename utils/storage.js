function get(key, fallback = null) {
  try {
    return wx.getStorageSync(key)
  } catch (error) {
    return fallback
  }
}

function set(key, value) {
  try {
    wx.setStorageSync(key, value)
    return true
  } catch (error) {
    return false
  }
}

function remove(key) {
  try {
    wx.removeStorageSync(key)
    return true
  } catch (error) {
    return set(key, '')
  }
}

module.exports = { get, set, remove }
