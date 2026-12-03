import { randomBytes } from 'node:crypto'
import { prisma } from './db'
import { getSettings } from './settings'
import { dagLang } from '../../shared/utils/dates'

export const fill = (tpl: string, v: Record<string, string>) => tpl.replace(/\{(\w+)\}/g, (_, k) => v[k] ?? '')
export const newStopToken = () => randomBytes(16).toString('hex')
export const siteUrl = () => String(useRuntimeConfig().public.siteUrl || '').replace(/\/+$/, '')

export async function stopVars(stopId: number) {
  const s = await prisma.stop.findUnique({ where: { id: stopId }, include: { order: { include: { customer: true } } } as any }) as any
  const site = siteUrl()
  return { s, v: { klant: s.order.customer?.name ?? 'klant', order: `VO-${s.order.number}`, dag: dagLang(s.order.deliveryDate), van: s.etaFrom, tot: s.etaTo, link: `${site}/t/${s.token}`, pakbon: `${site}/api/t/${s.token}/pakbon` } }
}
/** Verstuurt een sjabloonbericht naar de klant van de stop, in thread + logboek. */
export async function sendStopMessage(stopId: number, key: 'moment' | 'onderweg' | 'bijna' | 'afgeleverd', actor = 'systeem') {
  const { s, v } = await stopVars(stopId), text = fill((await getSettings())[`msg.${key}`] || '', v)
  const r = await notifyCustomer(s.orderId, s.order.customerId, text, `Freshchoi levering ${v.order}`)
  await logEvent(s.orderId, `Bezorgbericht (${key}): ${(r as any)?.note ?? ''}`, 'LEVERING')
  return { text, note: (r as any)?.note ?? '' }
}
/** Zet statussen van alle stops van een rit consistent: eerstvolgende open stop = BIJNA wanneer rit actief. */
export async function advance(routeId: number, actor: string) {
  const stops = await prisma.stop.findMany({ where: { routeId }, orderBy: { seq: 'asc' } })
  const next = stops.find(s => !['AFGELEVERD', 'PROBLEEM'].includes(s.status))
  for (const s of stops) if (!['AFGELEVERD', 'PROBLEEM'].includes(s.status)) {
    const want = s.id === next?.id && stops.some(x => x.status === 'AFGELEVERD' || x.status === 'PROBLEEM') ? 'BIJNA' : 'ONDERWEG'
    if (s.status !== want) { await prisma.stop.update({ where: { id: s.id }, data: { status: want } }); if (want === 'BIJNA') await sendStopMessage(s.id, 'bijna', actor) }
  }
  if (!next) await prisma.route.update({ where: { id: routeId }, data: { status: 'KLAAR' } })
}
