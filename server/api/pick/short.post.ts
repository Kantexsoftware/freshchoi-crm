export default defineEventHandler(async (e) => {
  const { lineId, qty } = await readBody(e)
  const line = await prisma.orderLine.findUnique({ where: { id: +lineId }, include: { product: true, order: true } })
  if (!line) throw createError({ statusCode: 404 })
  if (line.order.paused) throw createError({ statusCode: 400, statusMessage: 'Picken is gepauzeerd – hervat eerst' })
  const found = Math.max(0, Math.min(line.qty - 1, Math.floor(+qty || 0)))
  const me = requireUser(e)
  if (line.order.status === 'BEVESTIGD') { await prisma.order.update({ where: { id: line.orderId }, data: { status: 'WORDT_GEPICKT', pickerId: line.order.pickerId ?? me.id, pickerName: line.order.pickerName || me.name } }); await logEvent(line.orderId, `Picken gestart door ${me.name}`) }
  await prisma.orderLine.update({ where: { id: line.id }, data: { state: 'TEKORT', picked: found, pickedAt: new Date() } })
  if (found) await moveStock(line.productId, -found, { type: 'PICK', note: `Gepickt (tekort) voor VO-${line.order.number}`, orderId: line.orderId })
  await logEvent(line.orderId, `Tekort gemeld: ${line.product.name} ${found} van ${line.qty}`, 'FOUT')
  return { ok: true, found }
})
