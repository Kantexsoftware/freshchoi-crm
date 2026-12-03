// Publieke tracking: alleen wat de klant mag zien
const STEPS = ['INGEPLAND', 'ONDERWEG', 'BIJNA', 'AFGELEVERD']
export default defineEventHandler(async (e) => {
  const t = String(getRouterParam(e, 'token')); const s = /^[a-f0-9]{32}$/.test(t) ? await prisma.stop.findUnique({ where: { token: t }, include: { route: true, order: { include: { customer: true, lines: { include: { product: true } } } } } }) : null
  if (!s) throw createError({ statusCode: 404, statusMessage: 'Onbekende tracking-link' })
  const open = await prisma.stop.count({ where: { routeId: s.routeId, seq: { lt: s.seq }, status: { notIn: ['AFGELEVERD', 'PROBLEEM'] } } })
  const co = (await getSettings())
  const out: any = { order: `VO-${s.order.number}`, customer: s.order.customer?.name ?? '', dag: s.order.deliveryDate, status: s.status, step: Math.max(0, STEPS.indexOf(s.status)), steps: ['Ingepland', 'Onderweg', 'Bijna er', 'Afgeleverd'], etaFrom: s.etaFrom, etaTo: s.etaTo, stopsBefore: s.status === 'AFGELEVERD' ? 0 : open, deliveredAt: s.deliveredAt, problem: s.status === 'PROBLEEM',
    colli: s.order.lines.reduce((n, l) => n + l.qty, 0), lines: s.order.lines.map(l => ({ product: l.product.name, qty: l.qty })), driver: s.route.driverName.split(' ')[0] || '',
    loc: s.route.status === 'ACTIEF' && s.route.lat != null && s.status !== 'AFGELEVERD' ? { lat: s.route.lat, lng: s.route.lng, at: s.route.locAt } : null, company: { name: co['company.name'], phone: co['company.phone'] || '', email: co['company.email'] } }
  // OSRM-route + verwachte rijtijd (alleen als NUXT_OSRM_URL gezet is en de klant coördinaten heeft); nooit een adres teruggeven
  const base = String(useRuntimeConfig().osrmUrl || '')
  if (base && out.loc && s.order.customer?.lat != null && s.order.customer?.lng != null) {
    const r = await osrmRoute(base, [out.loc.lat, out.loc.lng], [s.order.customer.lat, s.order.customer.lng])
    if (r) { out.route = { points: r.points, km: r.km, minutes: r.minutes }; out.dest = { lat: s.order.customer.lat, lng: s.order.customer.lng } }
  }
  return out
})
