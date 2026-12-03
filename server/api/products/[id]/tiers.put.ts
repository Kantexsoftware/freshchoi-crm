export default defineEventHandler(async (e) => {
  const id = +getRouterParam(e, 'id')!; const b = await readBody(e)
  const rows = (Array.isArray(b.tiers) ? b.tiers : []).filter((t: any) => +t.minQty > 0 && +t.price >= 0)
  await prisma.priceTier.deleteMany({ where: { productId: id } })
  for (const t of rows) await prisma.priceTier.create({ data: { productId: id, minQty: Math.floor(+t.minQty), price: +t.price } })
  return { ok: true }
})
