export default defineEventHandler(async (e) => {
  const b = await readBody(e)
  const lines = (b.lines || []).filter((l: any) => l.productId && +l.qty > 0)
  if (!b.customerId || !b.deliveryDate || !lines.length) throw createError({ statusCode: 400, statusMessage: 'Kies klant, leverdag en minimaal één regel met aantal' })
  const o = await prisma.order.create({ data: { number: await nextNumber(), customerId: +b.customerId, deliveryDate: b.deliveryDate, channel: b.channel || 'HANDMATIG', status: b.confirm === false ? 'NOG_BEVESTIGEN' : 'BEVESTIGD', lines: { create: lines.map((l: any) => ({ productId: +l.productId, qty: +l.qty })) } } })
  await logEvent(o.id, 'Order handmatig aangemaakt door kantoor')
  return { id: o.id, number: o.number }
})
