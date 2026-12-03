export default defineEventHandler(async (e) => {
  const q = getQuery(e), pid = +(q.productId as string) || undefined, type = q.type as string | undefined
  const sh = await shortages(todayStr())
  const prods = await prisma.product.findMany({ where: { archived: false }, orderBy: { name: 'asc' } })
  const moves = await prisma.stockMove.findMany({ where: { ...(pid ? { productId: pid } : {}), ...(type ? { type } : {}) }, orderBy: { at: 'desc' }, take: 60 })
  const all = await prisma.product.findMany({ select: { id: true, name: true } })
  const names = new Map(all.map(p => [p.id, p.name]))
  return { products: prods.map(p => ({ ...p, demand: sh.find(s => s.productId === p.id)?.demand ?? 0, shortage: sh.find(s => s.productId === p.id)?.short ?? 0, low: p.stock < p.minStock })), moves: moves.map(m => ({ ...m, name: names.get(m.productId) })) }
})
