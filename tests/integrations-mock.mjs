// Bewijs per integratie met een lokale mock-server (Evolution + WeFact): bericht in thread + via kanaal verstuurd, eerlijke status, logboek, orderregels, voorraad, WeFact-concept.
import http from 'node:http'
import { login } from './helpers.mjs'
import { PrismaClient } from '@prisma/client'
const B = process.env.BASE || 'http://localhost:3417', prisma = new PrismaClient(), PORT = 3440
let fails = 0; const ok = (c, m) => { console.log((c ? 'PASS ' : 'FAIL ') + m); if (!c) fails++ }
const hits = []; let waState = 'close'
const srv = http.createServer((req, res) => { let b = ''; req.on('data', d => b += d); req.on('end', () => {
  hits.push({ m: req.method, u: req.url, b }); res.setHeader('content-type', 'application/json')
  if (req.url.startsWith('/instance/connectionState')) return res.end(JSON.stringify({ instance: { instanceName: 'freshchoi', state: waState } }))
  if (req.url.startsWith('/message/sendText')) return res.end(JSON.stringify({ key: { id: 'X' }, status: 'PENDING' }))
  if (req.url.startsWith('/wefact')) { const p = Object.fromEntries(new URLSearchParams(b)); if (p.api_key !== 'MOCKKEY') return res.end(JSON.stringify({ status: 'error', errors: ['Invalid API key'] }))
    if (p.controller === 'debtor' && p.action === 'add') return res.end(JSON.stringify({ status: 'success', debtor: { DebtorCode: 'DB90001' } }))
    if (p.controller === 'debtor') return res.end(JSON.stringify({ status: 'success', totalresults: 3, debtors: [] }))
    if (p.controller === 'invoice' && p.action === 'add') return res.end(JSON.stringify({ status: 'success', invoice: { Identifier: '4321', InvoiceCode: 'CONCEPT0042' } })) }
  res.statusCode = 404; res.end('{}') }) })
await new Promise(r => srv.listen(PORT, r))
const cookie = await login(B), H = { cookie, 'content-type': 'application/json' }
const j = async (p, body, method) => { const r = await fetch(B + p, { method: method || (body ? 'POST' : 'GET'), headers: H, body: body ? JSON.stringify(body) : undefined }); let d = null; try { d = await r.json() } catch {} return { status: r.status, ...(d && typeof d === 'object' ? d : {}) } }
const set = (k, v) => prisma.setting.upsert({ where: { key: k }, update: { value: v, secret: false }, create: { key: k, value: v, secret: false } })
await set('evolution.baseUrl', `http://localhost:${PORT}`); await set('evolution.apiKey', 'mock'); await set('evolution.instance', 'freshchoi')
await j('/api/admin/reset', {})
const cust = await prisma.customer.findFirst({ where: { channel: 'WHATSAPP', archived: false, NOT: { phone: { contains: '*' } } }, orderBy: { id: 'asc' } })
const prods = await prisma.product.findMany({ where: { archived: false }, take: 4, orderBy: { id: 'asc' } })
const dag = (await j('/api/orders')).dag
const mk = async () => { const o = await j('/api/orders', { customerId: cust.id, deliveryDate: dag, confirm: false, lines: [{ productId: prods[0].id, qty: 5 }, { productId: prods[1].id, qty: 4 }] }); return o }
const lastOut = (orderId) => prisma.message.findFirst({ where: { orderId, direction: 'OUT' }, orderBy: { id: 'desc' } })

console.log('--- 4. Bericht in thread + verzonden via kanaal (eerlijke status)')
waState = 'close'; let o = await mk(); let n0 = hits.filter(h => h.u.startsWith('/message/sendText')).length
await j(`/api/orders/${o.id}/confirm`, {}); let m = await lastOut(o.id)
ok(m && m.sendStatus === 'NIET_VERZONDEN' && /niet verzonden – WhatsApp niet gekoppeld/.test(m.sendNote), `bevestiging, instance niet gekoppeld → "${m?.sendNote}" (in thread opgeslagen)`)
ok(hits.filter(h => h.u.startsWith('/message/sendText')).length === n0, 'geen sendText-call als instance niet verbonden is')
let thread = await j('/api/service/' + cust.id); ok(thread.messages.some(x => x.id === m.id && x.sendNote.startsWith('niet verzonden')), 'thread (klantenservice) toont bericht met eerlijke status')
let ev = await prisma.orderEvent.findFirst({ where: { orderId: o.id, text: { contains: 'niet verzonden' } } }); ok(!!ev && ev.kind === 'FOUT', 'logboek: "niet verzonden" gelogd als fout')
waState = 'open'; const o2 = await mk(); await j(`/api/orders/${o2.id}/confirm`, {}); m = await lastOut(o2.id)
const sends = hits.filter(h => h.u.startsWith('/message/sendText')); const sb = sends.length ? JSON.parse(sends.at(-1).b) : {}
ok(sends.length === n0 + 1 && sb.number === cust.phone.replace(/\D/g, '') && /bevestigd/.test(sb.text), `bevestiging via Evolution sendText naar ${sb.number}`)
ok(m.sendStatus === 'VERZONDEN' && m.sendNote === 'verzonden via WhatsApp', 'status "verzonden via WhatsApp" opgeslagen')
const o3 = await mk(); let r = await j(`/api/orders/${o3.id}/ask`, {}); ok(r.sendStatus === 'VERZONDEN' && hits.filter(h => h.u.startsWith('/message/sendText')).length === n0 + 2, 'Vraag na bij klant → sendText + thread (' + r.sendNote + ')')
const gm = await prisma.message.findFirst({ where: { orderId: o3.id, direction: 'OUT' } }); ok(!!gm && gm.body.length > 20, 'nagevraagd-bericht staat in de thread')
// tekortbericht
await j(`/api/orders/${o2.id}/confirm`, {}); const L = (await prisma.orderLine.findMany({ where: { orderId: o2.id }, include: { product: true }, orderBy: { id: 'asc' } }))
r = await j('/api/pick/short', { lineId: L[0].id, qty: 2 }); const sb2 = JSON.parse(hits.filter(h => h.u.startsWith('/message/sendText')).at(-1).b); ok(r.ok && /helaas/i.test(sb2.text) && sb2.text.includes(L[0].product.name), 'tekort → automatisch bericht naar klant via WhatsApp: "' + sb2.text.slice(0, 60) + '…"')

console.log('--- 1. Logboek / 2. regels bewerken')
const e1 = await mk(); const L1 = await prisma.orderLine.findMany({ where: { orderId: e1.id }, orderBy: { id: 'asc' } })
r = await j(`/api/orders/${e1.id}/lines`, { op: 'update', lineId: L1[0].id, qty: 9 }); ok(r.ok, 'aantal wijzigen')
r = await j(`/api/orders/${e1.id}/lines`, { op: 'add', productId: prods[2].id, qty: 3 }); ok(r.ok, 'regel toevoegen')
r = await j(`/api/orders/${e1.id}/lines`, { op: 'product', lineId: L1[1].id, productId: prods[3].id }); ok(r.ok, 'product wijzigen')
r = await j(`/api/orders/${e1.id}/lines`, { op: 'product', lineId: L1[1].id, productId: prods[0].id }); ok(r.status === 400, 'dubbel product geweigerd')
r = await j(`/api/orders/${e1.id}/lines`, { op: 'delete', lineId: L1[1].id }); ok(r.ok, 'regel verwijderen')
r = await j(`/api/orders/${e1.id}/lines`, { op: 'date', deliveryDate: '2026-12-12' }); ok(r.ok, 'leverdag wijzigen')
await j(`/api/orders/${e1.id}/ask`, {}); await j(`/api/orders/${e1.id}/confirm`, {})
const LL = await prisma.orderLine.findMany({ where: { orderId: e1.id }, include: { product: true }, orderBy: { id: 'asc' } })
r = await j('/api/pick/scan', { lineId: LL[0].id, barcode: LL[1].product.barcode }); ok(r.ok === false, 'foute scan')
r = await j('/api/pick/scan', { lineId: LL[0].id, barcode: LL[0].product.barcode }); ok(r.ok, 'juiste scan'); await j('/api/pick/done', { lineId: LL[0].id })
r = await j(`/api/orders/${e1.id}/lines`, { op: 'update', lineId: LL[0].id, qty: 1 }); ok(r.status === 409, 'regels vergrendeld zodra picken start (409: ' + r.statusMessage + ')')
await j('/api/pick/undo', { orderId: e1.id }); await j('/api/pick/short', { lineId: LL[1].id, qty: 1 }); await j('/api/pick/scan', { lineId: LL[0].id, barcode: LL[0].product.barcode }); await j('/api/pick/done', { lineId: LL[0].id })
r = await j('/api/pick/pallet', { orderId: e1.id }); ok(r.ok, 'pallet gereed')
await j('/api/settings', { 'wefact.apiKey': '' }, 'PUT')
r = await j('/api/wefact/test', {}); ok(r.simulated === true && r.ok === false, 'WeFact zonder key: ' + r.message)
await set('wefact.url', `http://localhost:${PORT}/wefact`); await set('wefact.apiKey', 'WRONG'); r = await j('/api/wefact/test', {}); ok(r.ok === false && /Invalid API key/.test(r.message), 'WeFact fout key: ' + r.message)
await set('wefact.apiKey', 'MOCKKEY'); r = await j('/api/wefact/test', {}); ok(r.ok === true, 'WeFact test verbinding: ' + r.message)
r = await j('/api/invoices', { orderId: e1.id }); ok(r.ok && r.invoice.syncStatus === 'gesynchroniseerd' && r.invoice.wefactId === '4321', `bon via WeFact API (id ${r.invoice?.wefactId}, ${r.invoice?.syncStatus})`)
const inv = hits.filter(h => h.u.startsWith('/wefact')).map(h => Object.fromEntries(new URLSearchParams(h.b))); const ia = inv.find(p => p.controller === 'invoice' && p.action === 'add'), da = inv.find(p => p.controller === 'debtor' && p.action === 'add')
ok(!!da && da.CompanyName === cust.name, 'WeFact debtor add voor klant'); ok(!!ia && ia.Status === '0' && ia.DebtorCode === 'DB90001' && ia['InvoiceLines[0][Number]'], `WeFact invoice add als concept (Status ${ia?.Status}, regel0 aantal ${ia?.['InvoiceLines[0][Number]']})`)
ok((await prisma.customer.findUnique({ where: { id: cust.id } })).debtorCode === 'DB90001', 'debiteurcode opgeslagen bij klant')
const bon = await prisma.invoice.findUnique({ where: { orderId: e1.id } }); await j(`/api/invoices/${bon.id}`, { action: 'sent' }, 'PUT'); await j(`/api/invoices/${bon.id}`, { action: 'credit' }, 'PUT'); await j(`/api/invoices/${bon.id}`, { action: 'paid' }, 'PUT')
const od = await j('/api/orders/' + e1.id); const txt = od.events.map(x => x.text).join(' | '); const need = ['Bericht', 'Aantal aangepast', 'Regel toegevoegd', 'Product gewijzigd', 'Regel verwijderd', 'Leverdag gewijzigd', 'Nagevraagd', 'bevestigd', 'Gescand', 'Verkeerd artikel', 'Gepakt', 'ongedaan', 'Tekort gemeld', 'Pallet gereed', 'aangemaakt in WeFact', 'verzonden', 'betaald', 'Creditnota']
for (const k of need) ok(new RegExp(k, 'i').test(txt), `logboek bevat: ${k}`)
ok(od.events.every(x => x.at) && od.events.filter(x => x.actor).length >= 8, `logboek met gebruiker + tijd (${od.events.filter(x => x.actor).length}/${od.events.length} met gebruiker)`)

console.log('--- 3. Voorraad ontvangst')
r = await j('/api/stock/receipt', { productId: prods[0].id, qty: 25, country: 'Thailand', supplier: 'Mock Import BV', batch: 'P-2026-77', bestBefore: '2026-12-24' }); ok(r.ok, 'ontvangst geboekt')
const st = await j('/api/stock?productId=' + prods[0].id); const mv = st.moves.find(x => x.batch === 'P-2026-77'); ok(mv && mv.country === 'Thailand' && mv.supplier === 'Mock Import BV' && mv.bestBefore === '2026-12-24' && mv.qty === 25, 'historie toont land/leverancier/partij/THT')
await prisma.setting.deleteMany({ where: { key: { in: ['evolution.baseUrl', 'evolution.apiKey', 'evolution.instance', 'wefact.url', 'wefact.apiKey'] } } })
srv.close(); await prisma.$disconnect(); console.log(fails ? fails + ' FAIL' : 'INTEGRATIES: ALLES GESLAAGD'); process.exit(fails ? 1 : 0)
