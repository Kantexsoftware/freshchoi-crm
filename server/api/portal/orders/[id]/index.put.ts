// {deliveryDate?, note?, lines?:[{productId, qty}]} — alleen binnen venster en vóór picken
export default defineEventHandler(async (e) => {
  const { customerId } = await portalCtx(e), id = +getRouterParam(e, 'id')!, o = await ownOrder(customerId, id), b = await readBody(e), st = await editState(o)
  if (!st.editable) throw createError({ statusCode: 409, statusMessage: `Wijzigen niet meer mogelijk: ${st.reason}` })
  const data: any = {}, log: string[] = []
  if (b.deliveryDate && b.deliveryDate !== o.deliveryDate) { if (!(await dayRules()).ok(String(b.deliveryDate))) throw createError({ statusCode: 400, statusMessage: 'Kies een geldige leverdag' }); data.deliveryDate = b.deliveryDate; log.push(`leverdag ${o.deliveryDate} → ${b.deliveryDate}`) }
  if (typeof b.note === 'string' && b.note !== o.note) { data.note = b.note.slice(0, 500); log.push('opmerking gewijzigd') }
  if (Array.isArray(b.lines)) {
    const ls = b.lines.map((l: any) => ({ productId: +l.productId, qty: Math.floor(+l.qty) })).filter((l: any) => l.qty > 0 && l.qty <= 999)
    if (!ls.length) throw createError({ statusCode: 400, statusMessage: 'Een bestelling heeft minstens één regel; annuleer anders de bestelling' })
    const ps = await prisma.product.count({ where: { id: { in: ls.map((l: any) => l.productId) }, archived: false } }); if (ps !== new Set(ls.map((l: any) => l.productId)).size) throw createError({ statusCode: 400, statusMessage: 'Onbekend product' })
    await prisma.orderLine.deleteMany({ where: { orderId: id } }); await prisma.orderLine.createMany({ data: ls.map((l: any) => ({ orderId: id, productId: l.productId, qty: l.qty })) }); log.push(`regels gewijzigd (${ls.length})`)
  }
  if (!log.length) return { ok: true, unchanged: true }
  if (Object.keys(data).length) await prisma.order.update({ where: { id }, data })
  await logEvent(id, `Klant wijzigde via portaal: ${log.join(', ')}`)
  await prisma.message.create({ data: { channel: 'PORTAAL', direction: 'IN', fromName: o.customerId ? String((await prisma.customer.findUnique({ where: { id: customerId } }))?.name) : '', body: `Klant wijzigde VO-${o.number}: ${log.join(', ')}`, customerId, orderId: id } })
  return { ok: true }
})
