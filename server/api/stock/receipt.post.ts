export default defineEventHandler(async (e) => {
  const b = await readBody(e)
  if (!b.productId || !(Math.floor(+b.qty) > 0)) throw createError({ statusCode: 400, statusMessage: 'Kies product en aantal > 0' })
  const p = await prisma.product.findUnique({ where: { id: +b.productId } })
  if (!p) throw createError({ statusCode: 404, statusMessage: 'Product niet gevonden' })
  const stock = await moveStock(p.id, Math.floor(+b.qty), { type: 'ONTVANGST', note: String(b.note || 'Ontvangst geboekt'), supplier: String(b.supplier || ''), country: String(b.country || (p.origin === 'IMPORT' ? p.country : '')), batch: String(b.batch || ''), bestBefore: /^\d{4}-\d{2}-\d{2}$/.test(String(b.bestBefore || '')) ? String(b.bestBefore) : '' })
  return { ok: true, stock }
})
