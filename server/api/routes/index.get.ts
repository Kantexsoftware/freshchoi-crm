export default defineEventHandler(async (e) => {
  const dag = String(getQuery(e).dag || todayStr())
  const routes = await prisma.route.findMany({ where: { dag }, include: { stops: { orderBy: { seq: 'asc' }, include: { order: { include: { customer: true, lines: true } } } } }, orderBy: { id: 'asc' } })
  const planned = new Set(routes.flatMap(r => r.stops.map(s => s.orderId)))
  const open = (await prisma.order.findMany({ where: { deliveryDate: dag, status: { notIn: ['NOG_BEVESTIGEN', 'GEANNULEERD'] } }, include: { customer: true, lines: true } })).filter(o => !planned.has(o.id))
  const drivers = await prisma.user.findMany({ where: { role: 'CHAUFFEUR', active: true }, select: { id: true, name: true } })
  const colli = (o: any) => o.lines.reduce((n: number, l: any) => n + l.qty, 0)
  return { dag, drivers, open: open.map(o => ({ id: o.id, number: o.number, customer: o.customer?.name ?? '?', city: o.customer?.city ?? '', colli: colli(o) })),
    routes: routes.map(r => ({ id: r.id, name: r.name, driverId: r.driverId, driverName: r.driverName, vehicle: r.vehicle, status: r.status, stops: r.stops.map(s => ({ id: s.id, seq: s.seq, orderId: s.orderId, number: s.order.number, customer: s.order.customer?.name ?? '?', city: s.order.customer?.city ?? '', colli: colli(s.order), etaFrom: s.etaFrom, etaTo: s.etaTo, status: s.status, token: s.token, sentMoment: s.sentMoment })) })) }
})
