// SSE: stuurt bij elke wijziging (of elke 15 s als hartslag) de volledige TV-data; clientfallback = polling op /api/tv/data
export default defineEventHandler(async (e) => {
  await tvAuth(e)
  const es = createEventStream(e); let last = '', stop = false; es.onClosed(() => { stop = true })
  const tick = async () => { if (stop) return; try { await tvAuth(e); const d = await tvData(), key = JSON.stringify({ ...d, at: 0 }); if (key !== last) { last = key; await es.push({ event: 'data', data: JSON.stringify(d) }) } else await es.push({ event: 'ping', data: '1' }) } catch { await es.push({ event: 'revoked', data: '1' }).catch(() => {}); stop = true; await es.close().catch(() => {}) } }
  void tick(); const iv = setInterval(() => { if (stop) clearInterval(iv); else void tick() }, 4000)
  return es.send()
})
