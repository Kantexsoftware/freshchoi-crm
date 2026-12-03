export default defineEventHandler(async (e) => {
  const { customerId } = await portalCtx(e), pm = await priceMap(customerId), r = await dayRules()
  const ps = await prisma.product.findMany({ where: { archived: false }, include: { images: { orderBy: { id: 'asc' }, take: 1 } }, orderBy: { name: 'asc' } })
  return { firstDay: r.first, cutoff: r.cutoff, days: r.days, products: ps.map(p => ({ id: p.id, name: p.name, unit: p.unit, origin: p.origin, country: p.country, price: pm.get(p.id) ?? p.price, own: pm.has(p.id), image: p.images[0] ? `/api/files/${p.images[0].file ?? ''}` : '', available: p.stock > 0 })) }
})
