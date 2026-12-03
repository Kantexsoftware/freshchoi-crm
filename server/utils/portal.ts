import type { H3Event } from 'h3'
import { prisma } from './db'
import { getSettings } from './settings'
import { ymd } from '../../shared/utils/dates'

export async function portalCtx(e: H3Event) {
  const u = requireUser(e)
  if (u.role !== 'KLANT') throw createError({ statusCode: 403, statusMessage: 'Alleen voor klanten' })
  const db = await prisma.user.findUnique({ where: { id: u.id } })
  if (!db?.customerId) throw createError({ statusCode: 403, statusMessage: 'Geen klantkoppeling' })
  return { user: u, customerId: db.customerId }
}
/** Haal order op ALLEEN als hij van deze klant is (anders 404, geen lek over bestaan) */
export async function ownOrder(customerId: number, id: number) {
  const o = await prisma.order.findFirst({ where: { id, customerId }, include: { lines: { include: { product: { include: { images: true } } } }, stop: true, invoice: true, events: { orderBy: { at: 'asc' } } } })
  if (!o) throw createError({ statusCode: 404, statusMessage: 'Bestelling niet gevonden' })
  return o
}
const DAYS = ['zo', 'ma', 'di', 'wo', 'do', 'vr', 'za']
/** Eerste toegestane leverdag + toegestane weekdagen; na cut-off pas overmorgen */
export async function dayRules(now = new Date()) {
  const s = await getSettings(), days = String(s['delivery.days'] || '').split(',').map(x => x.trim()), cut = String(s['delivery.cutoff'] || '16:00')
  const hm = `${String(now.getHours()).padStart(2, '0')}:${String(now.getMinutes()).padStart(2, '0')}`
  const add = hm < cut ? 1 : 2, first = new Date(now); first.setDate(first.getDate() + add)
  return { days, cutoff: cut, first: ymd(first), ok: (d: string) => /^\d{4}-\d{2}-\d{2}$/.test(d) && d >= ymd(first) && days.includes(DAYS[new Date(d + 'T12:00:00').getDay()]!) }
}
/** Mag de klant wijzigen/annuleren? Server-side regel: binnen venster én vóór picken. */
export async function editState(o: { createdAt: Date; status: string; pickerId: number | null; lines: { picked: number }[] }, now = new Date()) {
  const min = Math.max(1, +((await getSettings())['portal.editMinutes'] || 60)), left = o.createdAt.getTime() + min * 60000 - now.getTime()
  const pickStarted = !['NOG_BEVESTIGEN', 'BEVESTIGD'].includes(o.status) || !!o.pickerId || o.lines.some(l => l.picked > 0)
  const reason = o.status === 'GEANNULEERD' ? 'Deze bestelling is geannuleerd' : pickStarted ? 'Het picken is al gestart' : left <= 0 ? 'De wijzigtermijn is verstreken' : ''
  return { editable: !reason, reason, secondsLeft: Math.max(0, Math.floor(left / 1000)), minutes: min }
}
export function timeline(o: any) {
  const st = ['NOG_BEVESTIGEN', 'BEVESTIGD', 'WORDT_GEPICKT', 'GECONTROLEERD', 'BON_AANGEMAAKT'].indexOf(o.status), d = o.stop?.status
  const cancelled = o.status === 'GEANNULEERD'
  return [{ k: 'ontvangen', label: 'Ontvangen', done: true }, { k: 'bevestigd', label: 'Bevestigd', done: !cancelled && st >= 1 }, { k: 'pick', label: 'In pick', done: !cancelled && st >= 2 }, { k: 'pallet', label: 'Pallet gereed', done: !cancelled && st >= 3 },
    { k: 'onderweg', label: 'Onderweg', done: ['ONDERWEG', 'BIJNA', 'AFGELEVERD'].includes(d) }, { k: 'afgeleverd', label: 'Afgeleverd', done: d === 'AFGELEVERD' || o.deliveryStatus === 'AFGELEVERD' }]
}
