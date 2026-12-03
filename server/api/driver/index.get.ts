export default defineEventHandler(async (e) => {
  const me = requireUser(e), dag = String(getQuery(e).dag || todayStr())
  const routes = await prisma.route.findMany({ where: { dag, ...(me.role === 'CHAUFFEUR' ? { driverId: me.id } : {}) }, include: { stops: { orderBy: { seq: 'asc' }, include: { order: { include: { customer: true, lines: { include: { product: true } } } } } } }, orderBy: { id: 'asc' } })
  return { dag, routes: routes.map(r => ({ id: r.id, name: r.name, vehicle: r.vehicle, status: r.status, stops: r.stops.map(s => ({ id: s.id, seq: s.seq, number: s.order.number, customer: s.order.customer?.name ?? '?', address: s.order.customer?.city ?? '', phone: s.order.customer?.phone ?? '', colli: s.order.lines.reduce((n, l) => n + (s.order.status === 'GECONTROLEERD' || s.order.status === 'BON_AANGEMAAKT' ? l.picked : l.qty), 0), etaFrom: s.etaFrom, etaTo: s.etaTo, status: s.status, note: s.note })) })) }
})
