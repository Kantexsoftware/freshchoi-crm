export default defineEventHandler(async (e) => {
  const { orderId } = await readBody(e)
  const o = await getOrder(+orderId)
  if (!o) throw createError({ statusCode: 404 })
  if (o.status !== 'GECONTROLEERD') throw createError({ statusCode: 400, statusMessage: 'Bon kan pas na pallet gereed (status gecontroleerd)' })
  const n = (await prisma.invoice.count()) + 1
  const inv = await prisma.invoice.create({ data: { orderId: o.id, number: `BON-2026-${String(n).padStart(4, '0')}`, wefactId: `WF-DEMO-${100200 + n}`, subtotal: orderTotals(o.lines, true) } })
  await prisma.order.update({ where: { id: o.id }, data: { status: 'BON_AANGEMAAKT' } })
  await logEvent(o.id, `Bon ${inv.number} aangemaakt in WeFact (gesimuleerd, id ${inv.wefactId})`)
  return { ok: true, invoice: inv }
})
