const store = require('./store/index')
const navigation = require('./utils/navigation')

App({
  onLaunch() {
    store.restoreSession()
    store.authStore.onChange(session => {
      if (!session) navigation.openLogin('/pages/home/index')
    })
  }
})
