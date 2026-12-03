// SSE: stuurt {latest} zodra er een nieuw inkomend bericht is; client haalt dan /feed op. Heartbeat elke 20s.
export default defineEventHandler(async (e) => {
  await requireUser(e)
  const es = createEventStream(e); let last = await latestInId(); void es.push({ event: 'hello', data: String(last) })
  const t = setInterval(async () => { try { const l = await latestInId(); if (l !== last) { last = l; await es.push({ event: 'new', data: String(l) }) } } catch {} }, 2000)
  const hb = setInterval(() => es.push({ event: 'ping', data: '1' }).catch(() => {}), 20000)
  es.onClosed(() => { clearInterval(t); clearInterval(hb) })
  return es.send()
})
