export default defineEventHandler(async (e) => {
  const q = getQuery(e), filter = String(q.filter || 'ALLE'), term = String(q.q || '').toLowerCase().trim()
  const msgs = await prisma.message.findMany({ orderBy: { receivedAt: 'desc' }, take: 2000, include: { customer: true, order: { include: { lines: true } } } })
  const map = new Map<string, any>()
  for (const m of msgs) {
    const k = chatKey(m); let c = map.get(k)
    if (!c) { c = { key: k, customerId: m.customerId, name: m.customer?.name || m.fromName || m.fromAddr, phone: m.customer?.phone || m.fromAddr, last: { body: m.body || (m.attachment ? '📷 Afbeelding' : ''), at: m.receivedAt, direction: m.direction, channel: m.channel, byAi: m.byAi, state: m.deliveryState }, unread: 0, hasOrder: false, question: false, needsHuman: !!m.customer?.needsHuman, humanReason: m.customer?.humanReason || '', aiMode: m.customer?.aiMode || '', hasDraft: !!m.customer?.aiDraft, demo: !!m.customer?.isDemo, channels: new Set<string>() }; map.set(k, c) }
    c.channels.add(m.channel); if (isUnread(m)) c.unread++
    if (m.direction === 'IN' && c.last.direction && !c._seenIn) { c._seenIn = true; c.hasOrder = !!m.order?.lines.length && m.order.status !== 'GEANNULEERD'; c.question = !c.hasOrder }
  }
  let list = [...map.values()].map(({ _seenIn, channels, ...c }) => ({ ...c, channels: [...channels] }))
  if (term) list = list.filter(c => (c.name + ' ' + c.phone + ' ' + c.last.body).toLowerCase().includes(term))
  if (filter === 'ONGELEZEN') list = list.filter(c => c.unread > 0 || c.needsHuman)
  if (filter === 'ORDERS') list = list.filter(c => c.hasOrder)
  if (filter === 'VRAGEN') list = list.filter(c => c.question || c.needsHuman)
  return { chats: list, unread: [...map.values()].reduce((n, c) => n + c.unread, 0), human: [...map.values()].filter(c => c.needsHuman).length }
})
