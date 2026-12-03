import { login } from './helpers.mjs'
import { PrismaClient } from '@prisma/client'
const B = process.env.BASE || 'http://localhost:3417', prisma = new PrismaClient(); let f = 0; const ok = (c, m) => { console.log((c ? 'PASS ' : 'FAIL ') + m); if (!c) f++ }
await prisma.rateHit.deleteMany()
const adm = await login(B)
const req = async (ck, url, method = 'GET', body) => { const r = await fetch(B + url, { method, headers: { cookie: ck, 'content-type': 'application/json' }, body: body ? JSON.stringify(body) : undefined, redirect: 'manual' }); let j = null; try { j = await r.json() } catch {} return { s: r.status, j } }
await req(adm, '/api/settings', 'PUT', { 'portal.editMinutes': '60', 'portal.autoConfirm': '0' })
const cs = await prisma.customer.findMany({ where: { archived: false }, take: 2 }), [A, Bc] = cs
const inv = await req(adm, `/api/customers/${A.id}/portal`, 'POST', { email: 'portaal.a@example.com', name: 'Contact A' }); ok(inv.s === 200 && inv.j.ok, 'uitnodiging klant A')
await req(adm, `/api/customers/${Bc.id}/portal`, 'POST', { email: 'portaal.b@example.com', name: 'Contact B' })
const a = await login(B, 'portaal.a@example.com'), b = await login(B, 'portaal.b@example.com')
ok((await req(a, '/api/portal/me')).j.customer === A.name, 'klant A ziet eigen naam')
ok((await req(a, '/api/orders')).s === 403 && (await req(a, '/api/customers')).s === 403 && (await req(a, '/api/invoices')).s === 403 && (await req(a, '/api/users')).s === 403, 'KLANT geen toegang tot kantoor-API')
ok((await req(adm, '/api/portal/me')).s === 403, 'kantoor heeft geen portaal-API')
const cat = (await req(a, '/api/portal/catalog')).j; ok(cat.products.length >= 15 && cat.firstDay, 'catalogus geladen')
const day = (() => { const d = new Date(cat.firstDay + 'T12:00:00'); for (let i = 0; i < 8; i++) { const s = ['zo', 'ma', 'di', 'wo', 'do', 'vr', 'za'][d.getDay()]; if (cat.days.includes(s)) return d.toISOString().slice(0, 10); d.setDate(d.getDate() + 1) } })()
ok((await req(a, '/api/portal/orders', 'POST', { deliveryDate: '2020-01-01', lines: [{ productId: cat.products[0].id, qty: 2 }] })).s === 400, 'leverdag in verleden geweigerd (cut-off)')
const o = await req(a, '/api/portal/orders', 'POST', { deliveryDate: day, note: 'test', lines: [{ productId: cat.products[0].id, qty: 2 }, { productId: cat.products[1].id, qty: 3 }] }); ok(o.s === 200 && o.j.id, 'bestelling geplaatst'); const id = o.j.id
const row = await prisma.order.findUnique({ where: { id } }); ok(row.source === 'PORTAAL' && row.status === 'NOG_BEVESTIGEN' && row.customerId === A.id, 'order PORTAAL/NOG_BEVESTIGEN voor klant A')
ok((await prisma.message.count({ where: { orderId: id, channel: 'PORTAAL' } })) === 1, 'melding in inbox')
ok((await req(b, `/api/portal/orders/${id}`)).s === 404 && (await req(b, `/api/portal/orders/${id}`, 'PUT', { note: 'hack' })).s === 404 && (await req(b, `/api/portal/orders/${id}/cancel`, 'POST', {})).s === 404 && (await req(b, `/api/portal/orders/${id}/pakbon`)).s === 404, 'klant B: 404 op lezen/wijzigen/annuleren/pakbon van A')
ok(!(await req(b, '/api/portal/orders')).j.orders.some(x => x.id === id), 'klant B lijst bevat order A niet')
ok((await req(a, `/api/portal/orders/${id}`, 'PUT', { lines: [{ productId: cat.products[0].id, qty: 5 }] })).s === 200, 'wijzigen binnen venster ok')
ok((await prisma.orderLine.findMany({ where: { orderId: id } })).find(l => l.productId === cat.products[0].id).qty === 5 && !!(await prisma.orderEvent.findFirst({ where: { orderId: id, text: { contains: 'portaal' } } })), 'regel gewijzigd + logboek')
await prisma.order.update({ where: { id }, data: { createdAt: new Date(Date.now() - 59 * 60000) } }); ok((await req(a, `/api/portal/orders/${id}`, 'PUT', { note: 'x' })).s === 200, '59 min: ok')
await prisma.order.update({ where: { id }, data: { createdAt: new Date(Date.now() - 61 * 60000) } }); ok((await req(a, `/api/portal/orders/${id}`, 'PUT', { note: 'y' })).s === 409 && (await req(a, `/api/portal/orders/${id}/cancel`, 'POST', {})).s === 409, '61 min: 409 wijzigen + annuleren')
ok((await req(a, `/api/portal/orders/${id}/contact`, 'POST', { text: 'graag annuleren' })).s === 200 && (await prisma.message.count({ where: { orderId: id, body: { contains: 'Wijzigingsverzoek' } } })) === 1, 'na termijn: contact → servicebericht')
const o2 = (await req(a, '/api/portal/orders', 'POST', { deliveryDate: day, lines: [{ productId: cat.products[2].id, qty: 1 }] })).j.id
await prisma.orderLine.updateMany({ where: { orderId: o2 }, data: { picked: 1 } }); ok((await req(a, `/api/portal/orders/${o2}/cancel`, 'POST', {})).s === 409, 'na start picken: 409')
const o3 = (await req(a, '/api/portal/orders', 'POST', { deliveryDate: day, lines: [{ productId: cat.products[2].id, qty: 1 }] })).j.id; await prisma.order.update({ where: { id: o3 }, data: { status: 'WORDT_GEPICKT' } }); ok((await req(a, `/api/portal/orders/${o3}`, 'PUT', { note: 'z' })).s === 409, 'status WORDT_GEPICKT: 409')
const o4 = (await req(a, '/api/portal/orders', 'POST', { deliveryDate: day, lines: [{ productId: cat.products[2].id, qty: 1 }] })).j.id; ok((await req(a, `/api/portal/orders/${o4}/cancel`, 'POST', {})).s === 200 && (await prisma.order.findUnique({ where: { id: o4 } })).status === 'GEANNULEERD', 'annuleren binnen venster ok')
ok((await req(a, '/api/portal/orders', 'POST', { deliveryDate: day, repeat: true })).s === 200, 'bestel zoals vorige keer')
await req(adm, '/api/settings', 'PUT', { 'portal.autoConfirm': '1' }); const o5 = (await req(a, '/api/portal/orders', 'POST', { deliveryDate: day, lines: [{ productId: cat.products[2].id, qty: 1 }] })).j.id; ok((await prisma.order.findUnique({ where: { id: o5 } })).status === 'BEVESTIGD', 'auto-bevestigen werkt')
await req(adm, '/api/settings', 'PUT', { 'portal.autoConfirm': '0' })
const u = await prisma.user.findUnique({ where: { email: 'portaal.a@example.com' } }); await req(adm, `/api/customers/${A.id}/portal-revoke`, 'POST', { userId: u.id }); ok((await req(a, '/api/portal/me')).s === 401, 'intrekken: sessie ongeldig')
console.log(f ? f + ' FAIL' : 'PORTAAL: ALLES GESLAAGD'); await prisma.$disconnect(); process.exit(f ? 1 : 0)
