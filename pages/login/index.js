const { authStore: auth, userStore, menuStore } = require('../../store/index')
const api = require('../../api/auth')
const userApi = require('../../api/user')
const storage = require('../../utils/storage')
const { LOGIN_CODE_COOLDOWN } = require('../../constants/storageKeys')
const navigation = require('../../utils/navigation')
Page({
  data: { state: 'loading', email: '', code: '', countdown: 0, sending: false, submitting: false, error: '' },
  onLoad(options) { this.redirect = navigation.safeRedirect(options.redirect || '') },
  onShow() {
    this._unloaded = false
    if (auth.getSession()) { this.verifySession(); return }
    this.showForm()
  },
  showForm(error = '') {
    clearInterval(this.timer)
    this.setData({ state: 'ready', error })
    this.updateCountdown()
    this.timer = setInterval(() => this.updateCountdown(), 1000)
  },
  async verifySession() {
    if (this._checking) return
    this._checking = true
    clearInterval(this.timer)
    this.setData({ state: 'loading', error: '', code: '' })
    const version = auth.getVersion()
    try {
      const user = await userApi.getUserInfo()
      if (this._unloaded || version !== auth.getVersion() || !auth.getSession()) return
      userStore.setUserInfo(user)
      menuStore.loadMenus().catch(() => {})
      wx.reLaunch({
        url: this.redirect || '/pages/home/index',
        fail: () => {
          if (!this._unloaded && version === auth.getVersion()) {
            this.redirect = '/pages/home/index'
            this.setData({ state: 'error', error: '页面打开失败，请重试' })
          }
        }
      })
    } catch (error) {
      if (this._unloaded) return
      if (!auth.getSession()) this.showForm('登录已失效，请重新登录')
      else if (version === auth.getVersion()) this.setData({ state: 'error', error: error.message })
    } finally {
      this._checking = false
    }
  },
  onHide() { clearInterval(this.timer) },
  onUnload() { this._unloaded = true; clearInterval(this.timer) },
  updateCountdown() {
    const saved = storage.get(LOGIN_CODE_COOLDOWN)
    const email = this.data.email.trim().toLowerCase()
    this.setData({ countdown: saved && saved.email === email ? Math.max(0, Math.ceil((saved.until - Date.now()) / 1000)) : 0 })
  },
  onEmail(event) { this.setData({ email: event.detail.value, error: '' }); this.updateCountdown() },
  onCode(event) { this.setData({ code: event.detail.value.replace(/\D/g, '').slice(0, 6), error: '' }) },
  validEmail() {
    const email = this.data.email.trim().toLowerCase()
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) { this.setData({ error: '请输入正确的邮箱地址' }); return '' }
    return email
  },
  sendCode() {
    if (this.data.sending || this.data.countdown || this.data.submitting) return
    const email = this.validEmail()
    if (!email) return
    this.setData({ sending: true, error: '' })
    api.sendLoginCode(email).then(() => {
      storage.set(LOGIN_CODE_COOLDOWN, { email, until: Date.now() + 60000 })
      if (!this._unloaded) {
        this.updateCountdown()
        wx.showToast({ title: '验证码已发送', icon: 'success' })
      }
    }).catch(error => {
      if (!this._unloaded && !error.cancelled) this.setData({ error: error.message || '发送失败，请重试' })
    }).finally(() => { if (!this._unloaded) this.setData({ sending: false }) })
  },
  submit() {
    if (this.data.submitting || this.data.sending) return
    const email = this.validEmail()
    if (!email) return
    const code = this.data.code.trim()
    if (!/^\d{6}$/.test(code)) { this.setData({ error: '请输入6位数字验证码' }); return }
    const version = auth.getVersion()
    this.setData({ submitting: true, error: '' })
    api.loginByEmail(email, code).then(tokens => {
      if (this._unloaded || version !== auth.getVersion()) return
      auth.setSession(tokens)
      return this.verifySession()
    }).catch(error => {
      if (!this._unloaded && !error.cancelled) this.setData({ error: error.message || '登录失败，请重试' })
    }).finally(() => { if (!this._unloaded) this.setData({ submitting: false }) })
  }
})
