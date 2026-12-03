export default defineEventHandler(async (e) => {
  const id = +getRouterParam(e, 'id')!
  const b = await readBody(e)
  const o = await prisma.order.findUnique({ where: { id }, include: { lines: { include: { product: true } } } })
  if (!o) throw createError({ statusCode: 404 })
  if (o.status !== 'NOG_BEVESTIGEN' && o.status !== 'BEVESTIGD') throw createError({ statusCode: 400, statusMessage: 'Order is al in pick – regels niet meer aanpasbaar' })
  if (b.op === 'delete') { await prisma.orderLine.delete({ where: { id: +b.lineId } }); await logEvent(id, 'Regel verwijderd') }
  else if (b.op === 'update') {
    if (!(+b.qty > 0)) throw createError({ statusCode: 400, statusMessage: 'Aantal moet groter dan 0 zijn' })
    await prisma.orderLine.update({ where: { id: +b.lineId }, data: { qty: +b.qty, uncertain: false, hint: '' } }); await logEvent(id, 'Aantal aangepast')
  } else if (b.op === 'add') {
    if (!b.productId || !(+b.qty > 0)) throw createError({ statusCode: 400, statusMessage: 'Kies product en aantal' })
    const ex = o.lines.find(l => l.productId === +b.productId)
    if (ex) await prisma.orderLine.update({ where: { id: ex.id }, data: { qty: ex.qty + +b.qty } })
    else await prisma.orderLine.create({ data: { orderId: id, productId: +b.productId, qty: +b.qty } })
    await logEvent(id, 'Regel toegevoegd')
  } else if (b.op === 'customer') { await prisma.order.update({ where: { id }, data: { customerId: +b.customerId } }); await prisma.message.updateMany({ where: { orderId: id }, data: { customerId: +b.customerId } }); await logEvent(id, 'Klant gekoppeld') }
  else if (b.op === 'note') { await prisma.order.update({ where: { id }, data: { note: String(b.note || '').slice(0, 500) } }); await logEvent(id, 'Opmerking aangepast') }
  else if (b.op === 'date') {
    if (!/^\d{4}-\d{2}-\d{2}$/.test(String(b.deliveryDate))) throw createError({ statusCode: 400, statusMessage: 'Kies een geldige leverdag' })
    await prisma.order.update({ where: { id }, data: { deliveryDate: b.deliveryDate } }); await logEvent(id, `Leverdag gewijzigd naar ${dagLang(b.deliveryDate)}`) }
  return { ok: true }
})
