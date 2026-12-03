import { createHash, randomBytes } from 'node:crypto'
import { prisma } from './db'
import { getSettings } from './settings'
import { addDays, todayStr } from '../../shared/utils/dates'
import { dagLabel } from '../../shared/utils/dates'
import type { CalItem } from './ics'

export const EVENT_TYPES = ['AFSPRAAK', 'LEVERDAG', 'PICK', 'LEVERING', 'SERVICE', 'CUTOFF'] as const
type Raw = Omit<CalItem, 'seq' | 'modified' | 'status'> & { status?: 'ACTIVE' }

/** Afgeleide (systeem)events uit orders: leverdag, cut-off, picksessie, route, service-opvolging. Stabiele UID's; SEQUENCE/LAST-MODIFIED via CalState. */
async function derivedRaw(from: string, to: string): Promise<Raw[]> {
  const cutoff = (await getSettings())['delivery.cutoff'] || '16:00'
  const orders = await prisma.order.findMany({ where: { deliveryDate: { gte: from, lte: to }, status: { not: 'GEANNULEERD' } }, include: { lines: true, customer: true }, orderBy: { number: 'asc' } })
  const byDay = new Map<string, typeof orders>(); for (const o of orders) byDay.set(o.deliveryDate, [...(byDay.get(o.deliveryDate) ?? []), o])
  const out: Raw[] = []
  for (const [day, os] of byDay) {
    const colli = os.reduce((n, o) => n + o.lines.reduce((m, l) => m + l.qty, 0), 0), stops = new Set(os.map(o => o.customerId)).size
    const open = os.filter(o => o.status === 'NOG_BEVESTIGEN').length
    out.push({ uid: `leverdag-${day}@freshchoi-os`, title: `Leverdag · ${os.length} orders · ${colli} colli`, start: day, allDay: true, type: 'LEVERDAG', notes: `${dagLabel(day)}: ${os.length} orders, ${colli} colli, ${stops} klanten.${open ? ` ${open} order(s) nog te bevestigen.` : ''}` })
    out.push({ uid: `cutoff-${day}@freshchoi-os`, title: `Cut-off orders voor ${dagLabel(day)}`, start: `${addDays(day, -1)}T${cutoff}`, end: `${addDays(day, -1)}T${addMinutes(cutoff, 15)}`, allDay: false, type: 'CUTOFF', notes: 'Laatste moment voor bestellingen voor deze leverdag.' })
    if (os.some(o => o.status !== 'NOG_BEVESTIGEN')) {
      out.push({ uid: `pick-${day}@freshchoi-os`, title: `Pick-sessie (${os.filter(o => o.status !== 'NOG_BEVESTIGEN').length} orders)`, start: `${day}T06:00`, end: `${day}T10:00`, allDay: false, type: 'PICK', location: 'Magazijn', notes: 'Picklijst: /orders/picklijst' })
      out.push({ uid: `route-${day}@freshchoi-os`, title: `Leveringen / route (${stops} stops)`, start: `${day}T10:00`, end: `${day}T16:00`, allDay: false, type: 'LEVERING', notes: [...new Set(os.map(o => o.customer?.name).filter(Boolean))].join(', ') })
    }
    for (const o of os.filter(o => o.status === 'NOG_BEVESTIGEN')) {
      const d = addDays(day, -1)
      out.push({ uid: `service-${o.number}@freshchoi-os`, title: `Opvolgen: VO-${o.number} nog bevestigen`, start: `${d}T09:00`, end: `${d}T09:30`, allDay: false, type: 'SERVICE', notes: `${o.customer?.name ?? 'Onbekende klant'} · leverdag ${dagLabel(day)}` })
    }
  }
  const routes = await prisma.route.findMany({ where: { dag: { gte: from, lte: to } }, include: { stops: { include: { order: { include: { customer: true } } }, orderBy: { seq: 'asc' } } } })
  for (const r of routes) {
    if (!r.stops.length) continue
    out.push({ uid: `rit-${r.id}@freshchoi-os`, title: `${r.name}${r.driverName ? ' · ' + r.driverName : ''} (${r.stops.length} stops)`, start: `${r.dag}T${r.stops[0]!.etaFrom}`, end: `${r.dag}T${r.stops[r.stops.length - 1]!.etaTo}`, allDay: false, type: 'LEVERING', location: r.vehicle, notes: r.stops.map(s => `${s.seq}. ${s.order.customer?.name ?? '?'} ${s.etaFrom}–${s.etaTo} (${s.status})`).join('\n') })
  }
  return out
}
function addMinutes(hhmm: string, m: number) { const [h, mi] = hhmm.split(':').map(Number); const t = (h! * 60 + mi! + m) % 1440; return `${String(Math.floor(t / 60)).padStart(2, '0')}:${String(t % 60).padStart(2, '0')}` }

/** Bepaalt per afgeleid event SEQUENCE en LAST-MODIFIED; verdwenen events worden STATUS:CANCELLED. */
export async function derivedEvents(from: string, to: string): Promise<CalItem[]> {
  const raws = await derivedRaw(from, to), now = new Date(), items: CalItem[] = [], seen = new Set<string>()
  const states = new Map((await prisma.calState.findMany()).map(s => [s.uid, s]))
  for (const r of raws) {
    seen.add(r.uid); const sig = createHash('sha1').update(JSON.stringify({ ...r, uid: undefined })).digest('hex'), st = states.get(r.uid)
    let seq = st?.seq ?? 0, modified = st?.modified ?? now
    if (!st) { await prisma.calState.create({ data: { uid: r.uid, sig, seq: 0, modified: now, data: JSON.stringify(r) } }); seq = 0; modified = now }
    else if (st.sig !== sig || st.gone) { seq = st.seq + 1; modified = now; await prisma.calState.update({ where: { uid: r.uid }, data: { sig, seq, gone: false, modified, data: JSON.stringify(r) } }) }
    items.push({ ...r, status: 'ACTIVE', seq, modified })
  }
  for (const st of states.values()) {
    if (seen.has(st.uid)) continue; const d = JSON.parse(st.data) as Raw; const day = d.start.slice(0, 10)
    const dayOf = st.uid.startsWith('cutoff-') || st.uid.startsWith('service-') ? d.start.slice(0, 10) : day
    if (dayOf < from || dayOf > to) continue
    let { seq, modified } = st; if (!st.gone) { seq = st.seq + 1; modified = now; await prisma.calState.update({ where: { uid: st.uid }, data: { gone: true, seq, modified } }) }
    items.push({ ...d, status: 'CANCELLED', seq, modified })
  }
  return items
}
export const manualToItem = (e: any): CalItem => ({ uid: `ev-${e.id}@freshchoi-os`, title: e.title, start: e.start, end: e.end, allDay: e.allDay, location: e.location, notes: e.notes, type: e.type, status: e.status, seq: e.seq, modified: e.updatedAt })

export async function allItems(opts: { from?: string; to?: string; scope?: 'all' | 'mine' | 'leverdagen'; userId?: number } = {}) {
  const from = opts.from || addDays(todayStr(), -30), to = opts.to || addDays(todayStr(), 90), scope = opts.scope || 'all'
  const manual = scope === 'leverdagen' ? [] : (await prisma.calEvent.findMany({ where: { start: { lte: to + 'T99' }, OR: [{ end: { gte: from } }, { start: { gte: from } }] }, orderBy: { start: 'asc' } })).filter(e => scope !== 'mine' || e.userId === opts.userId).filter(e => e.start.slice(0, 10) <= to && (e.end || e.start).slice(0, 10) >= from)
  let derived = scope === 'mine' ? [] : await derivedEvents(from, to)
  if (scope === 'leverdagen') derived = derived.filter(d => d.type === 'LEVERDAG')
  return { manual: manual.map(e => ({ ...manualToItem(e), id: e.id, userId: e.userId })), derived }
}
export const newCalToken = () => randomBytes(24).toString('hex')
export async function tokenFor(userId: number, regenerate = false) {
  const u = await prisma.user.findUnique({ where: { id: userId } }); if (!u) return ''
  if (u.calToken && !regenerate) return u.calToken
  const t = newCalToken(); await prisma.user.update({ where: { id: userId }, data: { calToken: t } }); return t
}

export function cleanEvent(b: any) {
  const title = String(b?.title || '').trim().slice(0, 120); if (!title) throw createError({ statusCode: 400, statusMessage: 'Vul een titel in' })
  const allDay = !!b.allDay, re = allDay ? /^\d{4}-\d{2}-\d{2}/ : /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}$/
  const start = String(b.start || ''); if (!re.test(start)) throw createError({ statusCode: 400, statusMessage: 'Kies een geldige start' })
  const end = String(b.end || ''); if (end && !re.test(end)) throw createError({ statusCode: 400, statusMessage: 'Ongeldig einde' })
  if (end && end < start) throw createError({ statusCode: 400, statusMessage: 'Einde ligt voor de start' })
  return { title, start: allDay ? start.slice(0, 10) : start, end: allDay ? end.slice(0, 10) : end, allDay, location: String(b.location || '').slice(0, 200), notes: String(b.notes || '').slice(0, 2000), type: (EVENT_TYPES as readonly string[]).includes(b.type) ? b.type : 'AFSPRAAK', userId: b.userId ? +b.userId : null }
}
