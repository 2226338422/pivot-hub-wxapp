const api = require('../../api/todo')

const pad = n => String(n).padStart(2, '0')
const formatDate = d => [d.getFullYear(), pad(d.getMonth() + 1), pad(d.getDate())].join('-')

Component({
  data: { month: '', days: [], error: '', weekdays: ['日','一','二','三','四','五','六'] },
  lifetimes: {
    attached() { this.load(new Date()) },
    detached() { this._request = null }
  },
  methods: {
    move(e) {
      const [y, m] = this.data.month.split('-').map(Number)
      this.load(new Date(y, m - 1 + Number(e.currentTarget.dataset.step), 1))
    },
    async load(d) {
      const month = formatDate(d).slice(0, 7)
      const token = this._request = {}
      this.setData({ month, days: [], error: '' })
      try {
        const rows = await api.calendar(month)
        if (token !== this._request) return
        const counts = {}
        rows.forEach(r => { counts[r.day] = r.total })
        const start = new Date(d.getFullYear(), d.getMonth(), 1)
        const n = new Date(d.getFullYear(), d.getMonth() + 1, 0).getDate()
        const today = formatDate(new Date())
        const days = Array.from({ length: start.getDay() + n }, (_, i) => {
          const num = i - start.getDay() + 1
          const day = month + '-' + String(num).padStart(2, '0')
          return { id: i, day, num: num > 0 ? num : '', count: counts[day] || 0, today: day === today }
        })
        this.setData({ days })
      } catch (e) { if (token === this._request) this.setData({ error: e.message || '加载失败' }) }
    },
    pick(e) {
      const cell = this.data.days[e.currentTarget.dataset.i]
      if (cell.num) this.triggerEvent('pick', cell.day)
    }
  }
})
