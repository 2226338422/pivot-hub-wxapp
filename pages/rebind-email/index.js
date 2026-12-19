const { sendRebindCode } = require('../../api/auth')
const { rebindEmail } = require('../../api/user')
const { authStore, userStore } = require('../../store/index')
const navigation = require('../../utils/navigation')

function normalizeEmail(value) {
  return value.trim().toLowerCase()
}

Page({
  data: {
    currentEmail: '',
    email: '',
    code: '',
    countdown: 0,
    sending: false,
    saving: false,
    error: ''
  },

  onLoad() {
    this.cooldowns = new Map()
  },

  onShow() {
    if (!navigation.ensureLogin('/pages/rebind-email/index')) return
    this.visible = true
    this.setData({ currentEmail: userStore.getUserInfo().email })
    this.updateCountdown()
  },

  onHide() {
    this.visible = false
    clearTimeout(this.timer)
  },

  onUnload() {
    this.visible = false
    this.unloaded = true
    clearTimeout(this.timer)
  },

  updateCountdown() {
    clearTimeout(this.timer)
    if (!this.visible) return
    const email = normalizeEmail(this.data.email)
    const until = this.cooldowns.get(email) || 0
    const countdown = Math.max(0, Math.ceil((until - Date.now()) / 1000))
    this.setData({ countdown })
    if (countdown) {
      this.timer = setTimeout(() => this.updateCountdown(), 1000)
    } else {
      this.cooldowns.delete(email)
    }
  },

  onEmail(event) {
    const email = event.detail.value
    const changed = normalizeEmail(email) !== normalizeEmail(this.data.email)
    this.setData({ email, code: changed ? '' : this.data.code, error: '' })
    this.updateCountdown()
  },

  onCode(event) {
    const code = event.detail.value.replace(/\D/g, '').slice(0, 6)
    this.setData({ code, error: '' })
  },

  validEmail() {
    const email = normalizeEmail(this.data.email)
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
      this.setData({ error: '请输入正确的新邮箱' })
      return ''
    }
    if (email === normalizeEmail(this.data.currentEmail)) {
      this.setData({ error: '新邮箱不能与当前邮箱相同' })
      return ''
    }
    return email
  },

  async sendCode() {
    if (this.data.sending || this.data.saving || this.data.countdown) return
    const email = this.validEmail()
    if (!email) return
    const version = authStore.getVersion()
    this.setData({ sending: true, error: '' })
    try {
      await sendRebindCode(email)
      if (this.unloaded || version !== authStore.getVersion()) return
      this.cooldowns.set(email, Date.now() + 60000)
      this.setData({ code: '' })
      this.updateCountdown()
      if (this.visible) wx.showToast({ title: '验证码已发送', icon: 'success' })
    } catch (error) {
      if (!this.unloaded && version === authStore.getVersion()) {
        this.setData({ error: error.message || '验证码发送失败，请重试' })
      }
    } finally {
      if (!this.unloaded) this.setData({ sending: false })
    }
  },

  async save() {
    if (this.data.saving || this.data.sending) return
    const email = this.validEmail()
    if (!email) return
    const code = this.data.code
    if (!/^\d{6}$/.test(code)) {
      this.setData({ error: '请输入6位数字验证码' })
      return
    }

    const version = authStore.getVersion()
    this.setData({ saving: true, error: '' })
    try {
      await rebindEmail(email, code)
      if (version !== authStore.getVersion()) return
      const user = userStore.getUserInfo()
      if (user) userStore.setUserInfo({ ...user, email })
      if (this.unloaded) return

      clearTimeout(this.timer)
      this.setData({ currentEmail: email, email: '', code: '', countdown: 0 })
      if (!this.visible) return
      wx.showToast({ title: '邮箱换绑成功', icon: 'success' })
      if (getCurrentPages().length > 1) {
        wx.navigateBack()
      } else {
        navigation.goRoot('mine')
      }
    } catch (error) {
      if (!this.unloaded && version === authStore.getVersion()) {
        this.setData({ error: error.message || '邮箱换绑失败，请重试' })
      }
    } finally {
      if (!this.unloaded) this.setData({ saving: false })
    }
  }
})
