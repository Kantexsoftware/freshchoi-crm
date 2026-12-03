import { createHash, createHmac } from 'node:crypto'
import { prisma } from './db'
import { encrypt, decrypt } from './settings'
import { allItems } from './calendar'
import { createCalClient, configured, authUrl, type Cfg, type Provider, type Ev } from './calclient'
import { addDays, todayStr } from '../../shared/utils/dates'

const site = () => String(useRuntimeConfig().public.siteUrl || '').replace(/\/+$/, '')
export function cfgFor(p: Provider): Cfg & { ok: boolean } {
  const c = useRuntimeConfig(), redirect = `${site()}/api/oauth/${p}/callback`
  const x = p === 'google' ? { clientId: String(c.googleClientId || ''), clientSecret: String(c.googleClientSecret || '') } : { clientId: String(c.msClientId || ''), clientSecret: String(c.msClientSecret || ''), tenant: String(c.msTenant || 'common') }
  return { ...x, redirect, ok: configured(x) }
}
const secret = () => String(useRuntimeConfig().secretKey || 'dev-only-insecure-key')
export const hookSecret = () => createHmac('sha256', secret()).update('calhook').digest('hex').slice(0, 32)
export const signState = (userId: number) => { const n = Math.random().toString(36).slice(2, 10), b = `${userId}.${Date.now()}.${n}`; return `${b}.${createHmac('sha256', secret()).update(b).digest('hex').slice(0, 24)}` }
export function checkState(s: string, userId: number) { const p = s.split('.'); if (p.length !== 4) return false; const b = p.slice(0, 3).join('.'); return createHmac('sha256', secret()).update(b).digest('hex').slice(0, 24) === p[3] && +p[0]! === userId && Date.now() - +p[1]! < 15 * 60e3 }
export const startUrl = (p: Provider, userId: number) => authUrl(p, cfgFor(p), signState(userId))
export const client = (p: Provider, f?: typeof fetch) => createCalClient(p, cfgFor(p), f)

export async function saveTokens(userId: number, p: Provider, t: { access: string; refresh: string; expiresIn: number }, extra: Record<string, any> = {}) {
  const old = await prisma.calLink.findUnique({ where: { userId_provider: { userId, provider: p } } })
  const data = { accessEnc: encrypt(t.access), refreshEnc: t.refresh ? encrypt(t.refresh) : old?.refreshEnc ?? '', expiresAt: new Date(Date.now() + (t.expiresIn - 60) * 1000), lastError: '', ...extra }
  return prisma.calLink.upsert({ where: { userId_provider: { userId, provider: p } }, update: data, create: { userId, provider: p, ...data } })
}
/** Geeft geldig access-token; ververst automatisch (refresh-token) */
export async function accessFor(link: { id: number; provider: string; accessEnc: string; refreshEnc: string; expiresAt: Date; userId: number }, f?: typeof fetch) {
  if (link.expiresAt.getTime() > Date.now()) return decrypt(link.accessEnc)
  const t = await client(link.provider as Provider, f).refresh(decrypt(link.refreshEnc)); await saveTokens(link.userId, link.provider as Provider, t); return t.access
}
const sigOf = (e: any) => createHash('sha1').update(JSON.stringify([e.title, e.start, e.end, e.allDay, e.location, e.notes, e.status])).digest('hex')

/** Eén synchronisatieronde: systeem → agenda (create/update/delete via stabiele uid) en agenda → systeem (import). */
export async function syncLink(linkId: number, f?: typeof fetch) {
  const link = await prisma.calLink.findUnique({ where: { id: linkId } }); if (!link) return { pushed: 0, removed: 0, imported: 0 }
  const p = link.provider as Provider, cl = client(p, f); let pushed = 0, removed = 0, imported = 0
  try {
    const access = await accessFor(link, f); let cal = link.calendarId
    if (!cal) { cal = await cl.ensureCalendar(access); await prisma.calLink.update({ where: { id: link.id }, data: { calendarId: cal } }) }
    const from = addDays(todayStr(), -7), to = addDays(todayStr(), 90), r = await allItems({ from, to, scope: 'all' })
    const importedIds = new Set((await prisma.calEvent.findMany({ where: { ext: { not: '' } }, select: { id: true } })).map(e => `ev-${e.id}@freshchoi-os`))
    const items = [...r.manual, ...r.derived].filter(i => !importedIds.has(i.uid))
    const maps = new Map((await prisma.calPush.findMany({ where: { linkId } })).map(m => [m.uid, m]))
    for (const it of items) {
      const sig = sigOf(it), m = maps.get(it.uid), ev: Ev = { uid: it.uid, title: it.title, start: it.start, end: it.end, allDay: it.allDay, location: it.location, notes: it.notes }
      if (it.status === 'CANCELLED') { if (m) { await cl.remove(access, cal, m.extId); await prisma.calPush.delete({ where: { id: m.id } }); removed++ } continue }
      if (!m) { const extId = await cl.create(access, cal, ev); await prisma.calPush.create({ data: { linkId, uid: it.uid, extId, sig } }); pushed++ }
      else if (m.sig !== sig) { await cl.update(access, cal, m.extId, ev); await prisma.calPush.update({ where: { id: m.id }, data: { sig } }); pushed++ }
    }
    // import
    const imp = await cl.importEvents(access, link.importCalendarId || 'primary', from, to, link.syncToken)
    for (const x of imp.events) {
      const ext = `${p}:${link.id}:${x.id}`, ex = await prisma.calEvent.findFirst({ where: { ext } })
      if (x.cancelled) { if (ex && ex.status !== 'CANCELLED') { await prisma.calEvent.update({ where: { id: ex.id }, data: { status: 'CANCELLED', seq: ex.seq + 1 } }); imported++ } continue }
      const d = { title: x.title.slice(0, 120), start: x.start, end: x.end || '', allDay: x.allDay, location: x.location, notes: x.notes.slice(0, 2000), type: 'AFSPRAAK', userId: link.userId, ext, status: 'ACTIVE' }
      if (!ex) { await prisma.calEvent.create({ data: d }); imported++ } else if (ex.title !== d.title || ex.start !== d.start || ex.end !== d.end || ex.status !== 'ACTIVE') { await prisma.calEvent.update({ where: { id: ex.id }, data: { ...d, seq: ex.seq + 1 } }); imported++ }
    }
    // push-notificaties (verlengen als bijna verlopen)
    const base = site(), upd: any = { lastSync: new Date(), lastError: '', syncToken: imp.syncToken || link.syncToken }
    if (base.startsWith('https://') && (!link.channelId || !link.subExpires || link.subExpires.getTime() < Date.now() + 12 * 3600e3)) {
      try { if (link.channelId) await cl.unwatch(access, link.channelId, link.resourceId)
        const w = await cl.watch(access, link.importCalendarId || 'primary', `${base}/api/webhooks/calendar-${p}`, hookSecret(), `fc${link.id}${Date.now().toString(36)}`); Object.assign(upd, { channelId: w.channelId, resourceId: w.resourceId, subExpires: w.expires }) } catch (e: any) { upd.lastError = 'push-notificaties niet actief (fallback: elke 5 min): ' + String(e.message).slice(0, 120) }
    }
    await prisma.calLink.update({ where: { id: link.id }, data: upd })
  } catch (e: any) { await prisma.calLink.update({ where: { id: link.id }, data: { lastError: String(e.message).slice(0, 200) } }); throw e }
  return { pushed, removed, imported }
}
export async function syncAll() { for (const l of await prisma.calLink.findMany()) { try { await syncLink(l.id) } catch (e: any) { console.warn('[calsync]', l.provider, l.userId, String(e.message).slice(0, 100)) } } }
