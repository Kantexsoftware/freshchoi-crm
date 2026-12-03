export default defineEventHandler(async () => {
  const ready = await prisma.order.findMany({ where: { status: 'GECONTROLEERD' }, include: orderInclude, orderBy: { deliveryDate: 'asc' } })
  const inv = await prisma.invoice.findMany({ orderBy: { createdAt: 'desc' }, take: 60, include: { order: { include: { customer: true } } } })
  const f = (x: number) => ({ excl: x, btw: Math.round(x * 9) / 100, incl: Math.round(x * 109) / 100 })
  return {
    ready: ready.map(o => { const sub = orderTotals(o.lines, true); return { id: o.id, number: o.number, customer: o.customer?.name, deliveryDate: o.deliveryDate, short: o.lines.some(l => l.state === 'TEKORT'), lines: o.lines.map(l => ({ name: l.product.name, unit: l.product.unit, ordered: l.qty, picked: l.picked, price: l.product.price })), ...f(sub) } }),
    invoices: inv.map(i => ({ id: i.id, number: i.number, wefactId: i.wefactId, syncStatus: i.syncStatus, orderId: i.orderId, orderNumber: i.order.number, customer: i.order.customer?.name, deliveryDate: i.order.deliveryDate, createdAt: i.createdAt, ...f(i.subtotal) }))
  }
})
