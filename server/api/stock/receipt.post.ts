export default defineEventHandler(async (e) => {
  const b = await readBody(e)
  if (!b.productId || !(+b.qty > 0)) throw createError({ statusCode: 400, statusMessage: 'Kies product en aantal > 0' })
  const p = await prisma.product.update({ where: { id: +b.productId }, data: { stock: { increment: +b.qty } } })
  await prisma.stockMove.create({ data: { productId: p.id, qty: +b.qty, note: b.note || 'Ontvangst geboekt' } })
  return { ok: true, stock: p.stock }
})
