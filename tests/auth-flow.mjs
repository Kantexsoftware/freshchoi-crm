// BASE=http://localhost:3000 DATABASE_URL=file:... node tests/auth-flow.mjs  (server met NUXT_DEV_SHOW_CODE=1)
import { PrismaClient } from '@prisma/client'
const BASE = process.env.BASE || 'http://localhost:3000', prisma = new PrismaClient()
let fail = 0; const ok = (c, m) => { console.log((c ? 'PASS ' : 'FAIL ') + m); if (!c) fail++ }
const post = (u, b, h = {}) => fetch(BASE + u, { method: 'POST', headers: { 'content-type': 'application/json', ...h }, body: JSON.stringify(b), redirect: 'manual' })
await prisma.rateHit.deleteMany()
ok((await fetch(BASE + '/api/orders')).status === 401, 'API zonder cookie → 401')
ok((await fetch(BASE + '/api/health')).status === 200, '/api/health publiek')
const pg = await fetch(BASE + '/', { redirect: 'manual' }); ok(pg.status === 302 && pg.headers.get('location') === '/login', 'pagina zonder sessie → redirect /login')
const known = await post('/api/auth/request', { email: 'tim@freshchoi.com' }), unk = await post('/api/auth/request', { email: 'nobody@example.com' })
ok(known.status === 200 && unk.status === 200 && JSON.stringify(await known.json()) === JSON.stringify(await unk.json()), 'onbekend e-mailadres: identiek antwoord (geen enumeratie)')
ok((await post('/api/auth/request', { email: 'tim@freshchoi.com' })).status === 429, 'rate limit 1/min → 429')
const u = await prisma.user.findUnique({ where: { email: 'tim@freshchoi.com' } })
const lc = await prisma.loginCode.findFirst({ where: { userId: u.id }, orderBy: { id: 'desc' } })
ok(lc && lc.hash.length === 64 && lc.hash !== lc.devCode, 'code gehasht opgeslagen'); ok(!(await prisma.loginCode.findFirst({ where: { user: { email: 'nobody@example.com' } } })), 'geen code voor onbekende gebruiker')
let r = await post('/api/auth/verify', { email: 'tim@freshchoi.com', code: lc.devCode === '000000' ? '111111' : '000000' }); ok(r.status === 400, 'foute code → 400')
r = await post('/api/auth/verify', { email: 'tim@freshchoi.com', code: lc.devCode }); const ck = r.headers.get('set-cookie') || ''
ok(r.status === 200 && /HttpOnly/i.test(ck) && /SameSite=Lax/i.test(ck), 'juiste code → sessie, cookie HttpOnly+SameSite=Lax' + (/Secure/i.test(ck) ? ' +Secure' : ' (Secure alleen via https/x-forwarded-proto)'))
const cookie = ck.split(';')[0]
ok((await post('/api/auth/verify', { email: 'tim@freshchoi.com', code: lc.devCode })).status === 400, 'code is eenmalig')
ok((await fetch(BASE + '/api/orders', { headers: { cookie } })).status === 200, 'API met sessie → 200')
// 5 pogingen
await prisma.rateHit.deleteMany(); await post('/api/auth/request', { email: 'projecten@kantex.nl' })
const u2 = await prisma.user.findUnique({ where: { email: 'projecten@kantex.nl' } }), c2 = await prisma.loginCode.findFirst({ where: { userId: u2.id }, orderBy: { id: 'desc' } })
const wrong = c2.devCode === '123456' ? '654321' : '123456'; for (let i = 0; i < 5; i++) await post('/api/auth/verify', { email: 'projecten@kantex.nl', code: wrong })
ok((await post('/api/auth/verify', { email: 'projecten@kantex.nl', code: c2.devCode })).status === 400, 'na 5 foute pogingen is de code geblokkeerd')
// rollen
await prisma.user.upsert({ where: { email: 'picker@test.example' }, update: { active: true, role: 'MAGAZIJN' }, create: { email: 'picker@test.example', name: 'Test Picker', role: 'MAGAZIJN' } })
await prisma.rateHit.deleteMany(); await post('/api/auth/request', { email: 'picker@test.example' })
const pu = await prisma.user.findUnique({ where: { email: 'picker@test.example' } }), pc = await prisma.loginCode.findFirst({ where: { userId: pu.id }, orderBy: { id: 'desc' } })
r = await post('/api/auth/verify', { email: 'picker@test.example', code: pc.devCode }); const pck = r.headers.get('set-cookie').split(';')[0]
for (const p of ['/api/invoices', '/api/users', '/api/admin/reset']) ok([403].includes((await fetch(BASE + p, { headers: { cookie: pck }, method: p.includes('reset') ? 'POST' : 'GET' })).status), `magazijn → 403 op ${p}`)
ok((await fetch(BASE + '/facturatie', { headers: { cookie: pck }, redirect: 'manual' })).status === 302, 'magazijn pagina /facturatie → redirect')
ok((await fetch(BASE + '/api/pick', { headers: { cookie: pck } })).status === 200, 'magazijn → /api/pick 200')
await post('/api/auth/logout', {}, { cookie }); ok((await fetch(BASE + '/api/orders', { headers: { cookie } })).status === 401, 'na logout → 401')
await prisma.user.delete({ where: { email: 'picker@test.example' } }); await prisma.$disconnect()
console.log(fail ? `${fail} FOUT(EN)` : 'AUTH: ALLES GESLAAGD'); process.exit(fail ? 1 : 0)
