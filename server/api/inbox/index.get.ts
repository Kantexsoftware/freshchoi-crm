export default defineEventHandler(async () => {
  const msgs = await prisma.message.findMany({ where: { direction: 'IN' }, orderBy: { receivedAt: 'desc' }, take: 40, include: { customer: true, order: { include: orderInclude } } })
  const out = []
  for (const m of msgs) {
    const o = m.order
    const f = o ? flags({ ...o, messages: [m] }) : { unclear: true, check: false }
    out.push({
      id: m.id, channel: m.channel, fromName: m.fromName, fromAddr: m.fromAddr, subject: m.subject, body: m.body, receivedAt: m.receivedAt, status: m.status, parseNote: m.parseNote,
      customer: m.customer ? { id: m.customer.id, name: m.customer.name, phone: m.customer.phone } : null, ...f,
      order: o ? { id: o.id, number: o.number, status: o.status, deliveryDate: o.deliveryDate, lines: o.lines.map(l => ({ id: l.id, qty: l.qty, uncertain: l.uncertain, hint: l.hint, product: { id: l.product.id, name: l.product.name, unit: l.product.unit, origin: l.product.origin, country: l.product.country } })),
        reply: replyText({ customerName: o.customer?.name ?? '', deliveryDate: o.deliveryDate, notes: '', lines: o.lines.map(l => ({ qty: l.qty, name: l.product.name, unit: l.product.unit, uncertain: l.uncertain, hint: l.hint })) }) } : null
    })
  }
  return { messages: out, parser: getParser().name }
})
