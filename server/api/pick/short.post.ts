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
  const o2 = await prisma.order.findUnique({ where: { id: line.orderId } })
  if (o2?.customerId) { await notifyCustomer(o2.id, o2.customerId, `Hoi, helaas hebben we van ${line.product.name} ${found} van de ${line.qty} ${line.product.unit} kunnen leveren voor VO-${o2.number}. Excuses! We nemen contact op over een oplossing.`, `Tekort VO-${o2.number}`); await logEvent(o2.id, `Klant automatisch geïnformeerd over tekort ${line.product.name}`) }
  return { ok: true, found }
})
