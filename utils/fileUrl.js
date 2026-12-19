const { getFileUrls } = require('../api/file')

const cache = new Map()
const pending = new Map()
let generation = 0

function expiresFromUrl(url) {
  const match = url.match(/[?&]Expires=(\d+)(?:&|$)/)
  if (match) return Number(match[1]) * 1000 - 60000
  return /[?&](?:Signature|x-oss-signature)=/i.test(url) ? 0 : Infinity
}

function loadBatch(ids) {
  const current = generation
  const task = getFileUrls(ids).then(urls => {
    if (current !== generation || !urls) return
    for (const id of ids) {
      const url = urls[id]
      if (typeof url === 'string' && url) {
        cache.set(id, { url, expiresAt: expiresFromUrl(url) })
      }
    }
  }).catch(error => {
    if (!error.cancelled) console.warn('文件地址获取失败')
  }).finally(() => {
    for (const id of ids) {
      if (pending.get(id) === task) pending.delete(id)
    }
  })
  for (const id of ids) pending.set(id, task)
  return task
}

async function fileUrls(uuids) {
  if (!Array.isArray(uuids)) return {}
  const ids = [...new Set(uuids.filter(id => typeof id === 'string' && id.trim()))]
  const current = generation
  const missing = []
  const tasks = new Set()
  for (const id of ids) {
    const entry = cache.get(id)
    if (entry && Date.now() < entry.expiresAt) continue
    cache.delete(id)
    if (pending.has(id)) tasks.add(pending.get(id))
    else missing.push(id)
  }
  if (missing.length) tasks.add(loadBatch(missing))
  await Promise.all([...tasks])
  if (current !== generation) return {}

  const result = {}
  for (const id of ids) {
    const entry = cache.get(id)
    result[id] = entry ? entry.url : ''
  }
  return result
}

async function fileUrl(uuid) {
  if (!uuid) return ''
  const urls = await fileUrls([uuid])
  return urls[uuid] || ''
}

function clearFileUrlCache() {
  generation += 1
  cache.clear()
  pending.clear()
}

module.exports = { fileUrl, fileUrls, clearFileUrlCache }
