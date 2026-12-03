export default defineEventHandler(async (e) => {
  const { customerId, addr } = parseKey(getRouterParam(e, 'key')!)
  const where: any = customerId ? { customerId } : { customerId: null, fromAddr: addr }
  const [msgs, c] = await Promise.all([prisma.message.findMany({ where, orderBy: { receivedAt: 'asc' }, include: { order: { include: { lines: true } } } }), customerId ? prisma.customer.findUnique({ where: { id: customerId } }) : null])
  if (customerId && !c) throw createError({ statusCode: 404 })
  await prisma.message.updateMany({ where: { ...where, direction: 'IN', readAt: null }, data: { readAt: new Date() } })
  const s = await getSettings()
  return { customer: c ? { id: c.id, name: c.name, phone: c.phone, email: c.email, channel: c.channel, demo: c.isDemo, aiMode: c.aiMode, needsHuman: c.needsHuman, humanReason: c.humanReason, draft: c.aiDraft } : { id: null, name: addr, phone: addr, demo: false, aiMode: '', needsHuman: false, humanReason: '', draft: '' }, globalMode: s['ai.autoReply'],
    messages: msgs.map(m => ({ id: m.id, direction: m.direction, channel: m.channel, body: m.body, subject: m.subject, attachment: m.attachment ? `/api/files/${m.attachment}` : '', at: m.receivedAt, state: m.deliveryState, sendStatus: m.sendStatus, note: m.sendNote, byAi: m.byAi, order: m.order ? { id: m.order.id, number: m.order.number, status: m.order.status, deliveryDate: m.order.deliveryDate, lines: m.order.lines.length } : null })) }
})
