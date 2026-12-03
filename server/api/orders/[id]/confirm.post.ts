export default defineEventHandler(async (e) => {
  const id = +getRouterParam(e, 'id')!
  const o = await getOrder(id)
  if (!o) throw createError({ statusCode: 404 })
  if (!o.customerId) throw createError({ statusCode: 400, statusMessage: 'Kies eerst een klant' })
  if (!o.lines.length) throw createError({ statusCode: 400, statusMessage: 'Order heeft geen regels' })
  if (o.status !== 'NOG_BEVESTIGEN') return { ok: true }
  await prisma.order.update({ where: { id }, data: { status: 'BEVESTIGD' } })
  await prisma.orderLine.updateMany({ where: { orderId: id }, data: { uncertain: false } })
  await prisma.message.updateMany({ where: { orderId: id, direction: 'IN' }, data: { status: 'VERWERKT' } })
  await logEvent(id, 'Order bevestigd door kantoor')
  await prisma.message.create({ data: { channel: o.channel === 'EMAIL' ? 'EMAIL' : 'WHATSAPP', direction: 'OUT', fromName: 'Freshchoi', customerId: o.customerId, orderId: id, body: `Bedankt! Je bestelling VO-${o.number} voor ${dagLang(o.deliveryDate)} is bevestigd.`, status: 'VERWERKT' } })
  return { ok: true }
})
