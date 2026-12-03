export default defineEventHandler(async (e) => {
  const id = +getRouterParam(e, 'id')!
  const p = await prisma.product.findUnique({ where: { id }, include: { images: true, tiers: { orderBy: { minQty: 'asc' } }, prices: { include: { customer: true } } } })
  if (!p) throw createError({ statusCode: 404, statusMessage: 'Product niet gevonden' })
  const moves = await prisma.stockMove.findMany({ where: { productId: id }, orderBy: { at: 'desc' }, take: 40 })
  const used = await prisma.orderLine.count({ where: { productId: id } })
  return { ...p, moves, used, qrPayload: `FC:${p.sku || p.barcode}` }
})
