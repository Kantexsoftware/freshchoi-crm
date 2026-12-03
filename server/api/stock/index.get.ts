export default defineEventHandler(async () => {
  const sh = await shortages(todayStr())
  const prods = await prisma.product.findMany({ orderBy: { name: 'asc' } })
  const moves = await prisma.stockMove.findMany({ orderBy: { at: 'desc' }, take: 10 })
  const names = new Map(prods.map(p => [p.id, p.name]))
  return { products: prods.map(p => ({ ...p, demand: sh.find(s => s.productId === p.id)?.demand ?? 0, shortage: sh.find(s => s.productId === p.id)?.short ?? 0, low: p.stock < p.minStock })), moves: moves.map(m => ({ ...m, name: names.get(m.productId) })) }
})
