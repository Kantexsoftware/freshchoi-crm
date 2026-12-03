export default defineEventHandler(async (e) => {
  const { orderId } = await readBody(e)
  const o = await prisma.order.findUnique({ where: { id: +orderId }, include: { lines: { include: { product: true } } } })
  if (!o) throw createError({ statusCode: 404 })
  if (o.status !== 'WORDT_GEPICKT') throw createError({ statusCode: 400, statusMessage: 'Alleen tijdens het picken ongedaan te maken' })
  const last = o.lines.filter(l => l.state !== 'OPEN' && l.pickedAt).sort((a, b) => +b.pickedAt! - +a.pickedAt!)[0]
  if (!last) throw createError({ statusCode: 400, statusMessage: 'Niets om ongedaan te maken' })
  if (last.picked > 0) await moveStock(last.productId, last.picked, { type: 'RETOUR', note: `Pick ongedaan gemaakt VO-${o.number}`, orderId: o.id })
  await prisma.orderLine.update({ where: { id: last.id }, data: { state: 'OPEN', picked: 0, pickedAt: null } })
  const left = o.lines.filter(l => l.id !== last.id && l.state !== 'OPEN').length
  if (!left) await prisma.order.update({ where: { id: o.id }, data: { status: 'BEVESTIGD' } })
  await logEvent(o.id, `Laatste scan ongedaan gemaakt: ${last.product.name}`)
  return { ok: true, product: last.product.name }
})
