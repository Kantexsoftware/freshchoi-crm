export default defineEventHandler(async (e) => {
  const dag = String(getQuery(e).dag || todayStr())
  const orders = await prisma.order.findMany({ where: { deliveryDate: dag, status: { in: ['BEVESTIGD', 'WORDT_GEPICKT', 'GECONTROLEERD', 'BON_AANGEMAAKT'] } }, include: orderInclude, orderBy: { number: 'asc' } })
  return { dag, orders: orders.map(o => ({ id: o.id, number: o.number, customer: o.customer?.name ?? '', status: o.status, progress: pickProgress(o.lines), colli: o.lines.reduce((s, l) => s + l.qty, 0), hasShort: o.lines.some(l => l.state === 'TEKORT'), origins: [...new Set(o.lines.map(l => l.product.origin))] })) }
})
