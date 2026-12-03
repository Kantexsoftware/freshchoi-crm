// Chat/AI-flow met gemockte Evolution + Hermes; eigen serverinstantie zodat de isDemo-guard actief is (geen NUXT_ALLOW_DEMO_SEND).
import http from 'node:http'
import { spawn } from 'node:child_process'
import { login } from './helpers.mjs'
import { PrismaClient } from '@prisma/client'
process.env.NONCE = String(Date.now()).slice(-5)
const MP = 3460, SP = 3461, B = `http://localhost:${SP}`, prisma = new PrismaClient()
let f = 0; const ok = (c, m) => { console.log((c ? 'PASS ' : 'FAIL ') + m); if (!c) f++ }
const hits = []
const mock = http.createServer((req, res) => { let b = ''; req.on('data', d => b += d); req.on('end', () => { hits.push({ u: req.url, b }); res.setHeader('content-type', 'application/json')
  if (req.url.startsWith('/instance/connectionState')) return res.end(JSON.stringify({ instance: { state: 'open' } }))
  if (req.url.startsWith('/message/sendText')) return res.end(JSON.stringify({ key: { id: 'SENT' + Date.now() + hits.length }, status: 'PENDING' }))
  if (req.url.startsWith('/chat/findMessages')) return res.end(JSON.stringify({ messages: { total: 2, records: [
    { key: { id: 'CU1', fromMe: false, remoteJid: '123@lid', remoteJidAlt: process.env.CUST_JID }, pushName: 'Klant', message: { conversation: 'Hoi, graag morgen 2 dozen choisam ' + process.env.NONCE }, messageTimestamp: Math.floor(Date.now() / 1000) - 600 },
    { key: { id: 'CU2', fromMe: false, remoteJid: process.env.CUST_JID }, message: { extendedTextMessage: { text: 'En 1 doos kailan ' + process.env.NONCE } }, messageTimestamp: Math.floor(Date.now() / 1000) - 300 },
    { key: { id: 'CU3', fromMe: true, remoteJid: process.env.CUST_JID }, message: { conversation: 'eigen bericht' }, messageTimestamp: Math.floor(Date.now() / 1000) - 200 }] } }))
  if (req.url.endsWith('/chat/completions')) { const t = JSON.parse(b).messages.map(m => m.content).join('\n'); const incoming = (t.match(/"""([\s\S]*?)"""/) || [])[1] || ''
    let out = { reply: 'Bedankt! Genoteerd. Klopt dit?', intent: 'ORDER', confidence: 0.95, needsHuman: false, reason: '' }
    if (/klacht|beschadigd/i.test(incoming)) out = { reply: 'Vervelend, we bellen u.', intent: 'COMPLAINT', confidence: 0.9, needsHuman: true, reason: 'klacht' }
    else if (/wijzig|liever/i.test(incoming)) out = { reply: 'Ik pas het aan naar 9 dozen choisam. Akkoord?', intent: 'CHANGE', confidence: 0.9, needsHuman: false, reason: '', change: { order: null, lines: [{ product: 'Choi sum', qty: 9 }] } }
    else if (/leverdagen|wanneer/i.test(incoming)) out = { reply: 'Wij leveren ma t/m za.', intent: 'QUESTION', confidence: 0.92, needsHuman: false, reason: '' }
    else if (/rare vraag/i.test(incoming)) out = { reply: 'Hm.', intent: 'QUESTION', confidence: 0.3, needsHuman: false, reason: 'onzeker' }
    return res.end(JSON.stringify({ choices: [{ message: { content: JSON.stringify(out) } }] })) }
  res.statusCode = 404; res.end('{}') }) })
await new Promise(r => mock.listen(MP, r))
const cust = await prisma.customer.findFirst({ where: { archived: false, channel: 'WHATSAPP', NOT: { phone: { contains: '*' } } }, orderBy: { id: 'asc' } })
const jid = cust.phone.replace(/\D/g, '').replace(/^0/, '31') + '@s.whatsapp.net'
const srv = spawn('node', ['.output/server/index.mjs'], { env: { ...process.env, PORT: String(SP), NUXT_ALLOW_DEMO_SEND: '', NUXT_DEV_SHOW_CODE: '1', NUXT_SECRET_KEY: 'testkey', NUXT_AI_BASE_URL: `http://localhost:${MP}/v1`, NUXT_AI_API_KEY: 'mock', NUXT_AI_MODEL: 'm', NUXT_EVOLUTION_URL: '', NUXT_EVOLUTION_API_KEY: '', NUXT_EVOLUTION_INSTANCE: '', CUST_JID: jid, DATABASE_URL: 'file:' + process.cwd() + '/prisma/dev.db' }, stdio: 'ignore' })
const done = async (code) => { srv.kill(); mock.close(); await prisma.$disconnect(); process.exit(code) }
try {
  for (let i = 0; i < 40; i++) { try { if ((await fetch(B + '/api/health')).ok) break } catch {} await new Promise(r => setTimeout(r, 500)) }
  process.env.CUST_JID = jid
  await prisma.rateHit.deleteMany(); const ck = await login(B)
  const req = async (u, method = 'GET', body) => { const r = await fetch(B + u, { method, headers: { cookie: ck, 'content-type': 'application/json' }, body: body ? JSON.stringify(body) : undefined }); let j = null; try { j = await r.json() } catch {} return { s: r.status, j } }
  const set = (o) => req('/api/settings', 'PUT', o)
  await set({ 'evolution.baseUrl': `http://localhost:${MP}`, 'evolution.apiKey': 'mock', 'evolution.instance': 'freshchoi', 'wa.mode': 'ALLES', 'ai.intake': '0', 'ai.autoReply': 'CONCEPT', 'ai.hours': '00:00-23:59' })
  await prisma.message.deleteMany({ where: { extId: { in: ['CU1', 'CU2', 'CU3', 'IN1', 'IN2', 'IN3', 'IN4', 'IN6'] } } })
  await prisma.customer.update({ where: { id: cust.id }, data: { isDemo: false, aiMode: '', needsHuman: false, aiDraft: '' } })
  // --- catch-up met opgenomen findMessages-vorm
  let r = await req('/api/admin/wa-catchup', 'POST', {}); ok(r.s === 200 && r.j.ok && r.j.ingested === 2, `catch-up: 2 nieuwe berichten (fromMe genegeerd, @lid via remoteJidAlt) → ${JSON.stringify(r.j)}`)
  ok(hits.some(h => h.u.startsWith('/chat/findMessages/freshchoi')) && JSON.parse(hits.find(h => h.u.startsWith('/chat/findMessages')).b).where.key.fromMe === false, 'findMessages-aanroep met fromMe=false')
  ok((await prisma.message.count({ where: { extId: { in: ['CU1', 'CU2'] }, customerId: cust.id } })) === 2, 'berichten gekoppeld aan klant')
  r = await req('/api/admin/wa-catchup', 'POST', {}); ok(r.j.ingested === 0, 'catch-up idempotent (dedupe op key.id)')
  // --- webhook MESSAGES_UPSERT → AI-concept
  const S = 'whsec-test'; await set({ 'evolution.webhookSecret': S })
  const hook = (event, data) => fetch(B + '/api/webhooks/evolution', { method: 'POST', headers: { 'x-webhook-secret': S, 'content-type': 'application/json' }, body: JSON.stringify({ event, data }) }).then(r => r.json())
  const up = (id, text) => hook('messages.upsert', [{ key: { id, fromMe: false, remoteJid: jid }, message: { conversation: text }, messageTimestamp: Math.floor(Date.now() / 1000) }])
  await up('IN1', 'Hoi, morgen 3 dozen choisam'); await new Promise(r => setTimeout(r, 1500))
  let c = await prisma.customer.findUnique({ where: { id: cust.id } }); ok(/Genoteerd/.test(c.aiDraft), 'modus concept: AI-concept klaar in composer, niet verstuurd')
  const sendsBefore = hits.filter(h => h.u.startsWith('/message/sendText')).length
  // --- versturen via chat + ✓/✓✓ via MESSAGES_UPDATE
  r = await req(`/api/chats/${cust.id}/send`, 'POST', { text: c.aiDraft }); ok(r.s === 200 && r.j.sendStatus === 'VERZONDEN' && r.j.deliveryState === 'SENT' && r.j.waId, `chat-verzending via sendText → ✓ (${r.j.waId})`)
  ok(hits.filter(h => h.u.startsWith('/message/sendText')).length === sendsBefore + 1 && (await prisma.customer.findUnique({ where: { id: cust.id } })).aiDraft === '', 'concept gewist na verzenden')
  await hook('messages.update', [{ keyId: r.j.waId, status: 'DELIVERY_ACK' }]); ok((await prisma.message.findFirst({ where: { waId: r.j.waId } })).deliveryState === 'DELIVERED', 'MESSAGES_UPDATE DELIVERY_ACK → ✓✓')
  await hook('messages.update', [{ keyId: r.j.waId, status: 'SERVER_ACK' }]); ok((await prisma.message.findFirst({ where: { waId: r.j.waId } })).deliveryState === 'DELIVERED', 'status gaat nooit terug')
  await hook('messages.update', [{ keyId: r.j.waId, status: 'READ' }]); ok((await prisma.message.findFirst({ where: { waId: r.j.waId } })).deliveryState === 'READ', 'READ → blauw')
  const chat = await req(`/api/chats/${cust.id}`); ok(chat.s === 200 && chat.j.messages.some(m => m.direction === 'OUT' && m.state === 'READ') && chat.j.messages.some(m => m.order), 'chat-API: bubbels, status en order-chip')
  const list = await req('/api/chats?filter=ORDERS'); ok(list.j.chats.some(x => x.key === String(cust.id)), 'chatlijst filter Orders')
  // --- per-chat modus AUTO
  await req(`/api/chats/${cust.id}`, 'PUT', { aiMode: 'AUTO' }); let n = hits.filter(h => h.u.startsWith('/message/sendText')).length
  await up('IN2', 'Welke leverdagen hebben jullie?'); await new Promise(r => setTimeout(r, 1500))
  let am = await prisma.message.findFirst({ where: { customerId: cust.id, byAi: true }, orderBy: { id: 'desc' } }); ok(am && /ma t\/m za/.test(am.body) && hits.filter(h => h.u.startsWith('/message/sendText')).length === n + 1, 'AUTO: vraag automatisch beantwoord, bericht gemarkeerd als AI')
  await up('IN3', 'Mijn doos was beschadigd, klacht!'); await new Promise(r => setTimeout(r, 1500)); c = await prisma.customer.findUnique({ where: { id: cust.id } })
  ok(c.needsHuman && hits.filter(h => h.u.startsWith('/message/sendText')).length === n + 1 && c.aiDraft, 'klacht → Mens nodig, NIET automatisch verstuurd, concept bewaard')
  await req(`/api/chats/${cust.id}`, 'PUT', { needsHuman: false }); await up('IN4', 'rare vraag hoor'); await new Promise(r => setTimeout(r, 1500))
  ok(hits.filter(h => h.u.startsWith('/message/sendText')).length === n + 1, 'lage zekerheid → geen auto-verzending (concept)')
  await prisma.message.updateMany({ where: { customerId: cust.id, byAi: true }, data: { receivedAt: new Date(Date.now() - 2 * 3600_000) } })
  // --- wijzigingsvoorstel (CHANGE)
  await req(`/api/chats/${cust.id}`, 'PUT', { aiMode: 'CONCEPT' }); n = hits.filter(h => h.u.startsWith('/message/sendText')).length
  await prisma.order.create({ data: { customerId: cust.id, deliveryDate: '2026-12-07', status: 'NOG_BEVESTIGEN', number: 9990 + Math.floor(Math.random() * 9), lines: { create: [{ productId: (await prisma.product.findFirst({ where: { name: 'Choi sum' } })).id, qty: 4 }] } } }).catch(() => {})
  await up('IN6', 'Wijzig graag mijn order naar meer choisam'); await new Promise(r => setTimeout(r, 1500))
  let chat2 = await req(`/api/chats/${cust.id}`); const pm = chat2.j.messages.find(m => m.proposal?.state === 'OPEN')
  ok(pm && pm.proposal.changes[0].to === 9 && pm.proposal.editable && hits.filter(h => h.u.startsWith('/message/sendText')).length === n, 'CHANGE: voorstelkaart, niets automatisch uitgevoerd/verstuurd')
  await prisma.orderLine.updateMany({ where: { orderId: pm.proposal.orderId }, data: { picked: 1 } }); chat2 = await req(`/api/chats/${cust.id}`); const blocked = await req(`/api/chats/${cust.id}/apply`, 'POST', { messageId: pm.id })
  ok(blocked.s === 409 && chat2.j.messages.find(m => m.id === pm.id).proposal.editable === false, 'na start picken: voorstel 409 en niet editable')
  await prisma.orderLine.updateMany({ where: { orderId: pm.proposal.orderId }, data: { picked: 0 } })
  const ap = await req(`/api/chats/${cust.id}/apply`, 'POST', { messageId: pm.id }); const ln = await prisma.orderLine.findFirst({ where: { orderId: pm.proposal.orderId, productId: pm.proposal.changes[0].productId } })
  ok(ap.s === 200 && ln.qty === 9 && !!(await prisma.orderEvent.findFirst({ where: { orderId: pm.proposal.orderId, text: { contains: 'Wijziging via chat' } } })), 'klik "Pas toe": regel 9 + logboek')
  ok((await req(`/api/chats/${cust.id}/apply`, 'POST', { messageId: pm.id })).s === 409, 'tweede keer toepassen: 409')
  await prisma.message.deleteMany({ where: { extId: 'IN6' } }); await prisma.order.deleteMany({ where: { number: { gte: 9990 } } })
  // --- isDemo guard
  await prisma.customer.update({ where: { id: cust.id }, data: { isDemo: true, aiMode: 'AUTO', needsHuman: false } }); n = hits.filter(h => h.u.startsWith('/message/sendText')).length
  r = await req(`/api/chats/${cust.id}/send`, 'POST', { text: 'test naar demo' }); ok(r.j.sendStatus === 'NIET_VERZONDEN' && /demo-klant: niet verzonden/.test(r.j.sendNote) && hits.filter(h => h.u.startsWith('/message/sendText')).length === n, `isDemo: handmatig versturen geblokkeerd (${r.j.sendNote}), geen sendText-call`)
  await hook('messages.upsert', [{ key: { id: 'IN5', fromMe: false, remoteJid: jid }, message: { conversation: 'Welke leverdagen?' }, messageTimestamp: Math.floor(Date.now() / 1000) }]); await new Promise(r => setTimeout(r, 1500))
  ok(hits.filter(h => h.u.startsWith('/message/sendText')).length === n, 'isDemo: AUTO-modus verstuurt nooit, valt terug op concept')
  await prisma.message.deleteMany({ where: { extId: 'IN5' } })
  await prisma.customer.update({ where: { id: cust.id }, data: { isDemo: false, aiMode: '', needsHuman: false, aiDraft: '' } })
  console.log(f ? f + ' FAIL' : 'CHAT: ALLES GESLAAGD'); await done(f ? 1 : 0)
} catch (e) { console.error(e); await done(1) }
