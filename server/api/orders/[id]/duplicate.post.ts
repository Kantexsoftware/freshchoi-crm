export default defineEventHandler(async (e) => {
  const id = +getRouterParam(e, 'id')!
  const b = await readBody(e).catch(() => ({}))
  const o = await prisma.order.findUnique({ where: { id }, include: { lines: true, customer: true } })
  if (!o) throw createError({ statusCode: 404 })
  const date = String(b?.deliveryDate || '')
  if (!/^\d{4}-\d{2}-\d{2}$/.test(date)) throw createError({ statusCode: 400, statusMessage: 'Kies de leverdag voor de kopie' })
  const n = await prisma.order.create({ data: { number: await nextNumber(), customerId: o.customerId, deliveryDate: date, channel: 'HANDMATIG', status: 'NOG_BEVESTIGEN', note: o.note, lines: { create: o.lines.map(l => ({ productId: l.productId, qty: l.qty, uncertain: true, hint: `Gekopieerd van VO-${o.number} – controleer aantal` })) } } })
  await logEvent(n.id, `Gedupliceerd van VO-${o.number} (zelfde als vorige order)`)
  await logEvent(id, `Gedupliceerd naar VO-${n.number} voor ${dagLang(date)}`)
  return { id: n.id, number: n.number }
})
