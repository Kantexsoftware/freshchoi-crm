import { addDays, ymd, WEEKDAYS } from '../../shared/utils/dates'

export interface ParseProduct { id: number; name: string; synonyms: string }
export interface ParseCustomer { id: number; name: string; phone: string; email: string }
export interface ParseInput { text: string; fromName?: string; fromAddr?: string; now: Date }
export interface ParseContext {
  products: ParseProduct[]
  customers: ParseCustomer[]
  /** laatste orders (nieuwste eerst) van klant, alleen bevestigde */
  lastOrders: (customerId: number) => { lines: { productId: number; qty: number }[] }[]
}
export interface ParsedLine { productId: number; qty: number; uncertain: boolean; hint: string }
export interface ParsedOrder {
  customerId: number | null
  deliveryDate: string
  dateAssumed: boolean
  lines: ParsedLine[]
  unmatched: string[]
  repeat: boolean
  confidence: 'HOOG' | 'MIDDEL' | 'LAAG'
  notes: string[]
}
/** Pluggable interface: vervang RuleParser later door een LLM-implementatie met dezelfde signatuur. */
export interface OrderParser { name: string; parse(input: ParseInput, ctx: ParseContext): Promise<ParsedOrder> | ParsedOrder }

const norm = (s: string) => s.toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/[^a-z0-9\s,.;:\n\/+@-]/g, ' ')
const strip = (s: string) => s.replace(/[\s-]/g, '')
function lev(a: string, b: string) {
  const m = a.length, n = b.length
  const d = Array.from({ length: m + 1 }, (_, i) => [i, ...Array(n).fill(0)])
  for (let j = 0; j <= n; j++) d[0][j] = j
  for (let i = 1; i <= m; i++) for (let j = 1; j <= n; j++)
    d[i][j] = Math.min(d[i - 1][j] + 1, d[i][j - 1] + 1, d[i - 1][j - 1] + (a[i - 1] === b[j - 1] ? 0 : 1))
  return d[m][n]
}
const FILL = new Set(['graag', 'hoi', 'hallo', 'goedemorgen', 'goedemiddag', 'goedenavond', 'ik', 'wil', 'willen', 'bestellen', 'bestel', 'van', 'de', 'het', 'een', 'extra', 'voor', 'mijn', 'alvast', 'wat', 'dozen', 'doos', 'kisten', 'kist', 'kg', 'colli', 'stuks', 'stuk', 'bakken', 'bak', 'x', 'en', 'ook', 'nog', 'deze', 'week', 'bij', 'dank', 'groet', 'groeten', 'alvast', 'bedankt', 'tim', 'jij', 'je', 'jullie', 'we', 'wij', 'nodig', 'hebben', 'hebben', 'mag', 'ik', 'm', 'a', 'u'])
const MONTH_NAMES = ['januari', 'februari', 'maart', 'april', 'mei', 'juni', 'juli', 'augustus', 'september', 'oktober', 'november', 'december']

export function parseDate(t: string, now: Date): { date: string; assumed: boolean; rest: string } {
  const today = ymd(now)
  let rest = t
  const cut = (re: RegExp) => { rest = rest.replace(re, ' ') }
  if (/\bovermorgen\b/.test(t)) { cut(/\bovermorgen\b/); return { date: addDays(today, 2), assumed: false, rest } }
  if (/\bmorgen\b/.test(t)) { cut(/\bmorgen\b/); return { date: addDays(today, 1), assumed: false, rest } }
  if (/\bvandaag\b/.test(t)) { cut(/\bvandaag\b/); return { date: today, assumed: false, rest } }
  const m1 = t.match(/\b(\d{1,2})\s*(januari|februari|maart|april|mei|juni|juli|augustus|september|oktober|november|december)\b(?:\s*(\d{4}))?/)
  if (m1) { rest = t.replace(m1[0], ' ')
    const y = m1[3] ? +m1[3] : now.getFullYear(); let d = new Date(y, MONTH_NAMES.indexOf(m1[2]), +m1[1])
    if (!m1[3] && ymd(d) < today) d = new Date(y + 1, d.getMonth(), d.getDate())
    return { date: ymd(d), assumed: false, rest } }
  const m2 = t.match(/\b(\d{1,2})[-\/](\d{1,2})(?:[-\/](\d{2,4}))?\b/)
  if (m2 && +m2[2] >= 1 && +m2[2] <= 12) {
    rest = t.replace(m2[0], ' ')
    let y = m2[3] ? +m2[3] : now.getFullYear(); if (y < 100) y += 2000
    let d = new Date(y, +m2[2] - 1, +m2[1])
    if (!m2[3] && ymd(d) < today) d = new Date(y + 1, d.getMonth(), d.getDate())
    return { date: ymd(d), assumed: false, rest } }
  const wd = t.match(/\b(maandag|dinsdag|woensdag|donderdag|vrijdag|zaterdag|zondag)\b/)
  if (wd) {
    rest = t.replace(wd[0], ' ')
    const target = WEEKDAYS.indexOf(wd[1]); let n = (target - now.getDay() + 7) % 7; if (n === 0) n = 7
    return { date: addDays(today, n), assumed: false, rest } }
  return { date: addDays(today, 1), assumed: true, rest }
}

function matchProduct(left: string, products: ParseProduct[]) {
  const words = left.split(/\s+/).filter(w => w && !FILL.has(w))
  if (!words.length) return null
  const cands = new Set<string>([strip(words.join(' '))])
  for (let i = 0; i < words.length; i++) for (let l = 1; l <= 3 && i + l <= words.length; l++) cands.add(strip(words.slice(i, i + l).join(' ')))
  let best: { p: ParseProduct; score: number; len: number } | null = null
  for (const p of products) {
    const terms = [p.name, ...p.synonyms.split(',')].map(x => strip(norm(x))).filter(x => x.length >= 3)
    for (const term of terms) for (const c of cands) {
      if (c.length < 3) continue
      let score: number
      if (c === term) score = 0
      else if (term.length >= 4 && c.includes(term)) score = 0.02
      else score = lev(c, term) / Math.max(c.length, term.length)
      if (!best || score < best.score - 1e-9 || (Math.abs(score - best.score) < 1e-9 && term.length > best.len)) best = { p, score, len: term.length }
    }
  }
  return best && best.score <= 0.34 ? best : null
}

export const ruleParser: OrderParser = {
  name: 'rules-v1',
  parse(input, ctx) {
    const raw = input.text
    const t0 = norm(raw)
    const notes: string[] = []
    // klant herkennen
    let customerId: number | null = null
    const digits = (s: string) => s.replace(/\D/g, '').slice(-9)
    const addr = (input.fromAddr || '').toLowerCase()
    for (const c of ctx.customers) {
      if (addr && ((c.phone && digits(c.phone) && digits(c.phone) === digits(addr) && digits(addr).length >= 6) || (c.email && c.email.toLowerCase() === addr))) { customerId = c.id; notes.push(`Klant herkend op ${addr.includes('@') ? 'e-mailadres' : 'telefoonnummer'}`); break }
    }
    if (!customerId) {
      const hay = norm(`${input.fromName || ''} ${raw}`)
      const hit = ctx.customers.find(c => hay.includes(norm(c.name)))
      if (hit) { customerId = hit.id; notes.push('Klant herkend op naam (controleer)') }
      else notes.push('Klant niet herkend – kies klant handmatig')
    }
    const dt = parseDate(t0, input.now)
    if (dt.assumed) notes.push('Leverdag niet genoemd – morgen aangenomen')
    const repeatRe = /zoals altijd|zoals gewoonlijk|zoals vanouds|als altijd|zelfde als (?:de )?(?:vorige|laatste)|als (?:de )?vorige (?:week|keer)|net als (?:vorige|altijd)|het gebruikelijke|de gebruikelijke|standaard bestelling|vaste bestelling/
    const repeat = repeatRe.test(dt.rest)
    let t = dt.rest.replace(repeatRe, ' ').replace(/(\d)\s*x\b/g, '$1 ')
    const lines = new Map<number, ParsedLine>()
    const unmatched: string[] = []
    const hist = customerId ? ctx.lastOrders(customerId).slice(0, 4) : []
    const typical = (pid: number) => { const q = hist.flatMap(o => o.lines.filter(l => l.productId === pid).map(l => l.qty)); return q.length ? Math.round(q.reduce((a, b) => a + b, 0) / q.length) : 0 }
    if (repeat) {
      if (!hist.length) notes.push('Zoals altijd, maar geen eerdere orders gevonden')
      else {
        const agg = new Map<number, number[]>()
        for (const o of hist) for (const l of o.lines) agg.set(l.productId, [...(agg.get(l.productId) || []), l.qty])
        for (const [pid, qs] of agg) if (qs.length >= 2 || hist.length === 1) {
          const avg = Math.round(qs.reduce((a, b) => a + b, 0) / qs.length)
          lines.set(pid, { productId: pid, qty: avg, uncertain: true, hint: `Controleer aantal – voorstel o.b.v. laatste ${hist.length} orders (${qs.length}× besteld, gem. ${avg})` })
        }
        notes.push(`'Zoals altijd' → voorstel uit laatste ${hist.length} orders`)
      }
    }
    const segs = t.split(/[\n;,]+|\s+en\s+|\s\+\s/).map(s => s.trim()).filter(Boolean)
    const items: { qty: number; left: string; seg: string }[] = []
    for (const seg of segs) {
      const nums = [...seg.matchAll(/\d+/g)]
      if (!nums.length) { if (matchProduct(seg.replace(/\./g, ' '), ctx.products)) unmatched.push(seg); continue }
      if (nums.length === 1) items.push({ qty: +nums[0][0], left: seg.replace(/\d+/, ' ').replace(/[.:]/g, ' '), seg })
      else for (const m of seg.matchAll(/(\d+)\s*([a-z][a-z\s-]*?)(?=\s*\d|$)/g)) items.push({ qty: +m[1], left: m[2], seg: m[0] })
    }
    for (const it of items) {
      const left = it.left.split(/\s+/).filter(w => !FILL.has(w)).join(' ')
      const m = matchProduct(left, ctx.products)
      if (!m) { if (left.trim()) unmatched.push(it.seg.trim()); continue }
      let qty = it.qty
      const isExtra = /\bextra\b/.test(it.left)
      const prev = lines.get(m.p.id)
      let uncertain = m.score > 0.2, hint = m.score > 0.2 ? `Productnaam niet zeker ('${left}')` : ''
      if (prev && isExtra) { qty = prev.qty + qty; uncertain = true; hint = 'Controleer aantal – extra bovenop voorstel' }
      const ty = typical(m.p.id)
      if (!uncertain && ((ty && qty > ty * 2.5) || qty > 40)) { uncertain = true; hint = `Controleer aantal – ongebruikelijk veel${ty ? ` (meestal ${ty})` : ''}` }
      lines.set(m.p.id, { productId: m.p.id, qty, uncertain, hint })
    }
    if (unmatched.length) notes.push(`Niet herkend: ${unmatched.join(' | ')}`)
    if (!lines.size && !unmatched.length) notes.push('Geen producten of aantallen gevonden')
    const arr = [...lines.values()]
    const confidence = !arr.length || !customerId || unmatched.length ? 'LAAG' : arr.some(l => l.uncertain) || dt.assumed ? 'MIDDEL' : 'HOOG'
    return { customerId, deliveryDate: dt.date, dateAssumed: dt.assumed, lines: arr, unmatched, repeat, confidence, notes }
  }
}
export function getParser(): OrderParser {
  // PARSER=llm → hier later een LLM-implementatie (zelfde OrderParser-interface) koppelen.
  return ruleParser
}
