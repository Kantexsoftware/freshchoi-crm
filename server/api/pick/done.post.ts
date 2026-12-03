export default defineEventHandler(async (e) => {
  const { lineId } = await readBody(e)
  const line = await prisma.orderLine.findUnique({ where: { id: +lineId }, include: { product: true } })
  if (!line) throw createError({ statusCode: 404 })
  if (line.state !== 'GESCAND') throw createError({ statusCode: 400, statusMessage: 'Scan eerst de barcode van het juiste artikel' })
  await prisma.orderLine.update({ where: { id: line.id }, data: { state: 'GEPAKT', picked: line.qty } })
  await prisma.product.update({ where: { id: line.productId }, data: { stock: Math.max(0, line.product.stock - line.qty) } })
  return { ok: true }
})
