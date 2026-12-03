export default defineEventHandler(async (e) => {
  const { customerId, addr } = parseKey(getRouterParam(e, 'key')!)
  const where: any = customerId ? { customerId } : { customerId: null, fromAddr: addr }
  const [msgs, c] = await Promise.all([prisma.message.findMany({ where, orderBy: { receivedAt: 'asc' }, include: { order: { include: { lines: true } } } }), customerId ? prisma.customer.findUnique({ where: { id: customerId } }) : null])
  if (customerId && !c) throw createError({ statusCode: 404 })
  await prisma.message.updateMany({ where: { ...where, direction: 'IN', readAt: null }, data: { readAt: new Date() } })
  const pids = [...new Set(msgs.filter(m => m.proposal).map(m => JSON.parse(m.proposal).orderId))], orderMap = new Map((await prisma.order.findMany({ where: { id: { in: pids } }, include: { lines: true } })).map(o => [o.id, o]))
  const s = await getSettings()
  return { customer: c ? { id: c.id, name: c.name, phone: c.phone, email: c.email, channel: c.channel, demo: c.isDemo, aiMode: c.aiMode, needsHuman: c.needsHuman, humanReason: c.humanReason, draft: c.aiDraft } : { id: null, name: addr, phone: addr, demo: false, aiMode: '', needsHuman: false, humanReason: '', draft: '' }, globalMode: s['ai.autoReply'],
    messages: msgs.map(m => ({ id: m.id, direction: m.direction, channel: m.channel, body: m.body, subject: m.subject, attachment: m.attachment ? `/api/files/${m.attachment}` : '', at: m.receivedAt, state: m.deliveryState, sendStatus: m.sendStatus, note: m.sendNote, byAi: m.byAi, proposal: m.proposal ? (() => { const pr = JSON.parse(m.proposal); const lo = orderMap.get(pr.orderId); return { ...pr, editable: pr.state === 'OPEN' && !!lo && ['NOG_BEVESTIGEN', 'BEVESTIGD'].includes(lo.status) && !lo.lines.some((l: any) => l.picked > 0), orderStatus: lo?.status } })() : null, order: m.order ? { id: m.order.id, number: m.order.number, status: m.order.status, deliveryDate: m.order.deliveryDate, lines: m.order.lines.length } : null })) }
})
