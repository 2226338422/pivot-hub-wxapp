const navigation = require('../../utils/navigation')

Page({
  onShow() { navigation.ensureLogin('/pages/about/index') }
})
