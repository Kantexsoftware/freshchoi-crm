import { login } from './helpers.mjs'
import { PrismaClient } from '@prisma/client'
const B = process.env.BASE || 'http://localhost:3417', prisma = new PrismaClient(); let f = 0; const ok = (c, m) => { console.log((c ? 'PASS ' : 'FAIL ') + m); if (!c) f++ }
await prisma.rateHit.deleteMany()
const req = async (ck, u, m = 'GET', b) => { const r = await fetch(B + u, { method: m, headers: { cookie: ck, 'content-type': 'application/json' }, body: b ? JSON.stringify(b) : undefined }); let j = null; try { j = await r.json() } catch {} return { s: r.status, j } }
const adm = await login(B), kan = await login(B, 'projecten@kantex.nl')
await prisma.setting.deleteMany({ where: { key: { startsWith: 'notify.seen.' } } })
const before = await req(adm, '/api/notify/feed'); ok(before.s === 200 && Array.isArray(before.j.items), 'feed bereikbaar voor kantoor/beheer')
// SSE: open stream, trigger bericht, verwacht event 'new'
const ctl = new AbortController(); const sse = await fetch(B + '/api/notify/stream', { headers: { cookie: adm }, signal: ctl.signal }); ok(sse.status === 200 && /event-stream/.test(sse.headers.get('content-type')), 'SSE-stream geopend (text/event-stream)')
let got = ''; const reader = sse.body.getReader(); const readLoop = (async () => { try { for (;;) { const { value, done } = await reader.read(); if (done) break; got += Buffer.from(value).toString() } } catch {} })()
await new Promise(r => setTimeout(r, 500)); const sim = await req(adm, '/api/inbox/simulate', 'POST', {}); await new Promise(r => setTimeout(r, 4500)); ctl.abort(); await readLoop.catch(() => {})
ok(/event: hello/.test(got) && /event: new/.test(got), 'SSE stuurt "new" bij nieuw bericht')
const a = await req(adm, '/api/notify/feed'), mine = a.j.items.filter(i => i.kind === 'ORDER'); ok(mine.length >= 1 && /^Nieuwe bestelling van .+ — \d+ regel(s)?, leverdag (maandag|dinsdag|woensdag|donderdag|vrijdag|zaterdag|zondag)$/.test(mine.at(-1).title), 'titel: ' + mine.at(-1)?.title)
const top = Math.max(...a.j.items.map(i => i.id)); await req(adm, '/api/notify/seen', 'POST', { id: top })
ok((await req(adm, '/api/notify/feed')).j.items.length === 0, 'gezien → niet opnieuw getoond (per gebruiker)')
await req(kan, '/api/notify/feed'); const other = await req(kan, '/api/notify/feed'); ok(other.s === 200 && other.j.items.length === 0 && (await req(adm, '/api/inbox/simulate', 'POST', {})).s === 200 && (await req(kan, '/api/notify/feed')).j.items.length >= 1 && (await req(adm, '/api/notify/feed')).j.items.length >= 1, 'andere gebruiker ziet het nog wel (seen is per gebruiker)')
// portaalbestelling → melding + badge
const cs = await prisma.customer.findFirst({ where: { archived: false }, orderBy: { id: 'desc' } }); await req(adm, `/api/customers/${cs.id}/portal`, 'POST', { email: 'notify.portaal@example.com', name: 'N' })
const kl = await login(B, 'notify.portaal@example.com'), cat = (await req(kl, '/api/portal/catalog')).j
const d = new Date(cat.firstDay + 'T12:00:00'); const day = (() => { for (let i = 0; i < 8; i++) { if (cat.days.includes(['zo', 'ma', 'di', 'wo', 'do', 'vr', 'za'][d.getDay()])) return d.toISOString().slice(0, 10); d.setDate(d.getDate() + 1) } })()
const b0 = (await req(adm, '/api/dashboard')).j.inbox; const po = await req(kl, '/api/portal/orders', 'POST', { deliveryDate: day, lines: [{ productId: cat.products[0].id, qty: 2 }] })
const feed = await req(adm, '/api/notify/feed'); ok(po.s === 200 && feed.j.items.some(i => i.channel === 'PORTAAL' && i.kind === 'ORDER'), 'portaalbestelling geeft melding')
ok((await req(adm, '/api/dashboard')).j.inbox === b0 + 1, 'nav-badge telt portaalbestelling mee')
ok((await req(kl, '/api/notify/feed')).s === 403, 'klant heeft geen meldingen-API')
await req(adm, '/api/users', 'POST', { email: 'notify.mag@example.com', name: 'Mag', role: 'MAGAZIJN' }); const mag = await login(B, 'notify.mag@example.com').catch(() => null); ok(!!mag, 'magazijn-login'); if (mag) ok((await req(mag, '/api/notify/feed')).s === 403, 'magazijn: 403')
const vk = await req(adm, '/api/notify/vapid'); ok(vk.s === 200 && vk.j.key.length > 60, 'VAPID-publieke sleutel beschikbaar')
ok((await req(adm, '/api/notify/subscribe', 'POST', { subscription: { endpoint: 'http://x', keys: {} } })).s === 400, 'ongeldig push-abonnement geweigerd')
ok((await req(adm, '/api/notify/subscribe', 'POST', { subscription: { endpoint: 'https://push.example.test/abc', keys: { p256dh: 'p', auth: 'a' } } })).s === 200 && (await prisma.pushSub.count()) >= 1, 'push-abonnement opgeslagen')
console.log(f ? f + ' FAIL' : 'NOTIFY: ALLES GESLAAGD'); await prisma.pushSub.deleteMany(); await prisma.$disconnect(); process.exit(f ? 1 : 0)
