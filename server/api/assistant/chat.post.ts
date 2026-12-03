// SSE-stream: events hello{convId}, delta{t}, tool{name,ok}, action{id,summary}, error{message}, done{msgId}
export default defineEventHandler(async (e) => {
  const u = await requireUser(e), b = await readBody(e), text = String(b?.text || '').trim().slice(0, 4000)
  if (!['BEHEER', 'KANTOOR', 'MAGAZIJN'].includes(u.role)) throw createError({ statusCode: 403 })
  if (!text && !b?.regenerate) throw createError({ statusCode: 400, statusMessage: 'Typ een vraag' })
  const rk = `assistant:${u.id}`; if (await hits(rk, 3600) >= 60) throw createError({ statusCode: 429, statusMessage: 'Te veel vragen, probeer het later opnieuw' }); await addHit(rk)
  let conv = b?.convId ? await prisma.assistantConv.findFirst({ where: { id: +b.convId, userId: u.id } }) : null
  if (b?.convId && !conv) throw createError({ statusCode: 404, statusMessage: 'Gesprek niet gevonden' })
  if (!conv) conv = await prisma.assistantConv.create({ data: { userId: u.id, title: text.slice(0, 60) || 'Nieuw gesprek' } })
  if (b?.regenerate) { const last = await prisma.assistantMsg.findFirst({ where: { convId: conv.id }, orderBy: { id: 'desc' } }); if (last?.role === 'assistant') await prisma.assistantMsg.delete({ where: { id: last.id } }) }
  else await prisma.assistantMsg.create({ data: { convId: conv.id, role: 'user', content: text } })
  const es = createEventStream(e), ac = new AbortController(); es.onClosed(() => ac.abort())
  const convId = conv.id; void es.push({ event: 'hello', data: JSON.stringify({ convId }) })
  void (async () => {
    try { const r = await runAssistant({ userId: u.id, role: u.role, userName: u.name, convId, signal: ac.signal, emit: (ev, data) => es.push({ event: ev, data: JSON.stringify(data) }) }); await es.push({ event: 'done', data: JSON.stringify({ msgId: r.msgId, convId }) }) }
    catch (err: any) { if (!ac.signal.aborted) await es.push({ event: 'error', data: JSON.stringify({ message: err?.statusMessage || err?.message || 'AI-fout' }) }).catch(() => {}) }
    finally { await es.close().catch(() => {}) }
  })()
  return es.send()
})
