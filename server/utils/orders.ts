import { prisma } from './db'
import { getParser } from './parser'
import { dagLang, ymd } from '../../shared/utils/dates'
import { aiStatus, aiComplete, parseJson } from './ai'

export const orderInclude = {
  customer: true,
  lines: { include: { product: true }, orderBy: { product: { location: 'asc' as const } } },
  events: { orderBy: { at: 'asc' as const } },
  invoice: true,
  messages: { orderBy: { receivedAt: 'asc' as const } }
}

export async function nextNumber() {
  const m = await prisma.order.aggregate({ _max: { number: true } })
  return (m._max.number ?? 1000) + 1
}
function currentActor() { try { return (useEvent().context.user as { name?: string } | undefined)?.name ?? '' } catch { return '' } }
export const logEvent = (orderId: number, text: string, kind = 'INFO', at?: Date) =>
  prisma.orderEvent.create({ data: { orderId, text, kind, actor: currentActor(), ...(at ? { at } : {}) } })

export async function ingestMessage(o: { channel: 'WHATSAPP' | 'EMAIL'; text: string; fromName?: string; fromAddr?: string; subject?: string; receivedAt?: Date; ai?: boolean }) {
  const now = o.receivedAt ?? new Date()
  const [products, customers] = await Promise.all([prisma.product.findMany({ where: { archived: false } }), prisma.customer.findMany({ where: { archived: false } })])
  const past = await prisma.order.findMany({ where: { status: { not: 'NOG_BEVESTIGEN' }, customerId: { not: null } }, orderBy: { deliveryDate: 'desc' }, include: { lines: true } })
  const parsed = await getParser().parse({ text: o.text, fromName: o.fromName, fromAddr: o.fromAddr, now }, {
    products, customers, lastOrders: cid => past.filter(p => p.customerId === cid)
  })
  if (o.ai !== false) { const ai = await aiParseOrder(o.text, products, now); if (ai) { const have = new Set((ai.lines as any[]).map(l => l.productId)); parsed.lines = [...(ai.lines as any[]), ...parsed.lines.filter(l => l.uncertain && !have.has(l.productId))]; if (ai.deliveryDate) parsed.deliveryDate = ai.deliveryDate; parsed.notes.push('AI-herkenning (Hermes) gebruikt') } }
  const number = await nextNumber()
  const order = await prisma.order.create({
    data: {
      number, customerId: parsed.customerId, deliveryDate: parsed.deliveryDate, channel: o.channel, status: 'NOG_BEVESTIGEN', createdAt: now,
      lines: { create: parsed.lines.map(l => ({ productId: l.productId, qty: l.qty, uncertain: l.uncertain, hint: l.hint })) }
    }
  })
  await logEvent(order.id, `Bericht ontvangen via ${o.channel === 'WHATSAPP' ? 'WhatsApp' : 'e-mail'}`, 'INFO', now)
  await logEvent(order.id, `Herkenning (regelparser): conceptorder voor ${dagLang(parsed.deliveryDate)} (${parsed.confidence.toLowerCase()} zekerheid)`, 'INFO', now)
  const msg = await prisma.message.create({
    data: { channel: o.channel, direction: 'IN', fromName: o.fromName ?? '', fromAddr: o.fromAddr ?? '', subject: o.subject ?? '', body: o.text, receivedAt: now, customerId: parsed.customerId, orderId: order.id, status: 'NIEUW', parseNote: parsed.notes.join(' · ') }
  })
  return { order, message: msg, parsed }
}

export function replyText(o: { customerName: string; deliveryDate: string; lines: { qty: number; name: string; unit: string; uncertain: boolean; hint: string }[]; notes: string }) {
  const first = o.customerName ? o.customerName.split(' ').slice(0, 2).join(' ') : ''
  const hi = `Hoi${first ? ' ' + first : ''},`
  if (!o.lines.length) return `${hi}\n\nBedankt voor je bericht! Ik kon niet precies lezen wat je wilt bestellen. Kun je per product het aantal doorgeven (bijv. "5 doos Shanghai paksoi") en voor welke leverdag?\n\nGroet,\nFreshchoi`
  const list = o.lines.map(l => `• ${l.qty} × ${l.name} (${l.unit})`).join('\n')
  const unsure = o.lines.filter(l => l.uncertain)
  const q = unsure.length ? `Kun je vooral controleren of het aantal klopt bij: ${unsure.map(l => l.name).join(', ')}?` : 'Klopt dit zo?'
  return `${hi}\n\nIk heb je bestelling voor ${dagLang(o.deliveryDate)} genoteerd:\n${list}\n\n${q} Dan bevestig ik hem direct.\n\nGroet,\nFreshchoi`
}

export async function getOrder(id: number) {
  return prisma.order.findUnique({ where: { id }, include: orderInclude })
}
export async function priceMap(customerId: number | null | undefined) {
  if (!customerId) return new Map<number, number>()
  return new Map((await prisma.customerPrice.findMany({ where: { customerId } })).map(p => [p.productId, p.price]))
}
export const linePrice = (l: { productId: number; product: { price: number } }, pm: Map<number, number>) => pm.get(l.productId) ?? l.product.price
export const orderTotals = (lines: { productId: number; qty: number; picked: number; product: { price: number } }[], usePicked: boolean, pm: Map<number, number> = new Map()) =>
  lines.reduce((s, l) => s + (usePicked ? l.picked : l.qty) * linePrice(l, pm), 0)

export function flags(o: { customerId: number | null; lines: { uncertain: boolean }[]; messages?: { parseNote: string }[]; status: string }) {
  if (o.status !== 'NOG_BEVESTIGEN') return { unclear: false, check: false }
  const note = o.messages?.map(m => m.parseNote).join(' ') ?? ''
  return { unclear: !o.lines.length || !o.customerId || note.includes('Niet herkend'), check: o.lines.some(l => l.uncertain) }
}
export const todayYmd = () => ymd(new Date())

export async function shortages(fromDay: string) {
  const lines = await prisma.orderLine.findMany({
    where: { state: { in: ['OPEN', 'GESCAND'] }, order: { deliveryDate: { gte: fromDay }, status: { in: ['NOG_BEVESTIGEN', 'BEVESTIGD', 'WORDT_GEPICKT'] } }, product: { archived: false } },
    include: { product: true }
  })
  const m = new Map<number, { product: typeof lines[0]['product']; demand: number }>()
  for (const l of lines) { const e = m.get(l.productId) ?? { product: l.product, demand: 0 }; e.demand += l.qty; m.set(l.productId, e) }
  return [...m.values()].filter(e => e.demand > e.product.stock).map(e => ({ productId: e.product.id, name: e.product.name, demand: e.demand, stock: e.product.stock, short: e.demand - e.product.stock, location: e.product.location }))
}
export function pickProgress(lines: { state: string }[]) { return { done: lines.filter(l => l.state === 'GEPAKT' || l.state === 'TEKORT').length, total: lines.length } }
export async function summarize(o: Awaited<ReturnType<typeof getOrder>>) {
  if (!o) return null
  const pp = pickProgress(o.lines)
  return { ...o, progress: pp, ...flags(o), total: orderTotals(o.lines, o.status === 'GECONTROLEERD' || o.status === 'BON_AANGEMAAKT', await priceMap(o.customerId)), colli: o.lines.reduce((s, l) => s + l.qty, 0) }
}

/** Legt bericht in de klantthread vast en verstuurt het: WhatsApp (Evolution sendText) als gekoppeld, anders e-mail; status wordt eerlijk opgeslagen. */
export async function notifyCustomer(orderId: number | null, customerId: number | null, text: string, subject = 'Freshchoi', opts: { byAi?: boolean } = {}) {
  let waId = ''
  const c = customerId ? await prisma.customer.findUnique({ where: { id: customerId } }) : null
  const wantMail = c?.channel === 'EMAIL'
  let channel: 'WHATSAPP' | 'EMAIL' = wantMail ? 'EMAIL' : 'WHATSAPP', ok = false, note = ''
  if (!c) note = 'niet verzonden – geen klant gekoppeld'
  else {
    const mailOk = async () => { try { return await sendPlainMail(c.email, subject, text) } catch { return false } }
    if (wantMail) { ok = await mailOk(); note = ok ? 'verzonden per e-mail' : 'niet verzonden – e-mail niet ingesteld of geen geldig adres' }
    else {
      const w = await sendWhatsAppDetailed(c.phone, text)
      if (w.ok) { ok = true; waId = w.id || ''; note = 'verzonden via WhatsApp' }
      else if (await mailOk()) { ok = true; channel = 'EMAIL'; note = `verzonden per e-mail (${w.reason})` }
      else note = `niet verzonden – ${w.reason}`
    }
  }
  const m = await prisma.message.create({ data: { channel, direction: 'OUT', fromName: 'Freshchoi', customerId, orderId, subject: channel === 'EMAIL' ? subject : '', body: text, status: 'VERWERKT', parseNote: note, sendStatus: ok ? 'VERZONDEN' : 'NIET_VERZONDEN', sendNote: note, waId, byAi: !!opts.byAi, deliveryState: ok && waId ? 'SENT' : '' } })
  if (orderId) await logEvent(orderId, `Bericht aan klant (${subject}): ${note}`, ok ? 'INFO' : 'FOUT')
  return m
}

/** Strikte validatie van AI-uitvoer; null bij fout/timeout (dan blijft de regelparser). */
export async function aiParseOrder(text: string, products: { id: number; name: string; synonyms: string }[], now: Date) {
  const st = await aiStatus().catch(() => null); if (!st?.intake) return null
  try {
    const out = await aiComplete('Je zet een bestelbericht van een klant van een Aziatische groentegroothandel om naar JSON. Antwoord ALLEEN met JSON {"deliveryDate":"YYYY-MM-DD"|null,"lines":[{"product":"exacte naam uit de lijst","qty":getal}]}. Gebruik alleen producten uit de lijst. Vandaag is ' + ymd(now) + '.', `Producten: ${products.map(p => p.name + (p.synonyms ? ` (${p.synonyms})` : '')).join('; ')}\n\nBericht:\n${text}`)
    const j = parseJson(out); if (!Array.isArray(j.lines)) return null
    const lines = j.lines.map((l: any) => { const p = products.find(x => x.name.toLowerCase() === String(l?.product).toLowerCase()); const q = Math.round(Number(l?.qty)); return p && q > 0 && q < 1000 ? { productId: p.id, qty: q, uncertain: false, hint: '' } : null }).filter(Boolean)
    if (!lines.length) return null
    return { lines, deliveryDate: /^\d{4}-\d{2}-\d{2}$/.test(j.deliveryDate || '') ? (j.deliveryDate as string) : null }
  } catch { return null }
}
/** Op de achtergrond: vervang regels van een nog niet bevestigde order door AI-resultaat. */
export async function aiRefineOrder(orderId: number, text: string) {
  const o = await prisma.order.findUnique({ where: { id: orderId } }); if (!o || o.status !== 'NOG_BEVESTIGEN') return
  const products = await prisma.product.findMany({ where: { archived: false } }); const ai = await aiParseOrder(text, products, new Date()); if (!ai) return
  await prisma.orderLine.deleteMany({ where: { orderId } }); await prisma.orderLine.createMany({ data: ai.lines.map((l: any) => ({ ...l, orderId })) })
  if (ai.deliveryDate) await prisma.order.update({ where: { id: orderId }, data: { deliveryDate: ai.deliveryDate } })
  await logEvent(orderId, 'AI-herkenning (Hermes) heeft het concept verfijnd')
}
