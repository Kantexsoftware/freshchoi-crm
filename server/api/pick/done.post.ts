export default defineEventHandler(async (e) => {
  const { lineId } = await readBody(e)
  const line = await prisma.orderLine.findUnique({ where: { id: +lineId }, include: { product: true, order: true } })
  if (!line) throw createError({ statusCode: 404 })
  if (line.order.paused) throw createError({ statusCode: 400, statusMessage: 'Picken is gepauzeerd – hervat eerst' })
  if (line.state !== 'GESCAND') throw createError({ statusCode: 400, statusMessage: 'Scan eerst de barcode van het juiste artikel' })
  await prisma.orderLine.update({ where: { id: line.id }, data: { state: 'GEPAKT', picked: line.qty, pickedAt: new Date() } })
  await moveStock(line.productId, -line.qty, { type: 'PICK', note: `Gepickt voor VO-${line.order.number}`, orderId: line.orderId })
  await logEvent(line.orderId, `Gepakt: ${line.qty}× ${line.product.name}`, 'PICK')
  return { ok: true }
})
