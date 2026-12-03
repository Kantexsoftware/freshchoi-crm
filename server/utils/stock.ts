import { prisma } from './db'
function who() { try { return (useEvent().context.user as { name?: string } | undefined)?.name ?? '' } catch { return '' } }
export async function moveStock(productId: number, delta: number, o: { type: 'ONTVANGST' | 'CORRECTIE' | 'PICK' | 'RETOUR'; note?: string; supplier?: string; country?: string; batch?: string; bestBefore?: string; orderId?: number }) {
  const p = await prisma.product.findUnique({ where: { id: productId } })
  if (!p) throw createError({ statusCode: 404, statusMessage: 'Product niet gevonden' })
  const after = Math.max(0, p.stock + delta)
  await prisma.product.update({ where: { id: productId }, data: { stock: after } })
  await prisma.stockMove.create({ data: { productId, qty: after - p.stock, note: o.note ?? '', type: o.type, supplier: o.supplier ?? '', country: o.country ?? '', batch: o.batch ?? '', bestBefore: o.bestBefore ?? '', orderId: o.orderId, user: who(), stockAfter: after } })
  return after
}
