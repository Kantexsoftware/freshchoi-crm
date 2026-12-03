export default defineEventHandler(async (e) => {
  const id = +getRouterParam(e, 'id')!
  const o = await getOrder(id)
  if (!o) throw createError({ statusCode: 404 })
  const body = replyText({ customerName: o.customer?.name ?? '', deliveryDate: o.deliveryDate, notes: '', lines: o.lines.map(l => ({ qty: l.qty, name: l.product.name, unit: l.product.unit, uncertain: l.uncertain, hint: l.hint })) })
  await prisma.message.create({ data: { channel: o.channel === 'EMAIL' ? 'EMAIL' : 'WHATSAPP', direction: 'OUT', fromName: 'Freshchoi', customerId: o.customerId, orderId: id, body, status: 'VERWERKT', reply: 'nagevraagd' } })
  await logEvent(id, 'Nagevraagd bij klant (bericht klaargezet – gesimuleerd verzonden)')
  return { ok: true, body }
})
