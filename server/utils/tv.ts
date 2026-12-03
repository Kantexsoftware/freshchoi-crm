import { createHash, randomBytes, timingSafeEqual } from 'node:crypto'

/** TV-token: alleen lezen, langlevend, intrekbaar. Alleen de sha256-hash staat in de database; het token zelf wordt één keer getoond in Beheer. */
const hash = (t: string) => createHash('sha256').update(t).digest('hex')
export async function tvAuth(e: any) {
  const t = String(getQuery(e).token || getHeader(e, 'x-tv-token') || '')
  const stored = (await getSettings())['tv.tokenHash'] || ''
  if (!/^[a-f0-9]{48}$/.test(t) || !stored) throw createError({ statusCode: 401, statusMessage: 'TV-token ongeldig of ingetrokken' })
  const a = Buffer.from(hash(t)), b = Buffer.from(stored)
  if (a.length !== b.length || !timingSafeEqual(a, b)) throw createError({ statusCode: 401, statusMessage: 'TV-token ongeldig of ingetrokken' })
}
export async function tvCreate() { const t = randomBytes(24).toString('hex'); await setSetting('tv.tokenHash', hash(t)); await setSetting('tv.tokenAt', new Date().toISOString()); return t }
export async function tvRevoke() { await setSetting('tv.tokenHash', ''); await setSetting('tv.tokenAt', '') }

const DAG = ['zondag', 'maandag', 'dinsdag', 'woensdag', 'donderdag', 'vrijdag', 'zaterdag']
const dagLabel = (d: string) => `${DAG[new Date(d + 'T12:00:00').getDay()]} ${d.slice(8, 10)}-${d.slice(5, 7)}`
async function panel(dag: string) {
  const orders = await prisma.order.findMany({ where: { deliveryDate: dag, status: { not: 'GEANNULEERD' } }, include: { lines: true } })
  const by: Record<string, number> = {}; for (const o of orders) by[o.status] = (by[o.status] || 0) + 1
  const lines = orders.flatMap(o => o.lines), done = lines.filter(l => l.state === 'GEPAKT' || l.state === 'TEKORT').length
  return { dag, label: dagLabel(dag), orders: orders.length, byStatus: by, lines: lines.length, picked: done, pct: lines.length ? Math.round(done / lines.length * 100) : 0, ready: (by.GECONTROLEERD || 0) + (by.BON_AANGEMAAKT || 0), collo: lines.reduce((s, l) => s + l.qty, 0) }
}
/** Alle data voor de TV: bewust zonder prijzen, telefoonnummers of klantcontactgegevens. */
export async function tvData() {
  const today = todayYmd()
  const next = (await prisma.order.findFirst({ where: { deliveryDate: { gt: today }, status: { not: 'GEANNULEERD' } }, orderBy: { deliveryDate: 'asc' }, select: { deliveryDate: true } }))?.deliveryDate
  const [a, b] = await Promise.all([panel(today), next ? panel(next) : null])
  const sh = (await shortages(today)).slice(0, 8).map(s => ({ product: s.name, demand: s.demand, stock: s.stock, short: s.short }))
  const recent = await prisma.order.findMany({ where: { status: { not: 'GEANNULEERD' }, lines: { some: {} } }, orderBy: { id: 'desc' }, take: 6, include: { customer: true, lines: true } })
  const routes = await prisma.route.findMany({ where: { dag: today }, include: { stops: true }, orderBy: { id: 'asc' } })
  const statusNl: Record<string, string> = { NOG_BEVESTIGEN: 'nog bevestigen', BEVESTIGD: 'bevestigd', WORDT_GEPICKT: 'wordt gepickt', GECONTROLEERD: 'gecontroleerd', BON_AANGEMAAKT: 'bon aangemaakt' }
  return { at: new Date().toISOString(), today: a, next: b, shortages: sh,
    ticker: recent.map(o => ({ id: o.id, nr: `VO-${o.number}`, klant: o.customer?.name ?? 'Onbekende klant', regels: o.lines.length, dag: dagLabel(o.deliveryDate), status: statusNl[o.status] || o.status })),
    routes: routes.slice(0, 6).map(r => ({ id: r.id, name: r.name, driver: r.driverName.split(' ')[0] || '', status: r.status, stops: r.stops.length, delivered: r.stops.filter(s => s.status === 'AFGELEVERD').length, lat: r.status === 'ACTIEF' ? r.lat : null, lng: r.status === 'ACTIEF' ? r.lng : null })) }
}
