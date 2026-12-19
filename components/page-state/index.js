Component({
  options: { styleIsolation: 'apply-shared' },
  properties: {
    state: { type: String, value: 'ready' },
    message: { type: String, value: '' }
  },
  methods: { retry() { this.triggerEvent('retry') } }
})
