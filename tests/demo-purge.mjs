// Demo-opruimen: droogloop telt, echte WA-berichten blijven (losgekoppeld), seed laadt daarna nooit meer demo.
import { PrismaClient } from '@prisma/client'
import { login } from './helpers.mjs'
const B = process.env.BASE || 'http://localhost:3417', prisma = new PrismaClient(); let f = 0
const ok = (c, m) => { console.log((c ? 'PASS ' : 'FAIL ') + m); if (!c) f++ }
const admin = await login(B); const H = { cookie: admin, 'content-type': 'application/json' }
const post = (p, b) => fetch(B + p, { method: 'POST', headers: H, body: JSON.stringify(b) })
await post('/api/admin/reset', {})
const demo = await prisma.customer.findFirst({ where: { isDemo: true } })
const real = await prisma.message.create({ data: { channel: 'WHATSAPP', direction: 'IN', body: 'echte bestelling', fromAddr: '+31600000001', waId: 'REAL-1', customerId: demo.id } })
const realC = await prisma.customer.create({ data: { name: 'Echte Klant BV', isDemo: false } })
const before = { c: await prisma.customer.count({ where: { isDemo: true } }), o: await prisma.order.count() }
let r = await (await post('/api/admin/demo-purge', {})).json()
ok(r.dryRun && r.counts.klanten === before.c && (await prisma.customer.count({ where: { isDemo: true } })) === before.c, `droogloop telt ${r.counts.klanten} klanten / ${r.counts.orders} orders, verwijdert niets`)
r = await (await post('/api/admin/demo-purge', { apply: true })).json(); ok(r.dryRun, 'apply zonder bevestigingstekst = alleen droogloop')
r = await (await post('/api/admin/demo-purge', { apply: true, confirm: 'VERWIJDER DEMO' })).json(); ok(r.ok, 'opruimen uitgevoerd')
ok(await prisma.customer.count({ where: { isDemo: true } }) === 0, 'geen demo-klanten meer')
ok(!!(await prisma.customer.findUnique({ where: { id: realC.id } })), 'echte klant blijft staan')
const m = await prisma.message.findUnique({ where: { id: real.id } }); ok(m && m.customerId === null, 'echt WhatsApp-bericht blijft (losgekoppeld van demo-klant)')
ok((await prisma.product.count()) > 0, 'producten (assortiment) blijven staan')
ok((await post('/api/admin/reset', {})).status === 403, 'demo terugzetten geblokkeerd na opruimen')
const s = await prisma.setting.findUnique({ where: { key: 'demo.purged' } }); ok(!!s, 'demo.purged gezet (seed laadt nooit meer demo)')
// opruimen testdata zodat andere suites weer met demo kunnen draaien
await prisma.setting.delete({ where: { key: 'demo.purged' } }); await prisma.message.delete({ where: { id: real.id } }); await prisma.customer.delete({ where: { id: realC.id } })
await post('/api/admin/reset', {})
await prisma.$disconnect(); console.log(f ? f + ' FAIL' : 'DEMO-PURGE: ALLES GESLAAGD'); process.exit(f ? 1 : 0)
