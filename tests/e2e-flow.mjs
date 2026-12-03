// End-to-end flow via HTTP: bericht → parse → bevestig → pick (1 fout + 1 tekort) → pallet → bon.  Gebruik: BASE=http://localhost:3000 node tests/e2e-flow.mjs
const BASE = process.env.BASE || 'http://localhost:3000'
const j = async (p, body) => { const r = await fetch(BASE + p, body ? { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify(body) } : {}); const t = await r.json().catch(() => ({})); return { status: r.status, ...t } }
let fails = 0
const ok = (c, m) => { console.log((c ? 'PASS ' : 'FAIL ') + m); if (!c) fails++ }

// 1. parser
const inbox = await j('/api/inbox')
const zp = inbox.messages.find(m => m.status === 'NIEUW' && m.customer?.name === 'Toko Zuidplein')
ok(!!zp, 'Toko Zuidplein bericht herkend op telefoonnummer')
ok(zp.check && zp.order.lines.every(l => l.uncertain || l.product.name), `"zoals altijd" → ${zp.order.lines.length} regels met Controleer aantal`)
const t1 = await j('/api/inbox', { channel: 'WHATSAPP', fromAddr: '+31612340003', text: 'Hoi voor morgen 12 doos pakasi, 5 choisam en 3 kailan graag' })
const o1 = await j('/api/orders/' + t1.orderId)
ok(o1.customer?.name === 'Toko Blaak', 'klant via telefoon herkend (Toko Blaak)')
const names = o1.lines.map(l => `${l.qty} ${l.product.name}`).sort().join('|')
ok(names === '12 Paksoi|3 Kai lan|5 Choi sum', 'synoniemen pakasi/choisam/kailan → ' + names)
const od = new Date(); od.setDate(od.getDate() + 1)
ok(o1.deliveryDate === `${od.getFullYear()}-${String(od.getMonth() + 1).padStart(2, '0')}-${String(od.getDate()).padStart(2, '0')}`, 'leverdag "morgen" → ' + o1.deliveryDate)
const t2 = await j('/api/inbox', { channel: 'EMAIL', text: 'ik wil graag iets lekkers' })
const o2 = await j('/api/orders/' + t2.orderId)
ok(o2.lines.length === 0 && o2.unclear, 'onduidelijk bericht gemarkeerd')

// 2. bevestigen
const oid = zp.order.id
let r = await j(`/api/orders/${oid}/confirm`, {})
ok(r.status === 200 && r.ok, 'order bevestigd')
let o = await j('/api/orders/' + oid)
ok(o.status === 'BEVESTIGD', 'status BEVESTIGD')

// 3. picken
const lines = o.lines
ok(lines.length >= 3, `order heeft ${lines.length} regels`)
// verkeerde scan op regel 0
const wrongBarcode = lines[1].product.barcode
r = await j('/api/pick/scan', { lineId: lines[0].id, barcode: wrongBarcode })
ok(r.ok === false && r.scanned === lines[1].product.name, 'verkeerd artikel geweigerd: ' + r.scanned)
r = await j('/api/pick/done', { lineId: lines[0].id })
ok(r.status === 400, 'gepakt zonder juiste scan geweigerd (400)')
for (let i = 0; i < lines.length; i++) {
  if (i === 1) { r = await j('/api/pick/short', { lineId: lines[i].id, qty: 1 }); ok(r.ok, 'tekort gemeld op ' + lines[i].product.name); continue }
  r = await j('/api/pick/scan', { lineId: lines[i].id, barcode: lines[i].product.barcode }); ok(r.ok, 'juiste scan ' + lines[i].product.name)
  r = await j('/api/pick/done', { lineId: lines[i].id }); ok(r.ok, 'gepakt ' + lines[i].product.name)
  if (i === 0) { o = await j('/api/orders/' + oid); ok(o.status === 'WORDT_GEPICKT', 'status WORDT_GEPICKT (' + o.progress.done + '/' + o.progress.total + ')') }
}
// pallet te vroeg? (alle regels gedaan) → nu wel
r = await j('/api/pick/pallet', { orderId: oid }); ok(r.ok, 'pallet gereed')
o = await j('/api/orders/' + oid); ok(o.status === 'GECONTROLEERD', 'status GECONTROLEERD')
// 4. bon
r = await j('/api/invoices', { orderId: oid }); ok(r.ok && r.invoice.wefactId.startsWith('WF-DEMO'), 'bon aangemaakt ' + r.invoice?.number + ' / ' + r.invoice?.wefactId)
o = await j('/api/orders/' + oid)
ok(o.status === 'BON_AANGEMAAKT', 'status BON_AANGEMAAKT')
const expect = o.lines.reduce((s, l) => s + l.picked * l.product.price, 0)
ok(Math.abs(o.invoice.subtotal - expect) < 0.001, `bon volgt gepickte aantallen (€${expect.toFixed(2)})`)
console.log(JSON.stringify({ orderId: oid, number: o.number, status: o.status, lines: o.lines.map(l => [l.product.name, l.qty, l.picked, l.state]) }))
console.log(fails ? `\n${fails} FAIL` : '\nALLE CHECKS GESLAAGD')
process.exit(fails ? 1 : 0)
