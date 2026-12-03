export default defineEventHandler(async (e) => {
  const id = +getRouterParam(e, 'id')!
  const b = await readBody(e)
  const o = await prisma.order.findUnique({ where: { id }, include: { lines: { include: { product: true } } } })
  if (!o) throw createError({ statusCode: 404 })
  if (o.status !== 'NOG_BEVESTIGEN' && o.status !== 'BEVESTIGD') throw createError({ statusCode: 409, statusMessage: 'Order is al in pick – regels niet meer aanpasbaar' })
  const line = b.lineId ? o.lines.find(l => l.id === +b.lineId) : undefined
  if (['delete', 'update', 'product'].includes(b.op) && !line) throw createError({ statusCode: 404, statusMessage: 'Regel niet gevonden' })
  if (b.op === 'delete') { await prisma.orderLine.delete({ where: { id: line!.id } }); await logEvent(id, `Regel verwijderd: ${line!.qty}× ${line!.product.name}`) }
  else if (b.op === 'product') {
    const np = await prisma.product.findUnique({ where: { id: +b.productId } }); if (!np) throw createError({ statusCode: 400, statusMessage: 'Kies een product' })
    if (o.lines.some(l => l.productId === np.id && l.id !== line!.id)) throw createError({ statusCode: 400, statusMessage: 'Dit product staat al op de order' })
    await prisma.orderLine.update({ where: { id: line!.id }, data: { productId: np.id, uncertain: false, hint: '' } }); await logEvent(id, `Product gewijzigd: ${line!.product.name} → ${np.name}`) }
  else if (b.op === 'update') {
    if (!(+b.qty > 0)) throw createError({ statusCode: 400, statusMessage: 'Aantal moet groter dan 0 zijn' })
    await prisma.orderLine.update({ where: { id: line!.id }, data: { qty: Math.floor(+b.qty), uncertain: false, hint: '' } }); await logEvent(id, `Aantal aangepast: ${line!.product.name} ${line!.qty} → ${Math.floor(+b.qty)}`)
  } else if (b.op === 'add') {
    if (!b.productId || !(+b.qty > 0)) throw createError({ statusCode: 400, statusMessage: 'Kies product en aantal' })
    const ex = o.lines.find(l => l.productId === +b.productId)
    const ap = await prisma.product.findUnique({ where: { id: +b.productId } }); if (!ap) throw createError({ statusCode: 400, statusMessage: 'Product niet gevonden' })
    if (ex) await prisma.orderLine.update({ where: { id: ex.id }, data: { qty: ex.qty + Math.floor(+b.qty) } })
    else await prisma.orderLine.create({ data: { orderId: id, productId: ap.id, qty: Math.floor(+b.qty) } })
    await logEvent(id, `Regel toegevoegd: ${Math.floor(+b.qty)}× ${ap.name}`)
  } else if (b.op === 'customer') { await prisma.order.update({ where: { id }, data: { customerId: +b.customerId } }); await prisma.message.updateMany({ where: { orderId: id }, data: { customerId: +b.customerId } }); await logEvent(id, 'Klant gekoppeld') }
  else if (b.op === 'note') { await prisma.order.update({ where: { id }, data: { note: String(b.note || '').slice(0, 500) } }); await logEvent(id, 'Opmerking aangepast') }
  else if (b.op === 'date') {
    if (!/^\d{4}-\d{2}-\d{2}$/.test(String(b.deliveryDate))) throw createError({ statusCode: 400, statusMessage: 'Kies een geldige leverdag' })
    await prisma.order.update({ where: { id }, data: { deliveryDate: b.deliveryDate } }); await logEvent(id, `Leverdag gewijzigd naar ${dagLang(b.deliveryDate)}`) }
  return { ok: true }
})
