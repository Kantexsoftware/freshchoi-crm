export default defineEventHandler(async (e) => {
  const { orderId } = await readBody(e)
  const o = await getOrder(+orderId)
  if (!o) throw createError({ statusCode: 404 })
  if (o.status !== 'GECONTROLEERD') throw createError({ statusCode: 400, statusMessage: 'Bon kan pas na pallet gereed (status gecontroleerd)' })
  if (await prisma.invoice.findUnique({ where: { orderId: o.id } })) throw createError({ statusCode: 400, statusMessage: 'Voor deze order bestaat al een bon' })
  const s = await getSettings(); const pm = await priceMap(o.customerId); const live = !!(await wefactCfg()).key
  const n = ((await prisma.invoice.aggregate({ _max: { id: true } }))._max.id ?? 0) + 1
  let wefactId = `WF-DEMO-${100200 + n}`, sync = 'gesimuleerd'
  if (live) { const r = await createWefactInvoice(o, pm, +s['vat.default'] || 9); wefactId = r.id || wefactId; sync = 'gesynchroniseerd' }
  const inv = await prisma.invoice.create({ data: { orderId: o.id, number: `${s['numbering.invoice'] || 'BON-'}${new Date().getFullYear()}-${String(n).padStart(4, '0')}`, wefactId, syncStatus: sync, subtotal: orderTotals(o.lines, true, pm) } })
  await prisma.order.update({ where: { id: o.id }, data: { status: 'BON_AANGEMAAKT' } })
  await logEvent(o.id, `Bon ${inv.number} aangemaakt in WeFact (${sync}, id ${inv.wefactId})`)
  return { ok: true, invoice: inv }
})
