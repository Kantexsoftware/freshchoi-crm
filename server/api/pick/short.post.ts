export default defineEventHandler(async (e) => {
  const { lineId, qty } = await readBody(e)
  const line = await prisma.orderLine.findUnique({ where: { id: +lineId }, include: { product: true } })
  if (!line) throw createError({ statusCode: 404 })
  const found = Math.max(0, Math.min(line.qty - 1, Math.floor(+qty || 0)))
  await prisma.orderLine.update({ where: { id: line.id }, data: { state: 'TEKORT', picked: found } })
  await prisma.product.update({ where: { id: line.productId }, data: { stock: Math.max(0, line.product.stock - found) } })
  await logEvent(line.orderId, `Tekort gemeld: ${line.product.name} ${found} van ${line.qty}`, 'FOUT')
  return { ok: true, found }
})
