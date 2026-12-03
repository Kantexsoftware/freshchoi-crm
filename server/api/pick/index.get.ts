export default defineEventHandler(async (e) => {
  const dag = String(getQuery(e).dag || todayStr())
  const orders = await prisma.order.findMany({ where: { deliveryDate: dag, status: { in: ['BEVESTIGD', 'WORDT_GEPICKT', 'GECONTROLEERD', 'BON_AANGEMAAKT'] } }, include: orderInclude, orderBy: { number: 'asc' } })
  const pickers = await prisma.user.findMany({ where: { active: true }, select: { id: true, name: true, role: true }, orderBy: { name: 'asc' } })
  return { dag, pickers, orders: orders.map(o => ({ id: o.id, number: o.number, customer: o.customer?.name ?? '', status: o.status, paused: o.paused, pickerName: o.pickerName, pickerId: o.pickerId, progress: pickProgress(o.lines), colli: o.lines.reduce((s, l) => s + l.qty, 0), hasShort: o.lines.some(l => l.state === 'TEKORT'), origins: [...new Set(o.lines.map(l => l.product.origin))] })) }
})
