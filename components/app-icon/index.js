const names = [
  'icon-home', 'icon-grid', 'icon-user', 'icon-chat', 'icon-code', 'icon-globe',
  'icon-settings', 'icon-role', 'icon-calendar', 'icon-pin', 'icon-star', 'icon-wind',
  'icon-bell', 'icon-subscription', 'icon-template', 'icon-inbox', 'icon-document',
  'icon-edit', 'icon-house', 'icon-check', 'icon-wallet', 'icon-sun', 'icon-mail', 'icon-info'
]
Component({
  properties: {
    name: { type: String, value: 'icon-grid' },
    color: { type: String, value: 'muted' },
    size: { type: Number, value: 40 }
  },
  data: { iconClass: 'icon-grid', iconColor: '#9499a3' },
  observers: {
    'name,color': function (name, color) {
      this.setData({
        iconClass: names.indexOf(name) >= 0 ? name : 'icon-grid',
        iconColor: color === 'primary' ? '#6b7cf1' : color === 'muted' ? '#9499a3' : color
      })
    }
  }
})
