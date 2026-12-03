// Echte-browser pickflow op 390x844 (typed QR/SKU-invoer, verkeerde scan, tekort, pallet gereed) + printcontrole picklijst.
import { chromium } from 'playwright'
import { login } from './helpers.mjs'
import { PrismaClient } from '@prisma/client'
const B = process.env.BASE || 'http://localhost:3417', prisma = new PrismaClient(), ck = await login(B, 'magazijn@example.com').catch(async () => { await fetch(B + '/api/users', { method: 'POST', headers: { cookie: await login(B), 'content-type': 'application/json' }, body: JSON.stringify({ name: 'Magazijn Test', email: 'magazijn@example.com', role: 'MAGAZIJN' }) }); return login(B, 'magazijn@example.com') })
let fails = 0; const ok = (c, m) => { console.log((c ? 'PASS ' : 'FAIL ') + m); if (!c) fails++ }
// verse BEVESTIGDE order met 3 regels
const admin = await login(B); const H = { cookie: admin, 'content-type': 'application/json' }
const prods = await prisma.product.findMany({ where: { archived: false }, take: 3, orderBy: { id: 'asc' } }); const cust = await prisma.customer.findFirst({ where: { archived: false } })
const dag = (await (await fetch(B + '/api/orders', { headers: H })).json()).dag
const no = await (await fetch(B + '/api/orders', { method: 'POST', headers: H, body: JSON.stringify({ customerId: cust.id, deliveryDate: dag, lines: prods.map((p, i) => ({ productId: p.id, qty: 3 + i })) }) })).json()
await fetch(B + `/api/orders/${no.id}/confirm`, { method: 'POST', headers: H })
const br = await chromium.launch(); const ctx = await br.newContext({ viewport: { width: 390, height: 844 }, hasTouch: true }); await ctx.addCookies([{ name: 'fc_session', value: ck.split('=')[1], url: B }]); const p = await ctx.newPage()
await p.goto(B + '/pick', { waitUntil: 'networkidle' }); ok(await p.getByText(`VO-${no.number}`).first().isVisible(), 'picklijst toont nieuwe order')
await p.goto(B + '/pick/' + no.id, { waitUntil: 'networkidle' }); await p.screenshot({ path: 'tests/screenshots/390-pick-line.png' })
const lines = await prisma.orderLine.findMany({ where: { orderId: no.id }, include: { product: true }, orderBy: { id: 'asc' } })
const cur = async () => (await p.locator('h2.text-3xl').first().innerText()).trim()
ok((await cur()).length > 0, 'huidige regel: ' + await cur()); ok(await p.getByText(/Eigen productie|Import/).first().isVisible(), 'herkomst-badge zichtbaar in pickscherm')
// verkeerd artikel via handmatige invoer
const curName = await cur(); const other = lines.find(l => l.product.name !== curName).product
await p.fill('#bc', other.sku); await p.locator('form button.btn-secondary').click(); await p.waitForTimeout(600)
ok(await p.getByRole('heading', { name: 'VERKEERD ARTIKEL' }).isVisible(), 'verkeerd artikel → rood scherm'); await p.screenshot({ path: 'tests/screenshots/390-pick-wrong.png' }); await p.getByText('Opnieuw scannen').click()
const targets = (await prisma.orderLine.findMany({ where: { orderId: no.id }, include: { product: true }, orderBy: { id: 'asc' } }))
for (let i = 0; i < targets.length; i++) {
  const name = await cur(); const l = targets.find(x => x.product.name === name)
  if (i === 1) { await p.getByText('Tekort melden').click(); await p.locator('input[aria-label="Gevonden aantal"]').fill(String(l.qty - 1)); await p.getByRole('button', { name: 'Meld tekort' }).click(); await p.waitForTimeout(800); ok(true, `tekort gemeld op ${name}`); continue }
  await p.fill('#bc', 'FC:' + l.product.sku); await p.locator('form button.btn-secondary').click(); await p.waitForTimeout(500)
  await p.getByRole('button', { name: /^Gepakt:/ }).click(); await p.waitForTimeout(800); ok(true, 'gepakt ' + name)
}
ok(await p.getByRole('button', { name: /Pallet gereed/ }).isVisible(), 'alle regels klaar → Pallet gereed'); await p.screenshot({ path: 'tests/screenshots/390-pick-gereed.png' })
await p.getByRole('button', { name: /Pallet gereed/ }).first().click().catch(() => {}); await p.waitForTimeout(1000)
const o = await prisma.order.findUnique({ where: { id: no.id } }); ok(o.status === 'GECONTROLEERD', 'DB-status ' + o.status)
const sl = await prisma.orderLine.findMany({ where: { orderId: no.id } }); ok(sl.some(l => l.picked < l.qty && l.picked > 0), 'tekort in DB (gepickt < besteld)')
// print: scherm == bron
const pa = await ctx.newPage(); await pa.setViewportSize({ width: 1440, height: 900 }); await pa.goto(B + '/orders/picklijst', { waitUntil: 'networkidle' }); await pa.waitForTimeout(500)
const src = await (await fetch(B + '/api/picklist?dag=' + dag, { headers: H })).json(); const rows = await pa.locator('section.card.print-break tbody tr').count(); const boxes = await pa.locator('section.card.print-break [aria-label="Nog niet gepakt"]').count()
ok(rows === src.lineCount || rows === src.orders.reduce((s, x) => s + x.lines.length, 0), `picklijstscherm ${rows} regels = bron ${src.orders.reduce((s, x) => s + x.lines.length, 0)}; ☐ ${boxes}`)
await pa.emulateMedia({ media: 'print' }); const hidden = await pa.evaluate(() => [...document.querySelectorAll('.no-print')].every(e => getComputedStyle(e).display === 'none')); ok(hidden, 'printmodus verbergt navigatie/knoppen'); await pa.pdf({ path: '/tmp/pdfs/print.pdf', format: 'A4' })
await br.close(); await prisma.$disconnect(); console.log(fails ? fails + ' FAIL' : 'PICK-BROWSER: ALLES GESLAAGD'); process.exit(fails ? 1 : 0)
