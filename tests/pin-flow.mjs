import { PrismaClient } from '@prisma/client'
import { login } from './helpers.mjs'
const B = process.env.BASE || 'http://localhost:3417', prisma = new PrismaClient(); let f = 0
const ok = (c, m) => { console.log((c ? 'PASS ' : 'FAIL ') + m); if (!c) f++ }
const post = (path, body, ck) => fetch(B + path, { method: 'POST', headers: { 'content-type': 'application/json', ...(ck ? { cookie: ck } : {}) }, body: JSON.stringify(body) })
const admin = await login(B)
const email = 'pin-test@example.com'; await prisma.user.deleteMany({ where: { email } })
await post('/api/users', { name: 'Pin Test', email, role: 'KANTOOR' }, admin)
const u = await prisma.user.findUnique({ where: { email } }); ok(u.pinHash === '', 'nieuwe gebruiker heeft nog geen PIN')
const r = await (await post(`/api/users/${u.id}/pin`, {}, admin)).json(); ok(/^\d{6}$/.test(r.pin), 'BEHEER genereert PIN (eenmalig getoond)')
const u2 = await prisma.user.findUnique({ where: { email } }); ok(u2.pinHash.startsWith('s1$') && !u2.pinHash.includes(r.pin), 'PIN als scrypt-hash opgeslagen')
await prisma.rateHit.deleteMany()
let x = await post('/api/auth/pin', { email, pin: r.pin }); ok(x.status === 200 && /fc_session=/.test(x.headers.get('set-cookie')) && /HttpOnly/i.test(x.headers.get('set-cookie')), 'juiste PIN → sessiecookie (HttpOnly)')
const ck = x.headers.get('set-cookie').split(';')[0]; ok((await fetch(B + '/api/auth/me', { headers: { cookie: ck } })).status === 200, 'sessie werkt')
x = await post('/api/users/' + u.id + '/pin', {}, ck); ok(x.status === 403 || x.status === 401, 'KANTOOR mag geen PINs resetten (' + x.status + ')')
x = await post('/api/auth/pin', { email, pin: '000000' }); ok(x.status === 400, 'foute PIN → 400')
x = await post('/api/auth/pin', { email: 'bestaat-niet@example.com', pin: '000000' }); ok(x.status === 400, 'onbekend e-mail → zelfde 400')
for (let i = 0; i < 3; i++) await post('/api/auth/pin', { email, pin: '111111' })
x = await post('/api/auth/pin', { email, pin: '222222' }); ok(x.status === 400, '5e foute poging → 400')
x = await post('/api/auth/pin', { email, pin: r.pin }); ok(x.status === 423, 'lockout: juiste PIN na 5 fouten geweigerd (' + x.status + ')')
await prisma.user.update({ where: { id: u.id }, data: { pinLockedUntil: new Date(Date.now() - 1000) } })
x = await post('/api/auth/pin', { email, pin: r.pin }); ok(x.status === 200, 'na 15 min lockout vervalt → inloggen kan weer')
// alleen PIN, zonder e-mailadres
await prisma.rateHit.deleteMany()
x = await post('/api/auth/pin', { pin: r.pin }); const js = await x.json(); ok(x.status === 200 && js.user?.email === email && /fc_session=/.test(x.headers.get('set-cookie') || ''), 'alleen PIN (geen e-mail) → ingelogd als juiste gebruiker')
x = await post('/api/auth/pin', { pin: '000001' }); ok(x.status === 400, 'alleen PIN, onbekende PIN → 400')
const other = await prisma.user.findFirst({ where: { email: { not: email }, role: 'BEHEER' } })
x = await post(`/api/users/${other.id}/pin`, { pin: r.pin }, admin); ok(x.status === 409, 'dubbele PIN bij andere gebruiker geweigerd (409)')
await prisma.user.update({ where: { id: u.id }, data: { active: false } }); await prisma.rateHit.deleteMany()
x = await post('/api/auth/pin', { pin: r.pin }); ok(x.status === 400, 'gedeactiveerde gebruiker kan niet met PIN inloggen')
await prisma.user.update({ where: { id: u.id }, data: { active: true } })
await prisma.rateHit.deleteMany(); let last = 0; for (let i = 0; i < 12; i++) last = (await post('/api/auth/pin', { pin: '123457' })).status; ok(last === 429, 'IP-rate-limit na 10 pogingen → 429')
await prisma.rateHit.deleteMany()
// bootstrap: via de boot-functie
process.env.NUXT_BOOTSTRAP_PINS = `${email}:654321,projecten@kantex.nl:123456`
await prisma.user.update({ where: { id: u.id }, data: { pinHash: '' } })
console.log('(bootstrap getest via server-herstart in tests/pin-bootstrap.sh)')
await prisma.user.deleteMany({ where: { email } }); await prisma.$disconnect(); console.log(f ? f + ' FAIL' : 'PIN: ALLES GESLAAGD'); process.exit(f ? 1 : 0)
