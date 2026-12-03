import * as webpushNs from 'web-push'
const webpush: typeof import('web-push') = ((webpushNs as any).default || webpushNs) as any
import { getSettings, setSetting } from './settings'

const DAGEN = ['zondag', 'maandag', 'dinsdag', 'woensdag', 'donderdag', 'vrijdag', 'zaterdag']
export const dagNaam = (d: string) => { const x = new Date(d + 'T12:00:00'); return isNaN(+x) ? d : DAGEN[x.getDay()]! }
export const seenKey = (userId: number) => `notify.seen.${userId}`
export async function seenId(userId: number) { const s = await getSettings(); return +(s[seenKey(userId)] || 0) }
export async function latestInId() { return (await prisma.message.aggregate({ where: { direction: 'IN' }, _max: { id: true } }))._max.id || 0 }
export function describe(m: any) {
  const n = m.order?.lines?.length || 0, name = m.customer?.name || m.fromName || m.fromAddr
  const isOrder = n > 0 && m.order?.status !== 'GEANNULEERD'
  return { id: m.id, key: m.customerId ? String(m.customerId) : 'a-' + String(m.fromAddr).replace(/\D/g, ''), channel: m.channel, kind: isOrder ? 'ORDER' : 'BERICHT', customer: name, lines: n, day: isOrder ? dagNaam(m.order.deliveryDate) : '', orderId: m.orderId,
    title: isOrder ? `Nieuwe bestelling van ${name} — ${n} ${n === 1 ? 'regel' : 'regels'}, leverdag ${dagNaam(m.order.deliveryDate)}` : `Nieuw bericht van ${name}`, at: m.receivedAt }
}
export async function newItems(since: number) {
  const msgs = await prisma.message.findMany({ where: { direction: 'IN', id: { gt: since } }, orderBy: { id: 'asc' }, take: 20, include: { customer: true, order: { include: { lines: true } } } })
  return msgs.map(describe)
}
export async function vapid() {
  const s = await getSettings(); let pub = s['push.vapidPub'], priv = s['push.vapidPriv']
  if (!pub || !priv) { const k = webpush.generateVAPIDKeys(); pub = k.publicKey; priv = k.privateKey; await setSetting('push.vapidPub', pub); await setSetting('push.vapidPriv', priv) }
  return { pub, priv }
}
/** Stuur web-push naar alle kantoor-abonnementen; verlopen abonnementen (404/410) worden opgeruimd */
export async function sendPush(item: { title: string; key: string }) {
  const subs = await prisma.pushSub.findMany(); if (!subs.length) return 0
  const v = await vapid(), site = String(useRuntimeConfig().public.siteUrl || 'https://freshchoi.kantex.nl'); let n = 0
  for (const s of subs) {
    try { await webpush.sendNotification({ endpoint: s.endpoint, keys: { p256dh: s.p256dh, auth: s.auth } }, JSON.stringify({ title: 'Freshchoi OS', body: item.title, url: `/inbox?c=${item.key}` }), { vapidDetails: { subject: site.startsWith('http') ? site : 'mailto:projecten@kantex.nl', publicKey: v.pub, privateKey: v.priv }, TTL: 3600 }); n++ }
    catch (e: any) { if ([404, 410].includes(e?.statusCode)) await prisma.pushSub.delete({ where: { id: s.id } }).catch(() => {}) }
  }
  return n
}
