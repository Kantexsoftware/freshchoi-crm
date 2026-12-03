// AI-antwoorden in de klantchat. Grounding: alleen data van DEZE klant (server-side context), strikte JSON-validatie.
import { aiComplete, aiStatus, parseJson } from './ai'
import { getSettings } from './settings'
import { replyText, notifyCustomer, priceMap } from './orders'

export type Intent = 'ORDER' | 'QUESTION' | 'CHANGE' | 'COMPLAINT' | 'OTHER'
export interface AiReply { reply: string; intent: Intent; confidence: number; needsHuman: boolean; reason: string }

export function validateReply(raw: any): AiReply | null {
  if (!raw || typeof raw.reply !== 'string' || !raw.reply.trim()) return null
  const intent = (['ORDER', 'QUESTION', 'CHANGE', 'COMPLAINT', 'OTHER'] as const).includes(raw.intent) ? raw.intent : 'OTHER'
  const c = Number(raw.confidence); return { reply: raw.reply.trim().slice(0, 1200), intent, confidence: Number.isFinite(c) ? Math.max(0, Math.min(1, c)) : 0, needsHuman: !!raw.needsHuman || intent === 'COMPLAINT', reason: String(raw.reason || '').slice(0, 200) }
}
/** Bouwt context met UITSLUITEND data van deze klant (tools: orders, prijzen, assortiment, leverinfo) */
export async function customerContext(customerId: number) {
  const s = await getSettings(), pm = await priceMap(customerId)
  const [c, orders, products, thread] = await Promise.all([
    prisma.customer.findUnique({ where: { id: customerId } }),
    prisma.order.findMany({ where: { customerId }, orderBy: { id: 'desc' }, take: 6, include: { lines: { include: { product: true } }, stop: { include: { route: true } } } }),
    prisma.product.findMany({ where: { archived: false }, orderBy: { name: 'asc' } }),
    prisma.message.findMany({ where: { customerId }, orderBy: { receivedAt: 'desc' }, take: 8 })])
  return {
    klant: c?.name, contact: c?.contact,
    leverdagen: s['delivery.days'], besteltijd_cutoff: s['delivery.cutoff'], besteltijden: s['ai.orderHours'],
    bestellingen: orders.map(o => ({ nummer: `VO-${o.number}`, leverdag: o.deliveryDate, status: o.status, levering: o.stop ? { status: o.stop.status, eta: o.stop.etaFrom ? `${o.stop.etaFrom}-${o.stop.etaTo}` : '' } : null, regels: o.lines.map(l => `${l.qty} ${l.product.unit} ${l.product.name}${l.uncertain ? ' (onzeker)' : ''}`) })),
    assortiment_en_prijzen_excl_btw: products.map(p => ({ naam: p.name, eenheid: p.unit, prijs: pm.get(p.id) ?? p.price, herkomst: p.origin === 'EIGEN' ? 'eigen productie' : `import ${p.country}`, voorraad: p.stock > 0 ? 'op voorraad' : 'tijdelijk uitverkocht' })),
    laatste_berichten: thread.reverse().map(m => `${m.direction === 'IN' ? 'klant' : 'Freshchoi'}: ${m.body.slice(0, 200)}`)
  }
}
const SYSTEM = `Je bent de assistent van Freshchoi, een Aziatische groentegroothandel. Je beantwoordt berichten van EEN klant via WhatsApp, in het Nederlands, kort, vriendelijk, zonder verzinsels. Gebruik UITSLUITEND de meegegeven context van deze klant. Weet je iets niet zeker, of gaat het om een klacht, schade, korting, betaling of iets gevoeligs: zet needsHuman=true en schrijf een nette tussenreactie. Een wijziging van een bestaande bestelling is intent CHANGE (stel voor, bevestig niet zelf). Antwoord ALLEEN met JSON: {"reply":"tekst","intent":"ORDER|QUESTION|CHANGE|COMPLAINT|OTHER","confidence":0..1,"needsHuman":bool,"reason":"korte reden"}`
export async function aiAnswer(customerId: number, incoming: string, orderDraft?: string): Promise<AiReply | null> {
  const st = await aiStatus().catch(() => null); if (!st?.configured) return null
  try {
    const ctx = await customerContext(customerId)
    const out = await aiComplete(SYSTEM, `Context (JSON):\n${JSON.stringify(ctx)}\n\n${orderDraft ? `Het systeem heeft uit het bericht dit conceptorder herkend:\n${orderDraft}\n(Gebruik dit voor je bevestigingsvraag; intent ORDER.)\n\n` : ''}Nieuw bericht van de klant:\n"""${incoming.slice(0, 1500)}"""`)
    return validateReply(parseJson(out))
  } catch { return null }
}
const inHours = (range: string, now = new Date()) => { const m = String(range).match(/^(\d{2}:\d{2})-(\d{2}:\d{2})$/); if (!m) return true; const hm = `${String(now.getHours()).padStart(2, '0')}:${String(now.getMinutes()).padStart(2, '0')}`; return hm >= m[1]! && hm <= m[2]! }

/** Entry: na binnenkomst van een klantbericht. Maakt concept (aiDraft) of verstuurt automatisch als alle voorwaarden kloppen. */
export async function handleIncoming(customerId: number | null, messageId: number) {
  if (!customerId) return { action: 'none' as const }
  const [c, m, s] = await Promise.all([prisma.customer.findUnique({ where: { id: customerId } }), prisma.message.findUnique({ where: { id: messageId }, include: { order: { include: { lines: { include: { product: true } } } } } }), getSettings()])
  if (!c || !m) return { action: 'none' as const }
  const mode = c.aiMode || (s['ai.autoReply'] === 'AUTO' ? 'AUTO' : 'CONCEPT')
  if (mode === 'MANUAL') return { action: 'manual' as const }
  const o = m.order, lines = o?.lines ?? []
  const draftTxt = lines.length ? replyText({ customerName: c.name, deliveryDate: o!.deliveryDate, notes: '', lines: lines.map(l => ({ qty: l.qty, name: l.product.name, unit: l.product.unit, uncertain: l.uncertain, hint: l.hint })) }) : ''
  let r = await aiAnswer(customerId, m.body, lines.length ? draftTxt : undefined)
  if (!r) { // geen AI: bij order de regel-gebaseerde bevestiging als concept, anders mens nodig
    if (lines.length) { await prisma.customer.update({ where: { id: customerId }, data: { aiDraft: draftTxt } }); return { action: 'draft' as const, reply: draftTxt } }
    await prisma.customer.update({ where: { id: customerId }, data: { needsHuman: true, humanReason: 'AI niet beschikbaar' } }); return { action: 'human' as const }
  }
  if (r.intent !== 'ORDER' && o && !lines.length) { await prisma.order.update({ where: { id: o.id }, data: { status: 'GEANNULEERD' } }); await logEvent(o.id, 'Geen bestelling herkend (vraag/opmerking): leeg concept geannuleerd') }
  if (r.needsHuman || r.intent === 'COMPLAINT') { await prisma.customer.update({ where: { id: customerId }, data: { needsHuman: true, humanReason: r.reason || 'Mens nodig', aiDraft: r.reply } }); return { action: 'human' as const, reply: r.reply } }
  const allMatched = r.intent !== 'ORDER' || (lines.length > 0 && lines.every(l => !l.uncertain))
  const recentAi = await prisma.message.count({ where: { customerId, byAi: true, direction: 'OUT', receivedAt: { gt: new Date(Date.now() - 3600_000) } } })
  const auto = mode === 'AUTO' && !c.isDemo && c.phone && ['ORDER', 'QUESTION'].includes(r.intent) && r.confidence >= (r.intent === 'ORDER' ? 0.85 : 0.8) && allMatched && inHours(s['ai.hours'] || '') && recentAi < Math.max(1, +(s['ai.maxPerHour'] || 6))
  if (auto) { const sent = await notifyCustomer(o?.id ?? null, customerId, r.reply, 'Freshchoi', { byAi: true }); await prisma.customer.update({ where: { id: customerId }, data: { aiDraft: '' } }); if (o) await logEvent(o.id, `AI-antwoord automatisch verstuurd (${sent.sendNote})`); return { action: 'sent' as const, reply: r.reply, message: sent } }
  await prisma.customer.update({ where: { id: customerId }, data: { aiDraft: r.reply, ...(mode === 'AUTO' && c.isDemo ? { humanReason: 'demo-klant: niet verzonden' } : {}) } }); return { action: 'draft' as const, reply: r.reply }
}
