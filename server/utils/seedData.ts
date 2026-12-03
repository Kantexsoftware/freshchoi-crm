import { prisma } from './db'
import { ingestMessage, logEvent, nextNumber } from './orders'
import { addDays, dagLang, todayStr } from '../../shared/utils/dates'

const PRODUCTS: [string, string, 'EIGEN' | 'IMPORT', string, string, number, string, number, number][] = [
  ['Shanghai paksoi', 'shanghai pak choi,sjanghai paksoi,shanghai pak soi,groene paksoi', 'EIGEN', 'Nederland', 'doos (5 kg)', 14.5, 'K-02-04', 80, 20],
  ['Mini-paksoi', 'mini paksoi,baby paksoi,minipaksoi', 'EIGEN', 'Nederland', 'doos (5 kg)', 16, 'K-02-05', 60, 15],
  ['Choi sum', 'choisam,choi sam,choy sum,choisum,caixin', 'IMPORT', 'Thailand', 'doos (5 kg)', 18.5, 'K-01-02', 70, 20],
  ['Kai lan', 'kailan,kai-lan,gai lan,chinese broccoli', 'IMPORT', 'Thailand', 'doos (5 kg)', 21, 'K-02-02', 12, 20],
  ['Ongchoi', 'ong choy,waterspinazie,kangkong,morning glory', 'IMPORT', 'Vietnam', 'doos (5 kg)', 19, 'K-03-01', 45, 15],
  ['Tongho', 'tong ho,tung ho,chrysantenblad,garland chrysanthemum', 'IMPORT', 'Vietnam', 'doos (3 kg)', 17, 'K-03-03', 40, 12],
  ['Chinese kool', 'chinese cabbage,napa,wombok,napakool', 'IMPORT', 'Spanje', 'doos (10 kg)', 15.5, 'K-04-01', 90, 25],
  ['Soja bean sprout', 'sojascheuten,sojabonenspruit,soja scheuten,sojaspruiten', 'EIGEN', 'Nederland', 'krat (2 kg)', 6.5, 'K-05-02', 100, 30],
  ['Paksoi', 'pak choi,pakasi,pak soi,pakchoi,pakchoy', 'EIGEN', 'Nederland', 'doos (5 kg)', 13.5, 'K-02-03', 85, 25],
  ['Bok choy', 'bokchoy,bok-choy,chinese paksoi', 'EIGEN', 'Nederland', 'doos (5 kg)', 15, 'K-02-06', 55, 15],
  ['Gai choy', 'mosterdkool,gaichoy,mustard greens,gai choi', 'IMPORT', 'Spanje', 'doos (5 kg)', 16.5, 'K-01-04', 35, 10],
  ['Yu choy', 'youcai,yu choi,yuchoy', 'IMPORT', 'Thailand', 'doos (5 kg)', 20, 'K-01-05', 30, 10],
  ['Taugé', 'tauge,mungboonscheuten,mung bean sprouts,taugee', 'EIGEN', 'Nederland', 'krat (2 kg)', 5.5, 'K-05-01', 120, 30],
  ['Chinese bieslook', 'knoflookbieslook,gau choy,garlic chives,bieslook', 'EIGEN', 'Nederland', 'bak (1 kg)', 7.5, 'K-06-01', 50, 15],
  ['Lente-ui', 'lenteui,bosui,spring onion,lente ui', 'EIGEN', 'Nederland', 'doos (5 kg)', 12, 'K-06-02', 75, 20],
  ['Koriander', 'koriander bos,cilantro,djintan,korriander', 'EIGEN', 'Nederland', 'bak (1 kg)', 8.5, 'K-06-03', 60, 20],
  ['Thaise basilicum', 'thai basil,thaise basilicom,horapa,thaise basilicus', 'IMPORT', 'Thailand', 'bak (1 kg)', 11, 'K-07-01', 25, 10],
  ['Citroengras', 'lemongrass,sereh,citroen gras,citroengras', 'IMPORT', 'Thailand', 'doos (2 kg)', 13, 'K-07-02', 30, 10],
  ['Gember', 'ginger,djahe,verse gember', 'IMPORT', 'Peru', 'doos (5 kg)', 22, 'K-07-03', 40, 12],
  ['Chinese aubergine', 'aubergine chinees,lange aubergine,aubergine', 'IMPORT', 'Spanje', 'doos (5 kg)', 17.5, 'K-04-03', 38, 12]
]
// naam, plaats, kanaal, [productnaam, basisaantal][]
const CUSTOMERS: [string, string, 'WHATSAPP' | 'EMAIL', string, [string, number][]][] = [
  ['Toko Zuidplein', 'Rotterdam', 'WHATSAPP', 'Mevr. Lin', [['Shanghai paksoi', 10], ['Mini-paksoi', 6], ['Choi sum', 5], ['Kai lan', 4], ['Soja bean sprout', 6]]],
  ['Restaurant Lange Muur', 'Den Haag', 'EMAIL', 'Dhr. Chen', [['Bok choy', 6], ['Kai lan', 5], ['Gember', 3], ['Chinese bieslook', 4]]],
  ['Toko Blaak', 'Rotterdam', 'WHATSAPP', 'Ahmad', [['Paksoi', 12], ['Ongchoi', 5], ['Tongho', 4], ['Lente-ui', 5]]],
  ['Wok Centrum', 'Utrecht', 'EMAIL', 'Dhr. Wong', [['Chinese kool', 8], ['Paksoi', 8], ['Taugé', 10], ['Koriander', 3]]],
  ['Restaurant Jade', 'Amsterdam', 'EMAIL', 'Mevr. Jade Ho', [['Mini-paksoi', 5], ['Kai lan', 6], ['Choi sum', 4], ['Thaise basilicum', 3]]],
  ['Toko Kruiskade', 'Rotterdam', 'WHATSAPP', 'Nguyen', [['Ongchoi', 6], ['Tongho', 5], ['Citroengras', 3], ['Thaise basilicum', 2]]],
  ['Aziatische Supermarkt Delft', 'Delft', 'EMAIL', 'Inkoop', [['Shanghai paksoi', 14], ['Paksoi', 14], ['Chinese kool', 10], ['Kai lan', 6], ['Taugé', 12]]],
  ['Oriental Market Schiedam', 'Schiedam', 'WHATSAPP', 'Dhr. Lam', [['Bok choy', 8], ['Yu choy', 4], ['Gai choy', 4], ['Lente-ui', 6]]],
  ['Groothandel Oost-West', 'Breda', 'EMAIL', 'Inkoop', [['Chinese kool', 20], ['Paksoi', 18], ['Lente-ui', 10], ['Gember', 6], ['Soja bean sprout', 14]]],
  ['Supermarkt Delft', 'Delft', 'EMAIL', 'Afd. groente', [['Paksoi', 10], ['Chinese aubergine', 6], ['Koriander', 4]]],
  ['Toko Mei Li', 'Eindhoven', 'WHATSAPP', 'Mei Li', [['Shanghai paksoi', 6], ['Choi sum', 4], ['Taugé', 6]]],
  ['Restaurant Golden Dragon', 'Zoetermeer', 'EMAIL', 'Keuken', [['Bok choy', 5], ['Kai lan', 4], ['Citroengras', 2]]],
  ['Thai Orchid Restaurant', 'Haarlem', 'WHATSAPP', 'Dhr. Somchai', [['Thaise basilicum', 4], ['Citroengras', 4], ['Gember', 3], ['Koriander', 3]]],
  ['Saigon Kitchen', 'Rotterdam', 'WHATSAPP', 'Linh', [['Ongchoi', 4], ['Tongho', 3], ['Taugé', 8], ['Koriander', 4]]],
  ['Toko De Gouden Draak', 'Leiden', 'WHATSAPP', 'Mevr. Tan', [['Mini-paksoi', 4], ['Paksoi', 6], ['Chinese bieslook', 3]]],
  ['Sushi & Wok Express', 'Amersfoort', 'EMAIL', 'Dhr. Yamada', [['Shanghai paksoi', 4], ['Gember', 2], ['Lente-ui', 3]]],
  ['Pho Hanoi', 'Utrecht', 'WHATSAPP', 'Thao', [['Taugé', 10], ['Thaise basilicum', 3], ['Koriander', 5]]],
  ['Toko Sunny', 'Almere', 'WHATSAPP', 'Sunny Lee', [['Chinese kool', 6], ['Paksoi', 6], ['Soja bean sprout', 5]]],
  ['Catering Lotus', 'Gouda', 'EMAIL', 'Planning', [['Shanghai paksoi', 8], ['Bok choy', 6], ['Chinese aubergine', 4]]],
  ['Asian Fresh Market Dordrecht', 'Dordrecht', 'EMAIL', 'Inkoop', [['Choi sum', 8], ['Yu choy', 5], ['Gai choy', 5], ['Kai lan', 5]]],
  ['Toko Bamboe', 'Tilburg', 'WHATSAPP', 'Dhr. Bui', [['Tongho', 4], ['Ongchoi', 4], ['Lente-ui', 4]]],
  ['Restaurant Siam', 'Den Bosch', 'EMAIL', 'Chef', [['Thaise basilicum', 3], ['Citroengras', 3], ['Chinese aubergine', 4]]],
  ['Oriënt Supermarkt Zwolle', 'Zwolle', 'EMAIL', 'Inkoop', [['Chinese kool', 12], ['Paksoi', 10], ['Taugé', 8], ['Gember', 4]]],
  ['Toko Pasar Malam', 'Arnhem', 'WHATSAPP', 'Dewi', [['Ongchoi', 4], ['Tongho', 3], ['Citroengras', 3]]],
  ['Wokkerij Het Oosten', 'Groningen', 'EMAIL', 'Dhr. Zhou', [['Bok choy', 5], ['Choi sum', 4], ['Kai lan', 3]]]
]
function rng(seed: number) { return () => { seed |= 0; seed = (seed + 0x6D2B79F5) | 0; let t = Math.imul(seed ^ (seed >>> 15), 1 | seed); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296 } }

export async function resetDemo() {
  await prisma.session.deleteMany({ where: { user: { role: 'KLANT' } } }); await prisma.user.deleteMany({ where: { role: 'KLANT' } })
  for (const m of ['invoice', 'orderEvent', 'orderLine', 'message', 'order', 'stockMove', 'customer', 'product'] as const) await (prisma[m] as any).deleteMany()
  const r = rng(42)
  const prod: Record<string, number> = {}
  const prodRows: Record<string, { price: number; id: number }> = {}
  let i = 0
  for (const [name, syn, origin, country, unit, price, loc, stock, min] of PRODUCTS) {
    i++
    const p = await prisma.product.create({ data: { name, synonyms: syn, origin, country, unit, price, location: loc, stock, minStock: min, barcode: `8718400${String(i).padStart(3, '0')}${(i * 7) % 10}`, sku: `FC-${String(i).padStart(4, '0')}` } })
    prod[name] = p.id; prodRows[name] = { price, id: p.id }
  }
  const cust: { id: number; name: string; ch: string; profile: [string, number][] }[] = []
  let ci = 0
  for (const [name, city, ch, contact, profile] of CUSTOMERS) {
    ci++
    const slug = name.toLowerCase().normalize('NFD').replace(/[^a-z]/g, '').slice(0, 14)
    const c = await prisma.customer.create({ data: { isDemo: true, name, city, channel: ch, contact, phone: `+3161234${String(ci).padStart(4, '0')}`, email: `inkoop@${slug}.example` } })
    cust.push({ id: c.id, name, ch, profile })
  }
  const today = todayStr()
  const vary = (b: number) => Math.max(1, b + Math.round((r() - 0.5) * 4))
  type St = 'NOG_BEVESTIGEN' | 'BEVESTIGD' | 'WORDT_GEPICKT' | 'GECONTROLEERD' | 'BON_AANGEMAAKT'
  let bon = 0
  async function mkOrder(ciIdx: number, date: string, status: St, opts: { partial?: number; short?: boolean; history?: boolean } = {}) {
    const c = cust[ciIdx]
    const number = await nextNumber()
    const at = new Date(`${addDays(date, -1)}T${String(8 + Math.floor(r() * 9)).padStart(2, '0')}:${String(Math.floor(r() * 60)).padStart(2, '0')}:00`)
    const items = c.profile.filter((_, k) => k < 2 || r() > 0.2)
    const lines = items.map(([n, b]) => ({ productId: prod[n], qty: vary(b), name: n }))
    const o = await prisma.order.create({ data: { number, customerId: c.id, deliveryDate: date, channel: c.ch, status, createdAt: at } })
    const done = status === 'GECONTROLEERD' || status === 'BON_AANGEMAAKT'
    let sub = 0, k = 0
    for (const l of lines) {
      let picked = 0, state = 'OPEN'
      if (done || (status === 'WORDT_GEPICKT' && k < (opts.partial ?? 1))) { picked = l.qty; state = 'GEPAKT'; if (opts.short && k === 0) { picked = Math.max(0, l.qty - 2); state = 'TEKORT' } }
      sub += picked * prodRows[l.name].price; k++
      await prisma.orderLine.create({ data: { orderId: o.id, productId: l.productId, qty: l.qty, picked, state } })
    }
    const ev = (t: string, kind = 'INFO', mins = 0) => logEvent(o.id, t, kind, new Date(at.getTime() + mins * 60000))
    if (c.ch === 'WHATSAPP' || c.ch === 'EMAIL') {
      const txt = `Goedemorgen, graag voor ${dagLang(date)}: ${lines.map(l => `${l.qty} ${l.name}`).join(', ')}. Groet, ${c.name}`
      await prisma.message.create({ data: { channel: c.ch, direction: 'IN', fromName: c.name, customerId: c.id, orderId: o.id, body: txt, receivedAt: at, status: 'VERWERKT', subject: c.ch === 'EMAIL' ? `Bestelling ${dagLang(date)}` : '' } })
      if (status !== 'NOG_BEVESTIGEN') await prisma.message.create({ data: { channel: c.ch, direction: 'OUT', fromName: 'Freshchoi', customerId: c.id, orderId: o.id, body: `Bedankt! Je bestelling VO-${number} voor ${dagLang(date)} is bevestigd.`, receivedAt: new Date(at.getTime() + 20 * 60000), status: 'VERWERKT' } })
    }
    await ev(`Order ontvangen via ${c.ch === 'WHATSAPP' ? 'WhatsApp' : 'e-mail'}`)
    if (status !== 'NOG_BEVESTIGEN') await ev('Order bevestigd door kantoor', 'INFO', 20)
    if (status === 'WORDT_GEPICKT' || done) await ev('Picken gestart', 'INFO', 600)
    if (opts.short) await ev('Tekort gemeld tijdens picken', 'FOUT', 640)
    if (done) await ev('Pallet gereed – gecontroleerd', 'INFO', 700)
    if (status === 'BON_AANGEMAAKT') {
      bon++
      await prisma.invoice.create({ data: { orderId: o.id, number: `BON-2026-${String(bon).padStart(4, '0')}`, wefactId: `WF-DEMO-${100200 + bon}`, subtotal: sub, createdAt: new Date(at.getTime() + 720 * 60000) } })
      await ev('Bon aangemaakt in WeFact (gesimuleerd)', 'INFO', 720)
    }
    return o
  }
  // historie (laatste 4 orders) voor eerste 8 klanten
  for (let w = 4; w >= 1; w--) for (let k = 0; k < 8; k++) await mkOrder(k, addDays(today, -7 * w), 'BON_AANGEMAAKT', { history: true })
  // gisteren: bon aangemaakt/gecontroleerd
  const plan: [number, string, St, any?][] = []
  const D = (n: number) => addDays(today, n)
  ;[0, 6, 8, 2, 10, 12, 14, 16].forEach((c, k) => plan.push([c, D(-1), k < 6 ? 'BON_AANGEMAAKT' : 'GECONTROLEERD', k === 3 ? { short: true } : {}]))
  // vandaag
  const todaySt: St[] = ['GECONTROLEERD', 'GECONTROLEERD', 'WORDT_GEPICKT', 'WORDT_GEPICKT', 'BEVESTIGD', 'BEVESTIGD', 'BEVESTIGD', 'BEVESTIGD', 'BEVESTIGD', 'BEVESTIGD']
  ;[1, 3, 0, 6, 2, 4, 5, 7, 9, 11].forEach((c, k) => plan.push([c, today, todaySt[k], k === 2 ? { partial: 2 } : k === 3 ? { partial: 1 } : {}]))
  // morgen + overmorgen
  const tm: St[] = ['BEVESTIGD', 'BEVESTIGD', 'BEVESTIGD', 'BEVESTIGD', 'BEVESTIGD', 'BEVESTIGD', 'BEVESTIGD']
  ;[8, 3, 20, 9, 19, 10, 21].forEach((c, k) => plan.push([c, D(1), tm[k]]))
  ;[1, 7, 22, 13, 18].forEach(c => plan.push([c, D(2), 'BEVESTIGD']))
  for (const [c, d, s, o] of plan) await mkOrder(c, d, s, o || {})
  // Kai lan-tekort: extra bevestigde order
  await mkOrder(19, today, 'BEVESTIGD')
  // inbox: 3 onbevestigde berichten (via echte parser)
  const now = new Date()
  const zp = (await prisma.customer.findFirst({ where: { name: 'Toko Zuidplein' } }))!
  const jd = (await prisma.customer.findFirst({ where: { name: 'Restaurant Jade' } }))!
  await ingestMessage({ channel: 'WHATSAPP', fromName: 'Toko Zuidplein', fromAddr: zp.phone, receivedAt: new Date(now.getTime() - 25 * 60000), text: 'Hoi Tim, voor morgen graag zoals altijd. En 5 doos choisam extra want het weekend wordt druk!' })
  await ingestMessage({ channel: 'EMAIL', fromName: 'Jade Ho', fromAddr: jd.email, subject: 'Bestelling zaterdag', receivedAt: new Date(now.getTime() - 70 * 60000), text: 'Goedemorgen,\nGraag voor zaterdag:\n8 doos pakasi\n4 krat tauge\n6 doos kailan\nGroet, Jade' })
  await ingestMessage({ channel: 'WHATSAPP', fromName: '+31 6 5550 0199', fromAddr: '+31655500199', receivedAt: new Date(now.getTime() - 10 * 60000), text: 'Doe maar wat we vorige keer hadden maar dan wat meer van dat groene spul voor vrijdag' })
}
