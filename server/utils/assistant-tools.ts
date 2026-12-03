import type { Role } from './auth'
import { buildPicklist } from './picklist'

/**
 * Server-side tool-laag voor de AI-assistent. Elke tool heeft een JSON-schema, een rol-lijst en een uitvoerder.
 * Lees-tools voeren direct uit; schrijf-tools (kind 'write') voeren NIETS uit maar maken een bevestigingskaart (AssistantAction).
 * Alle data komt uit de eigen database van dit bedrijf; er is geen toegang tot andere bedrijven/tenants.
 */
export interface Tool { name: string; description: string; parameters: Record<string, any>; roles: Role[]; kind: 'read' | 'write'; run: (a: any, ctx: Ctx) => Promise<any> }
export interface Ctx { userId: number; role: Role; convId: number }

const ALL: Role[] = ['BEHEER', 'KANTOOR', 'MAGAZIJN']
const OFFICE: Role[] = ['BEHEER', 'KANTOOR']
const norm = (s: string) => String(s || '').toLowerCase().replace(/[^a-z0-9]/g, '')
export function toYmd(v: any): string {
  const t = String(v || '').trim().toLowerCase(), d = new Date()
  if (/^\d{4}-\d{2}-\d{2}$/.test(t)) return t
  if (!t || t === 'vandaag') return ymd(d)
  if (t === 'morgen') { d.setDate(d.getDate() + 1); return ymd(d) }
  const names = ['zondag', 'maandag', 'dinsdag', 'woensdag', 'donderdag', 'vrijdag', 'zaterdag'], k = names.findIndex(n => t.startsWith(n.slice(0, 3)))
  if (k >= 0) { const x = new Date(); do x.setDate(x.getDate() + 1); while (x.getDay() !== k); return ymd(x) }
  return ymd(d)
}
function ymd(d: Date) { return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}` }
async function findCustomer(q: string) {
  const all = await prisma.customer.findMany({ where: { archived: false } }), k = norm(q); if (!k) return null
  return all.find(c => norm(c.name) === k) || all.find(c => norm(c.name).includes(k) || k.includes(norm(c.name))) || null
}
async function findProduct(q: string) {
  const all = await prisma.product.findMany({ where: { archived: false } }), k = norm(q); if (!k) return null
  return all.find(p => norm(p.name) === k) || all.find(p => (p.synonyms || '').split(',').some(s => norm(s) === k)) || all.find(p => norm(p.name).includes(k) || (k.length > 3 && k.includes(norm(p.name)))) || null
}
const statusNl: Record<string, string> = { NOG_BEVESTIGEN: 'nog bevestigen', BEVESTIGD: 'bevestigd', WORDT_GEPICKT: 'wordt gepickt', GECONTROLEERD: 'gecontroleerd', BON_AANGEMAAKT: 'bon aangemaakt', GEANNULEERD: 'geannuleerd' }
const strip = (c: Ctx, o: any) => c.role === 'MAGAZIJN' ? { ...o, customer: o.customer } : o

export const TOOLS: Tool[] = [
  { name: 'get_picklist', description: 'Picklijst per leverdag: orders met regels (locatie, product, herkomst, aantal) en totaal per product.', parameters: { type: 'object', properties: { date: { type: 'string', description: 'JJJJ-MM-DD, vandaag, morgen of dagnaam' } } }, roles: ALL, kind: 'read',
    run: async (a) => { const p = await buildPicklist(toYmd(a.date)); return { date: p.dag, orders: p.orders.length, lines: p.lineCount, totals: p.totals.map(t => ({ product: t.name, aantal: t.qty, unit: t.unit, herkomst: t.origin === 'EIGEN' ? 'Eigen productie' : `Import ${t.country}`, locatie: t.location })) } } },
  { name: 'list_orders', description: 'Orders voor een leverdag (optioneel status of klant).', parameters: { type: 'object', properties: { date: { type: 'string' }, status: { type: 'string' }, customer: { type: 'string' } } }, roles: ALL, kind: 'read',
    run: async (a, c) => { const where: any = { deliveryDate: toYmd(a.date), status: { not: 'GEANNULEERD' } }; if (a.status) where.status = String(a.status).toUpperCase().replace(/ /g, '_'); if (a.customer) { const cu = await findCustomer(a.customer); where.customerId = cu?.id ?? -1 }
      const os = await prisma.order.findMany({ where, include: { customer: true, lines: true }, orderBy: { number: 'asc' } }); return { date: where.deliveryDate, count: os.length, orders: os.map(o => strip(c, { nummer: `VO-${o.number}`, klant: o.customer?.name ?? 'onbekend', status: statusNl[o.status] || o.status, regels: o.lines.length })) } } },
  { name: 'get_order', description: 'Details van één order (ordernummer, bijv. 1064 of VO-1064).', parameters: { type: 'object', properties: { number: { type: 'string' } }, required: ['number'] }, roles: ALL, kind: 'read',
    run: async (a) => { const n = +String(a.number).replace(/\D/g, ''); const o = await prisma.order.findUnique({ where: { number: n }, include: { customer: true, lines: { include: { product: true } } } }); if (!o) return { error: 'Order niet gevonden' }
      return { nummer: `VO-${o.number}`, klant: o.customer?.name, leverdag: o.deliveryDate, status: statusNl[o.status] || o.status, regels: o.lines.map(l => ({ product: l.product.name, besteld: l.qty, gepickt: l.picked, status: l.state })) } } },
  { name: 'list_customers', description: 'Klanten zoeken op naam of plaats.', parameters: { type: 'object', properties: { q: { type: 'string' } } }, roles: OFFICE, kind: 'read',
    run: async (a) => { const q = String(a.q || '').toLowerCase(); const cs = await prisma.customer.findMany({ where: { archived: false }, include: { _count: { select: { orders: true } } }, orderBy: { name: 'asc' } }); return { klanten: cs.filter(c => !q || c.name.toLowerCase().includes(q) || c.city.toLowerCase().includes(q)).slice(0, 30).map(c => ({ naam: c.name, plaats: c.city, kanaal: c.channel, orders: c._count.orders })) } } },
  { name: 'customers_without_orders', description: 'Klanten die in de afgelopen N dagen (standaard 7) geen order hebben geplaatst.', parameters: { type: 'object', properties: { days: { type: 'number' } } }, roles: OFFICE, kind: 'read',
    run: async (a) => { const days = Math.min(90, Math.max(1, Math.floor(+a.days || 7))), since = new Date(Date.now() - days * 864e5); const cs = await prisma.customer.findMany({ where: { archived: false, orders: { none: { createdAt: { gte: since }, status: { not: 'GEANNULEERD' } } } }, orderBy: { name: 'asc' }, take: 40 }); return { dagen: days, aantal: cs.length, klanten: cs.map(c => ({ naam: c.name, plaats: c.city })) } } },
  { name: 'get_stock', description: 'Voorraad per product (optioneel één product) met minimumvoorraad.', parameters: { type: 'object', properties: { product: { type: 'string' } } }, roles: ALL, kind: 'read',
    run: async (a) => { const ps = a.product ? [await findProduct(a.product)].filter(Boolean) as any[] : await prisma.product.findMany({ where: { archived: false }, orderBy: { name: 'asc' } }); return { producten: ps.map(p => ({ product: p.name, voorraad: p.stock, minimum: p.minStock, laag: p.stock < p.minStock, locatie: p.location, herkomst: p.origin === 'EIGEN' ? 'Eigen productie' : `Import ${p.country}` })) } } },
  { name: 'shortages', description: 'Tekorten: vraag > voorraad vanaf een leverdag.', parameters: { type: 'object', properties: { date: { type: 'string' } } }, roles: ALL, kind: 'read',
    run: async (a) => ({ vanaf: toYmd(a.date), tekorten: (await shortages(toYmd(a.date))).map(s => ({ product: s.name, vraag: s.demand, voorraad: s.stock, tekort: s.short })) }) },
  { name: 'list_products', description: 'Productlijst (prijzen alleen voor kantoor/beheer).', parameters: { type: 'object', properties: { q: { type: 'string' } } }, roles: ALL, kind: 'read',
    run: async (a, c) => { const q = String(a.q || '').toLowerCase(); const ps = await prisma.product.findMany({ where: { archived: false }, orderBy: { name: 'asc' } }); return { producten: ps.filter(p => !q || p.name.toLowerCase().includes(q)).map(p => ({ product: p.name, eenheid: p.unit, herkomst: p.origin === 'EIGEN' ? 'Eigen productie' : `Import ${p.country}`, ...(c.role === 'MAGAZIJN' ? {} : { prijs: p.price }) })) } } },
  { name: 'list_deliveries', description: 'Leveringen/stops per leverdag met status.', parameters: { type: 'object', properties: { date: { type: 'string' } } }, roles: ALL, kind: 'read',
    run: async (a) => { const os = await prisma.order.findMany({ where: { deliveryDate: toYmd(a.date), status: { not: 'GEANNULEERD' } }, include: { customer: true }, orderBy: { number: 'asc' } }); return { leveringen: os.map(o => ({ order: `VO-${o.number}`, klant: o.customer?.name, bezorgstatus: o.deliveryStatus })) } } },
  { name: 'get_report', description: 'Kerncijfers: aantal orders en regels per status voor een periode (vanaf/tot, JJJJ-MM-DD).', parameters: { type: 'object', properties: { from: { type: 'string' }, to: { type: 'string' } } }, roles: OFFICE, kind: 'read',
    run: async (a) => { const f = toYmd(a.from || 'vandaag'), t = toYmd(a.to || a.from || 'vandaag'); const os = await prisma.order.findMany({ where: { deliveryDate: { gte: f, lte: t }, status: { not: 'GEANNULEERD' } }, include: { lines: true } }); const by: Record<string, number> = {}; for (const o of os) by[statusNl[o.status] || o.status] = (by[statusNl[o.status] || o.status] || 0) + 1; return { van: f, tot: t, orders: os.length, regels: os.reduce((s, o) => s + o.lines.length, 0), perStatus: by } } },
  // --- schrijf-tools: maken alleen een bevestigingskaart
  { name: 'propose_order', description: 'Stel een nieuwe order voor (wordt pas aangemaakt na klik op Bevestig door de gebruiker).', parameters: { type: 'object', properties: { customer: { type: 'string' }, date: { type: 'string' }, lines: { type: 'array', items: { type: 'object', properties: { product: { type: 'string' }, qty: { type: 'number' } }, required: ['product', 'qty'] } } }, required: ['customer', 'lines'] }, roles: OFFICE, kind: 'write',
    run: async (a, c) => { const cu = await findCustomer(a.customer); if (!cu) return { error: `Klant "${a.customer}" niet gevonden` }
      const lines: { productId: number; name: string; qty: number }[] = []; for (const l of Array.isArray(a.lines) ? a.lines.slice(0, 20) : []) { const p = await findProduct(l.product); const q = Math.floor(+l.qty); if (!p) return { error: `Product "${l.product}" niet gevonden` }; if (!(q > 0 && q < 1000)) return { error: 'Ongeldig aantal' }; lines.push({ productId: p.id, name: p.name, qty: q }) }
      if (!lines.length) return { error: 'Geen regels' }; const date = toYmd(a.date || 'morgen'); const payload = { customerId: cu.id, customer: cu.name, date, lines }
      const act = await prisma.assistantAction.create({ data: { convId: c.convId, userId: c.userId, kind: 'CREATE_ORDER', payload: JSON.stringify(payload), summary: `Order voor ${cu.name} op ${date}: ${lines.map(l => `${l.qty}× ${l.name}`).join(', ')}` } })
      return { actionId: act.id, status: 'wacht op bevestiging van de gebruiker', summary: act.summary } } },
  { name: 'propose_confirm_order', description: 'Stel voor een order met status "nog bevestigen" te bevestigen (alleen na klik van de gebruiker).', parameters: { type: 'object', properties: { number: { type: 'string' } }, required: ['number'] }, roles: OFFICE, kind: 'write',
    run: async (a, c) => { const n = +String(a.number).replace(/\D/g, ''), o = await prisma.order.findUnique({ where: { number: n }, include: { customer: true, lines: true } }); if (!o) return { error: 'Order niet gevonden' }; if (o.status !== 'NOG_BEVESTIGEN') return { error: `Order staat op ${statusNl[o.status]}` }; if (!o.customerId || !o.lines.length) return { error: 'Order mist klant of regels' }
      const act = await prisma.assistantAction.create({ data: { convId: c.convId, userId: c.userId, kind: 'CONFIRM_ORDER', payload: JSON.stringify({ orderId: o.id }), summary: `Order VO-${o.number} van ${o.customer?.name} bevestigen` } }); return { actionId: act.id, status: 'wacht op bevestiging van de gebruiker', summary: act.summary } } }
]
export const toolsFor = (role: Role) => TOOLS.filter(t => t.roles.includes(role))
export const toolSchemas = (role: Role) => toolsFor(role).map(t => ({ type: 'function', function: { name: t.name, description: t.description, parameters: t.parameters } }))

/** Voert een door de gebruiker bevestigde actie uit; controleert eigenaar en status opnieuw. */
export async function executeAction(id: number, userId: number, role: Role) {
  const a = await prisma.assistantAction.findUnique({ where: { id } }); if (!a || a.userId !== userId) throw createError({ statusCode: 404, statusMessage: 'Actie niet gevonden' })
  if (a.state !== 'PENDING') throw createError({ statusCode: 409, statusMessage: 'Actie is al afgehandeld' })
  if (!OFFICE.includes(role)) throw createError({ statusCode: 403 })
  const p = JSON.parse(a.payload)
  if (a.kind === 'CREATE_ORDER') {
    const number = await nextNumber(); const o = await prisma.order.create({ data: { number, customerId: p.customerId, deliveryDate: p.date, channel: 'HANDMATIG', source: 'ASSISTENT', status: 'NOG_BEVESTIGEN', lines: { create: p.lines.map((l: any) => ({ productId: l.productId, qty: l.qty })) } } })
    await logEvent(o.id, `Order aangemaakt via AI-assistent (bevestigd door gebruiker)`); await prisma.assistantAction.update({ where: { id }, data: { state: 'DONE', result: `VO-${number}` } }); return { ok: true, result: `Order VO-${number} aangemaakt (nog bevestigen)`, orderId: o.id }
  }
  if (a.kind === 'CONFIRM_ORDER') {
    const o = await prisma.order.findUnique({ where: { id: p.orderId } }); if (!o || o.status !== 'NOG_BEVESTIGEN') throw createError({ statusCode: 409, statusMessage: 'Order kan niet meer bevestigd worden' })
    await prisma.order.update({ where: { id: o.id }, data: { status: 'BEVESTIGD' } }); await prisma.orderLine.updateMany({ where: { orderId: o.id }, data: { uncertain: false } }); await logEvent(o.id, 'Order bevestigd via AI-assistent (door gebruiker)')
    await prisma.assistantAction.update({ where: { id }, data: { state: 'DONE', result: `VO-${o.number}` } }); return { ok: true, result: `Order VO-${o.number} bevestigd`, orderId: o.id }
  }
  throw createError({ statusCode: 400 })
}
