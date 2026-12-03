export default defineEventHandler(async (e) => {
  const id = +getRouterParam(e, 'id')!
  const o = await prisma.order.findUnique({ where: { id }, include: { lines: true } })
  if (!o) throw createError({ statusCode: 404 })
  if (['GECONTROLEERD', 'BON_AANGEMAAKT', 'GEANNULEERD'].includes(o.status)) throw createError({ statusCode: 400, statusMessage: 'Deze order kan niet meer geannuleerd worden' })
  for (const l of o.lines) if (l.picked > 0) await moveStock(l.productId, l.picked, { type: 'RETOUR', note: `Order VO-${o.number} geannuleerd`, orderId: id })
  await prisma.orderLine.updateMany({ where: { orderId: id }, data: { state: 'OPEN', picked: 0, pickedAt: null } })
  await prisma.order.update({ where: { id }, data: { status: 'GEANNULEERD', paused: false } })
  await prisma.message.updateMany({ where: { orderId: id, direction: 'IN', status: { in: ['NIEUW', 'NAGEVRAAGD'] } }, data: { status: 'GEARCHIVEERD' } })
  await logEvent(id, 'Order geannuleerd')
  return { ok: true }
})
