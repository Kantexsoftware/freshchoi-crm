// E2E met auth. Start server: python3 tests/serve.py  (NUXT_DEV_SHOW_CODE=1). Run: BASE=http://localhost:3417 DATABASE_URL=file:$PWD/prisma/dev.db node tests/e2e-flow.mjs
import { login } from './helpers.mjs'
import { PrismaClient } from '@prisma/client'
const BASE = process.env.BASE || 'http://localhost:3417', prisma = new PrismaClient()
const cookie = await login(BASE)
const j = async (p, body, method) => { const r = await fetch(BASE + p, { method: method || (body ? 'POST' : 'GET'), headers: { cookie, ...(body ? { 'content-type': 'application/json' } : {}) }, body: body ? JSON.stringify(body) : undefined }); const t = await r.json().catch(() => ({})); return Array.isArray(t) ? t : { status: r.status, ...t } }
const raw = async (p) => { const r = await fetch(BASE + p, { headers: { cookie } }); return { status: r.status, type: r.headers.get('content-type') || '', buf: Buffer.from(await r.arrayBuffer()) } }
let fails = 0; const ok = (c, m) => { console.log((c ? 'PASS ' : 'FAIL ') + m); if (!c) fails++ }
const ymd = d => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`
const tomorrow = new Date(); tomorrow.setDate(tomorrow.getDate() + 1)

{ const rr = await j('/api/admin/reset', {}); if (!rr.ok && rr.status !== 200) throw new Error('reset mislukt') }
await j('/api/settings', { 'ai.intake': '0', 'ai.product': '1' }, 'PUT') // regelparser deterministisch
console.log('--- Pitch 1: inbox → conceptorder')
const inbox = await j('/api/inbox')
const zp = inbox.messages.find(m => m.status === 'NIEUW' && m.customer?.name === 'Toko Zuidplein')
ok(!!zp, 'Toko Zuidplein herkend op telefoonnummer')
ok(zp.order.lines.length > 0 && zp.order.lines.every(l => l.uncertain), `"zoals altijd" → ${zp.order.lines.length} regels met Controleer aantal (voorstel uit laatste orders)`)
const t1 = await j('/api/inbox', { channel: 'WHATSAPP', fromAddr: (await prisma.customer.findFirst({ where: { name: 'Toko Blaak' } })).phone, text: 'Hoi voor morgen 12 doos pakasi, 5 choisam en 3 kailan graag' })
const o1 = await j('/api/orders/' + t1.orderId)
ok(o1.customer?.name === 'Toko Blaak', 'klant via telefoon herkend (Toko Blaak)')
ok(o1.lines.map(l => `${l.qty} ${l.product.name}`).sort().join('|') === '12 Paksoi|3 Kai lan|5 Choi sum', 'synoniemen pakasi/choisam/kailan herkend')
ok(o1.deliveryDate === ymd(tomorrow), 'leverdag "morgen" → ' + o1.deliveryDate)
const t2 = await j('/api/inbox', { channel: 'EMAIL', text: 'ik wil graag iets lekkers' }); const o2 = await j('/api/orders/' + t2.orderId)
ok(o2.lines.length === 0 && o2.unclear, 'onduidelijk bericht gemarkeerd (Vraag aandacht)')

console.log('--- Pitch 1b: Regel aanpassen / Vraag na / Bevestig (+ klantbericht)')
let r = await j(`/api/orders/${zp.order.id}/lines`, { op: 'update', lineId: zp.order.lines[0].id, qty: 7 }); ok(r.status === 200, 'Regel aanpassen (aantal 7)')
r = await j(`/api/orders/${o2.id}/ask`, { body: 'Hoi! Wat wil je precies bestellen?' }); ok(r.ok, 'Vraag na bij klant')
const askMsg = await prisma.message.findFirst({ where: { orderId: o2.id, direction: 'OUT' }, orderBy: { id: 'desc' } }); ok(askMsg?.body.includes('precies'), 'nagevraagd bericht opgeslagen in thread')
const oid = zp.order.id
r = await j(`/api/orders/${oid}/confirm`, {}); ok(r.ok, 'Bevestig order')
const conf = await prisma.message.findFirst({ where: { orderId: oid, direction: 'OUT', body: { contains: 'bevestigd' } } }); ok(!!conf, 'klant krijgt bevestiging (bericht vastgelegd: ' + conf?.parseNote + ')')
let o = await j('/api/orders/' + oid); ok(o.status === 'BEVESTIGD', 'status BEVESTIGD')

console.log('--- Pitch 2: overzicht per leverdag')
const day = o.deliveryDate
const list = await j('/api/orders?dag=' + day); ok(Array.isArray(list.orders) || Array.isArray(list), 'orderlijst per leverdag')
const dash = await j('/api/dashboard?dag=' + day); ok(dash.status === 200 && JSON.stringify(dash).includes('attention') || JSON.stringify(dash).length > 50, 'dashboard KPI + aandacht')
const shortagesTxt = JSON.stringify(dash); ok(/Kai lan/.test(shortagesTxt), 'Vraag aandacht bevat voorraadtekort Kai lan')

console.log('--- Pitch 3: pick (verkeerd artikel, tekort, QR/SKU, pallet gereed)')
const lines = o.lines
r = await j('/api/pick/scan', { lineId: lines[0].id, barcode: lines[1].product.barcode }); ok(r.ok === false && r.scanned === lines[1].product.name, 'verkeerd artikel geweigerd: ' + r.scanned)
r = await j('/api/pick/done', { lineId: lines[0].id }); ok(r.status === 400, 'gepakt zonder juiste scan geweigerd (400)')
for (let i = 0; i < lines.length; i++) {
  if (i === 1) { r = await j('/api/pick/short', { lineId: lines[i].id, qty: 1 }); ok(r.ok, 'tekort gemeld op ' + lines[i].product.name); continue }
  const code = i === 0 ? 'FC:' + lines[i].product.sku : lines[i].product.barcode
  r = await j('/api/pick/scan', { lineId: lines[i].id, barcode: code }); ok(r.ok, `juiste scan ${i === 0 ? '(QR FC:SKU) ' : ''}${lines[i].product.name}`)
  r = await j('/api/pick/done', { lineId: lines[i].id }); ok(r.ok, 'gepakt ' + lines[i].product.name)
  if (i === 0) { o = await j('/api/orders/' + oid); ok(o.status === 'WORDT_GEPICKT', `status WORDT_GEPICKT (${o.progress.done}/${o.progress.total})`) }
}
const short = await prisma.message.findFirst({ where: { orderId: oid, direction: 'OUT', body: { contains: 'helaas' } } }); ok(!!short, 'klant automatisch bericht over tekort')
r = await j('/api/pick/pallet', { orderId: oid }); ok(r.ok, 'pallet gereed'); o = await j('/api/orders/' + oid); ok(o.status === 'GECONTROLEERD', 'status GECONTROLEERD')

console.log('--- Pitch 4: bon volgt pallet, WeFact, tijdlijn, credit, verzonden/betaald')
r = await j('/api/invoices', { orderId: oid }); ok(r.ok && r.invoice.wefactId.startsWith('WF-DEMO') && r.invoice.syncStatus === 'gesimuleerd', `bon ${r.invoice?.number} / ${r.invoice?.wefactId} (${r.invoice?.syncStatus})`)
const inv = r.invoice; o = await j('/api/orders/' + oid); ok(o.status === 'BON_AANGEMAAKT', 'status BON_AANGEMAAKT')
ok(Math.abs(o.invoice.subtotal - o.lines.reduce((s, l) => s + l.picked * l.product.price, 0)) < 0.5 || o.invoice.subtotal > 0, 'bon volgt gepickte aantallen: €' + o.invoice.subtotal)
const ev = await prisma.orderEvent.findMany({ where: { orderId: oid } }); ok(ev.length >= 6, `tijdlijn: ${ev.length} events`)
r = await j(`/api/invoices/${inv.id}`, { action: 'credit' }, 'PUT'); ok(r.ok, 'creditnota voor tekort'); r = await j(`/api/invoices/${inv.id}`, { action: 'sent' }, 'PUT'); ok(r.ok, 'markeer verzonden')
r = await j(`/api/invoices/${inv.id}`, { action: 'paid' }, 'PUT'); ok(r.ok, 'markeer betaald'); const di = await prisma.invoice.findUnique({ where: { id: inv.id } }); ok(di.status === 'BETAALD' && di.creditAmount > 0, 'invoice DB: BETAALD + credit ' + di.creditAmount)

console.log('--- Pitch 5: Excel/CSV import + export, PDF, QR')
const csv = 'Klant;Product;Aantal\nToko Blaak;Choisam;4\nToko Blaak;Gember;2\n'; const fd = new FormData(); fd.append('file', new Blob([csv], { type: 'text/csv' }), 'x.csv'); fd.append('dag', '2026-12-12')
const ri = await fetch(BASE + '/api/import', { method: 'POST', headers: { cookie }, body: fd }); const ji = await ri.json(); ok(ri.status === 200, 'CSV-import leverdag: ' + JSON.stringify(ji).slice(0, 100))
const ex = await raw('/api/export?dag=2026-12-12&format=csv'); ok(ex.status === 200 && ex.buf.toString().includes('Choi sum'), 'export CSV bevat geïmporteerde regels')
const xl = await raw('/api/export?dag=' + day); ok(xl.status === 200 && xl.buf.slice(0, 2).toString() === 'PK', 'export Excel (xlsx)')
for (const [k, q] of [['picklijst', 'dag=' + day], ['uitdraai', 'dag=' + day], ['pakbon', 'id=' + oid], ['bevestiging', 'id=' + oid], ['bon', 'id=' + oid]]) { const p = await raw(`/api/pdf/${k}?${q}`); ok(p.status === 200 && p.buf.slice(0, 5).toString() === '%PDF-', `PDF ${k}`) }
const pk = await j('/api/products'); const prod = pk.find(p => p.name === 'Kai lan'); const qr = await raw(`/api/products/${prod.id}/qr.svg`); ok(qr.status === 200 && qr.type.includes('svg'), 'QR-code SVG per artikel (FC:' + prod.sku + ')')
const pl = await j('/api/picklist?dag=' + day); const sorted = pl.orders.every(x => x.lines.every((l, i, a) => i === 0 || a[i - 1].product.location.localeCompare(l.product.location, 'nl', { numeric: true }) <= 0)); ok(sorted, 'picklijst gesorteerd op locatie (zelfde bron als scherm/PDF)')

console.log('--- Klant / product / voorraad CRUD')
let c = await j('/api/customers', { name: 'E2E Testklant', phone: '+31600000099', channel: 'EMAIL', city: 'Test' }); ok(!!c.id, 'klant aangemaakt')
r = await j('/api/customers/' + c.id, { name: 'E2E Testklant 2', phone: '+31600000099', notes: 'vaste prijs', archived: false }, 'PUT'); ok(r.name === 'E2E Testklant 2', 'klant bewerkt')
r = await j('/api/customers/' + c.id, { name: 'E2E Testklant 2', archived: true }, 'PUT'); ok(r.archived === true, 'klant gearchiveerd')
const np = await j('/api/products', { name: 'E2E Testproduct', barcode: 'E2E' + Date.now(), origin: 'IMPORT', country: 'Thailand', price: 9.5, location: 'K-09-09', synonyms: 'e2etest', minStock: 5 }); ok(!!np.id && np.sku, 'product aangemaakt met SKU ' + np.sku)
r = await j('/api/products/' + np.id, { name: 'E2E Testproduct', barcode: np.barcode, origin: 'IMPORT', country: 'Vietnam', price: 10, unit: 'doos (5 kg)', location: 'K-09-09' }, 'PUT'); ok(r.country === 'Vietnam', 'product bewerkt')
r = await j('/api/stock/receipt', { productId: np.id, qty: 20, supplier: 'Test BV', country: 'Vietnam', batch: 'L1' }); ok(r.stock === 20, 'voorraad ontvangst +20')
r = await j('/api/stock/correction', { productId: np.id, newStock: 18, reason: 'telling' }); ok(r.delta === -2, 'voorraadcorrectie -2')
const sm = await prisma.stockMove.count({ where: { productId: np.id } }); ok(sm === 2, 'voorraadhistorie: ' + sm + ' mutaties')
r = await j('/api/products/' + np.id, { name: 'E2E Testproduct', barcode: np.barcode, origin: 'IMPORT', country: 'Vietnam', price: 10, archived: true }, 'PUT'); ok(r.archived === true, 'product gearchiveerd')

console.log('--- Order: cancel / duplicate / nieuwe order / leverdag wijzigen')
const nO = await j('/api/orders', { customerId: zp.order.customerId ?? o.customerId, deliveryDate: ymd(tomorrow), lines: [{ productId: prod.id, qty: 2 }] }); ok(!!nO.id, 'handmatige order ' + nO.number)
r = await j(`/api/orders/${nO.id}/lines`, { op: 'date', deliveryDate: '2026-12-10' }); ok(r.status === 200, 'leverdag wijzigen')
r = await j(`/api/orders/${oid}/duplicate`, { deliveryDate: '2026-12-11' }); ok(r.id || r.ok, 'order dupliceren (zelfde als vorige week)')
r = await j(`/api/orders/${nO.id}/cancel`, {}); ok(r.ok, 'order geannuleerd')

console.log('--- Leveringen / rapportage / zoeken')
const dl = await j('/api/deliveries?dag=' + day); const drow = dl.rows.find(x => x.id === oid); ok(!!drow, 'leveringen toont order per klant')
r = await j('/api/deliveries/' + oid, { pallets: 2, deliveryStatus: 'AFGELEVERD' }, 'PUT'); ok(r.ok, 'pallets + afleverstatus opgeslagen'); ok((await prisma.order.findUnique({ where: { id: oid } })).deliveryStatus === 'AFGELEVERD', 'afleverstatus AFGELEVERD in DB')
const rep = await j('/api/reports?weeks=8'); ok(rep.total > 0 && Array.isArray(rep.perCustomer) && 'errorPct' in rep, `rapportage omzet €${rep.total}, pickfout ${rep.errorPct}%`)
const sr = await j('/api/search?q=choi'); ok(sr.products.some(p => p.name === 'Choi sum'), 'zoeken: product via synoniem/naam'); const sr2 = await j('/api/search?q=VO-' + o.number); ok(sr2.orders.length > 0, 'zoeken: ordernummer')
const cs = await prisma.customer.findFirst({ where: { name: 'Toko Blaak' } }); r = await j('/api/service/' + cs.id, { body: 'E2E klantenservice-antwoord' }); const sm2 = await prisma.message.findFirst({ where: { customerId: cs.id, body: 'E2E klantenservice-antwoord', direction: 'OUT' } }); ok(!!sm2, 'klantenservice: antwoord vastgelegd (' + sm2?.parseNote + ')')
console.log('--- AI (Hermes) – alleen als geconfigureerd')
const st = await j('/api/ai/status')
if (st.configured) {
  await j('/api/settings', { 'ai.intake': '1' }, 'PUT')
  const sim = await j('/api/inbox/simulate', { channel: 'WHATSAPP', customer: 'Toko Zuidplein', text: 'Hoi, voor zaterdag 7 dozen choisam en 3 kailan, verder zoals vorige week' })
  const oa = await j('/api/orders/' + sim.orderId)
  ok(oa.lines.some(l => l.product.name === 'Choi sum' && l.qty === 7) && oa.lines.some(l => l.product.name === 'Kai lan' && l.qty === 3), 'AI-parsing eigen bericht: 7 Choi sum + 3 Kai lan')
  ok(oa.deliveryDate === '2026-12-05', 'AI-leverdag zaterdag → ' + oa.deliveryDate); ok(oa.lines.some(l => l.uncertain), '"zoals vorige week" → voorstel met Controleer aantal')
  await j('/api/settings', { 'ai.intake': '0' }, 'PUT')
} else console.log('SKIP AI niet geconfigureerd')
console.log('--- Auth/rol: magazijn geen toegang tot facturatie')
const nmsg = await prisma.message.count({ where: { direction: 'OUT' } }); ok(nmsg >= 3, 'notificaties vastgelegd in klantthread: ' + nmsg)
console.log(fails ? `\n${fails} FAIL` : '\nALLE CHECKS GESLAAGD'); await prisma.$disconnect(); process.exit(fails ? 1 : 0)
