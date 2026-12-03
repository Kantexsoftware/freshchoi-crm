export default defineEventHandler(async (e) => {
  const dag = String(getQuery(e).dag || todayStr())
  const orders = await prisma.order.findMany({ where: { deliveryDate: dag, status: { notIn: ['NOG_BEVESTIGEN', 'GEANNULEERD'] } }, include: { customer: true, invoice: true, lines: { include: { product: true } } }, orderBy: { number: 'asc' } })
  const rows = orders.map(o => ({ id: o.id, number: o.number, customer: o.customer?.name ?? 'Onbekende klant', city: o.customer?.city ?? '', status: o.status, pallets: o.pallets, deliveryStatus: o.deliveryStatus,
    colli: o.lines.reduce((s, l) => s + (['GECONTROLEERD', 'BON_AANGEMAAKT'].includes(o.status) ? l.picked : l.qty), 0), lines: o.lines.length, ready: ['GECONTROLEERD', 'BON_AANGEMAAKT'].includes(o.status), bon: o.invoice?.number ?? '' }))
  return { dag, rows, totals: { orders: rows.length, colli: rows.reduce((s, r) => s + r.colli, 0), pallets: rows.reduce((s, r) => s + r.pallets, 0), delivered: rows.filter(r => r.deliveryStatus === 'AFGELEVERD').length } }
})
