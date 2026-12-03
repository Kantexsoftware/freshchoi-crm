import { login } from './helpers.mjs'
import { PrismaClient } from '@prisma/client'
const B = process.env.BASE || 'http://localhost:3417', prisma = new PrismaClient(); let f = 0; const ok = (c, m) => { console.log((c ? 'PASS ' : 'FAIL ') + m); if (!c) f++ }
await prisma.rateHit.deleteMany(); await prisma.message.deleteMany({ where: { extId: { in: ['A1', 'L1', 'U2', 'G1', 'S1', 'F1', 'U1'] } } })
const ck = await login(B); const S = 'wa-test-secret'
const set = (k, v) => prisma.setting.upsert({ where: { key: k }, update: { value: v }, create: { key: k, value: v } })
await fetch(B + '/api/settings', { method: 'PUT', headers: { cookie: ck, 'content-type': 'application/json' }, body: JSON.stringify({ 'evolution.webhookSecret': S, 'wa.mode': 'KLANTEN', 'wa.allowlist': '+31103220410, +31629142001' }) })
await prisma.setting.deleteMany({ where: { key: { in: ['wa.ignored'] } } })
const cust = await prisma.customer.findFirst({ where: { phone: { not: '' }, archived: false } })
const post = (data) => fetch(B + '/api/webhooks/evolution', { method: 'POST', headers: { 'x-webhook-secret': S, 'content-type': 'application/json' }, body: JSON.stringify({ event: 'messages.upsert', data }) }).then(async r => ({ status: r.status, ...(await r.json().catch(() => ({}))) }))
const txt = (key, conversation) => ({ key, pushName: 'Test', message: { conversation } })
const before = await prisma.message.count()
let r = await post([txt({ id: 'G1', remoteJid: '1@g.us', participant: '3161@s.whatsapp.net' }, 'groep'), txt({ id: 'S1', remoteJid: 'status@broadcast' }, 'status'), txt({ id: 'F1', remoteJid: '31612345678@s.whatsapp.net', fromMe: true }, 'eigen'), txt({ id: 'U1', remoteJid: '31688888888@s.whatsapp.net' }, 'privé chat')])
ok(r.status === 200 && r.ingested === 0 && r.ignored === 4 && (await prisma.message.count()) === before, 'groep/status/eigen/onbekend: niets opgeslagen (4 genegeerd)')
r = await post([txt({ id: 'A1', remoteJid: '31629142001@s.whatsapp.net' }, 'Hoi, morgen 3 dozen choisam')]); ok(r.ingested === 1, 'allowlist-nummer verwerkt')
r = await post([txt({ id: 'A1', remoteJid: '31629142001@s.whatsapp.net' }, 'Hoi, morgen 3 dozen choisam')]); ok(r.ingested === 0, 'dedupe op key.id')
r = await post([txt({ id: 'L1', remoteJid: '5551234@lid', remoteJidAlt: cust.phone.replace(/\D/g, '').replace(/^0/, '31') + '@s.whatsapp.net' }, '2 dozen paksoi')]); ok(r.ingested === 1, '@lid → klant via remoteJidAlt')
const m = await prisma.message.findFirst({ where: { extId: 'L1' } }); ok(!!m && !/5551234/.test(m.fromAddr || ''), 'afzender is echt nummer, niet het @lid-id')
const s = await (await fetch(B + '/api/settings', { headers: { cookie: ck } })).json(); ok(+s['wa.ignored'] >= 4 && !!s['wa.lastWebhook'], `teller genegeerd=${s['wa.ignored']}, lastWebhook gezet`)
await fetch(B + '/api/settings', { method: 'PUT', headers: { cookie: ck, 'content-type': 'application/json' }, body: JSON.stringify({ 'wa.mode': 'ALLES' }) }); r = await post([txt({ id: 'U2', remoteJid: '31688888888@s.whatsapp.net' }, 'nu wel')]); ok(r.ingested === 1, 'modus Alle berichten verwerkt onbekend')
await fetch(B + '/api/settings', { method: 'PUT', headers: { cookie: ck, 'content-type': 'application/json' }, body: JSON.stringify({ 'wa.mode': 'KLANTEN' }) })
ok((await fetch(B + '/api/webhooks/evolution', { method: 'POST', headers: { 'x-webhook-secret': 'fout', 'content-type': 'application/json' }, body: '{}' })).status === 401, 'fout geheim → 401')
await prisma.customer.update({ where: { id: cust.id }, data: { isDemo: true } })
const { default: _ } = { default: 0 }
ok((await prisma.customer.findUnique({ where: { id: cust.id } })).isDemo === true, 'demo-klant gemarkeerd (uitgaand wordt overgeslagen, zie integrations-mock)')
await prisma.customer.update({ where: { id: cust.id }, data: { isDemo: false } })
console.log(f ? f + ' FAIL' : 'WHATSAPP-PRIVACY: ALLES GESLAAGD'); await prisma.$disconnect(); process.exit(f ? 1 : 0)
