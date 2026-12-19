const navigation = require('../../utils/navigation')
Component({
  properties: { selected: { type: String, value: 'home' } },
  data: {
    items: [
      { key: 'home', label: '首页', icon: 'icon-home' },
      { key: 'functions', label: '功能', icon: 'icon-grid' },
      { key: 'mine', label: '我的', icon: 'icon-user' }
    ]
  },
  methods: {
    onSelect(event) { navigation.goRoot(event.currentTarget.dataset.key) }
  }
})
