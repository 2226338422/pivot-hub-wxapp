const navigation = require('../../utils/navigation')
const { authStore, userStore } = require('../../store/index')
const { getUserInfo, updateUserInfo } = require('../../api/user')
const { getProvinceOptions } = require('../../api/amap')
const { uploadFile } = require('../../api/file')
const { fileUrl } = require('../../utils/fileUrl')

function sameProvinces(left, right) {
  return left.length === right.length && left.every(code => right.includes(code))
}

Page({
  data: {
    state: 'loading',
    error: '',
    nickname: '',
    remark: '',
    avatar: '',
    avatarText: '',
    provinceCodes: [],
    provinceOptions: [],
    provinceLoading: false,
    provinceError: '',
    checkingAvatar: false,
    saving: false,
    dirty: false
  },

  onShow() {
    if (!navigation.ensureLogin('/pages/profile/index')) return
    if (this._version === authStore.getVersion()) return
    this._version = authStore.getVersion()
    this.loadProfile()
    this.loadProvinces()
  },

  onUnload() {
    this._unloaded = true
  },

  isCurrent(version) {
    return !this._unloaded && version === authStore.getVersion()
  },

  async loadProfile() {
    const version = this._version
    this.setData({ state: 'loading', error: '' })
    try {
      const user = await getUserInfo()
      if (!this.isCurrent(version)) return
      userStore.setUserInfo(user)
      this.showProfile(userStore.getUserInfo())
    } catch (error) {
      if (this.isCurrent(version)) {
        this.setData({ state: 'error', error: error.message || '个人资料加载失败' })
      }
    }
  },

  async showProfile(user) {
    const version = this._version
    this._original = user
    this._avatarPath = ''
    this._uploadedId = ''
    this.setData({
      state: 'ready',
      nickname: user.nickname,
      remark: user.remark,
      provinceCodes: user.provinceCodes.slice(),
      avatar: '',
      avatarText: Array.from(user.nickname || user.email)[0] || '枢',
      dirty: false
    })
    const url = await fileUrl(user.avatarFileId)
    if (this.isCurrent(version) && this._original === user && !this._avatarPath) {
      this.setData({ avatar: url })
    }
  },

  async loadProvinces() {
    if (this.data.provinceLoading) return
    const version = this._version
    this.setData({ provinceLoading: true, provinceError: '' })
    try {
      const options = await getProvinceOptions()
      if (!this.isCurrent(version)) return
      if (!Array.isArray(options) || !options.length) throw new Error('暂无省份选项')
      this.setData({ provinceOptions: options })
    } catch (error) {
      if (this.isCurrent(version)) {
        this.setData({ provinceError: error.message || '省份加载失败' })
      }
    } finally {
      if (this.isCurrent(version)) this.setData({ provinceLoading: false })
    }
  },

  updateForm(changes) {
    if (this.data.saving) return
    const original = this._original
    const { nickname, remark, provinceCodes } = { ...this.data, ...changes }
    const dirty = Boolean(this._avatarPath) ||
      nickname.trim() !== original.nickname ||
      remark !== original.remark ||
      !sameProvinces(provinceCodes, original.provinceCodes)
    this.setData({ ...changes, dirty })
  },

  onNickname(event) {
    this.updateForm({ nickname: event.detail.value })
  },

  onRemark(event) {
    this.updateForm({ remark: event.detail.value })
  },

  onProvince(event) {
    this.updateForm({ provinceCodes: event.detail.value })
  },

  chooseAvatar(event) {
    const path = event.detail.avatarUrl
    if (!path || this.data.saving || this.data.checkingAvatar) return
    const version = this._version
    this.setData({ checkingAvatar: true })
    wx.getFileSystemManager().getFileInfo({
      filePath: path,
      success: ({ size }) => {
        if (!this.isCurrent(version)) return
        if (size > 5 * 1024 * 1024) {
          wx.showToast({ title: '头像不能超过 5 MB', icon: 'none' })
          return
        }
        this._avatarPath = path
        this._uploadedId = ''
        this.updateForm({ avatar: path })
      },
      fail: () => {
        if (this.isCurrent(version)) wx.showToast({ title: '无法读取头像，请重新选择', icon: 'none' })
      },
      complete: () => {
        if (this.isCurrent(version)) this.setData({ checkingAvatar: false })
      }
    })
  },

  onAvatarError() {
    this.setData({ avatar: '' })
  },

  async save() {
    const { dirty, saving, checkingAvatar, remark, provinceCodes } = this.data
    if (!dirty || saving || checkingAvatar) return
    const nickname = this.data.nickname.trim()
    if (!nickname) {
      wx.showToast({ title: '请输入昵称', icon: 'none' })
      return
    }

    const version = this._version
    if (!this.isCurrent(version)) return
    this.setData({ saving: true })
    try {
      if (this._avatarPath && !this._uploadedId) {
        const file = await uploadFile(this._avatarPath, 'Avatar', 'avatar', 'public')
        if (!this.isCurrent(version)) return
        if (!file || !file.uuid) throw new Error('头像上传失败，请重试')
        this._uploadedId = file.uuid
      }

      const data = { nickname, remark, avatarFileId: this._uploadedId || this._original.avatarFileId }
      if (!sameProvinces(provinceCodes, this._original.provinceCodes)) {
        data.provinceCodes = provinceCodes
      }
      const user = await updateUserInfo(data)
      if (version !== authStore.getVersion()) return
      userStore.setUserInfo(user)
      if (this._unloaded) return
      wx.showToast({ title: '保存成功', icon: 'success' })
      if (getCurrentPages().length > 1) {
        wx.navigateBack()
      } else {
        navigation.goRoot('mine')
      }
    } catch (error) {
      if (this.isCurrent(version)) wx.showToast({ title: error.message || '保存失败，请重试', icon: 'none' })
    } finally {
      if (this.isCurrent(version)) this.setData({ saving: false })
    }
  }
})
