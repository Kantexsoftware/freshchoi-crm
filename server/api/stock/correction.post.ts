export default defineEventHandler(async (e) => {
  const b = await readBody(e)
  const p = b.productId ? await prisma.product.findUnique({ where: { id: +b.productId } }) : null
  if (!p) throw createError({ statusCode: 400, statusMessage: 'Kies een product' })
  if (b.newStock === undefined || b.newStock === '' || !(Math.floor(+b.newStock) >= 0)) throw createError({ statusCode: 400, statusMessage: 'Vul de getelde voorraad in (0 of hoger)' })
  if (!String(b.reason || '').trim()) throw createError({ statusCode: 400, statusMessage: 'Geef een reden op (bijv. telling, uitval, breuk)' })
  const delta = Math.floor(+b.newStock) - p.stock
  const stock = await moveStock(p.id, delta, { type: 'CORRECTIE', note: String(b.reason).trim() })
  return { ok: true, stock, delta }
})
