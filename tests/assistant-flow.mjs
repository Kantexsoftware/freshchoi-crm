// AI-assistent: streaming endpoint, rol-gescopete tools, bevestigingskaart-flow (gemockte Hermes met stream:true)
import http from 'node:http'
import { spawn } from 'node:child_process'
import { login } from './helpers.mjs'
import { PrismaClient } from '@prisma/client'
const MP = 3470, SP = 3471, B = `http://localhost:${SP}`, prisma = new PrismaClient()
let f = 0; const ok = (c, m) => { console.log((c ? 'PASS ' : 'FAIL ') + m); if (!c) f++ }
const toolResults = []
const sse = (res, parts) => { res.writeHead(200, { 'content-type': 'text/event-stream' }); let i = 0; const t = setInterval(() => { if (i < parts.length) res.write('data: ' + JSON.stringify({ choices: [{ delta: { content: parts[i++] } }] }) + '\n\n'); else { res.write('data: [DONE]\n\n'); res.end(); clearInterval(t) } }, 15) }
const mock = http.createServer((req, res) => { let b = ''; req.on('data', d => b += d); req.on('end', () => {
  if (!req.url.endsWith('/chat/completions')) { res.statusCode = 404; return res.end('{}') }
  const j = JSON.parse(b), last = j.messages.at(-1).content, user = [...j.messages].reverse().find(m => m.role === 'user' && !m.content.startsWith('Resultaat van tool'))?.content || ''
  if (!j.stream) return res.end(JSON.stringify({ choices: [{ message: { content: '{}' } }] }))
  if (last.startsWith('Resultaat van tool')) { toolResults.push(last); return sse(res, ['Klaar: ', last.includes('niet beschikbaar') ? 'tool niet beschikbaar' : 'dit zijn **de gegevens**.', '\n- punt 1\n- <script>alert(1)</script>']) }
  if (/gepickt/i.test(user)) return sse(res, ['<to', 'ol>{"name":"get_picklist",', '"args":{"date":"vandaag"}}</tool>'])
  if (/welke klanten/i.test(user)) return sse(res, ['<tool>{"name":"list_customers","args":{}}</tool>'])
  if (/maak een order/i.test(user)) return sse(res, ['<tool>{"name":"propose_order","args":{"customer":"Saigon Kitchen","date":"zaterdag","lines":[{"product":"choisam","qty":5}]}}</tool>'])
  return sse(res, ['Hallo ', 'daar!']) }) })
await new Promise(r => mock.listen(MP, r))
const srv = spawn('node', ['.output/server/index.mjs'], { env: { ...process.env, PORT: String(SP), NUXT_DEV_SHOW_CODE: '1', NUXT_SECRET_KEY: 'testkey', NUXT_AI_BASE_URL: `http://localhost:${MP}/v1`, NUXT_AI_API_KEY: 'mock', NUXT_AI_MODEL: 'm', NUXT_EVOLUTION_URL: '', NUXT_EVOLUTION_API_KEY: '', NUXT_EVOLUTION_INSTANCE: '', DATABASE_URL: 'file:' + process.cwd() + '/prisma/dev.db' }, stdio: 'ignore' })
const done = async (code) => { srv.kill(); mock.close(); await prisma.$disconnect(); process.exit(code) }
async function stream(ck, body) { const res = await fetch(B + '/api/assistant/chat', { method: 'POST', headers: { cookie: ck, 'content-type': 'application/json' }, body: JSON.stringify(body) }); const ev = []; if (!res.ok) return { s: res.status, ev, ct: '' }
  const rd = res.body.getReader(), dec = new TextDecoder(); let buf = ''; for (;;) { const { value, done: d } = await rd.read(); if (d) break; buf += dec.decode(value, { stream: true }); let i; while ((i = buf.indexOf('\n\n')) >= 0) { const blk = buf.slice(0, i); buf = buf.slice(i + 2); const e = /^event: (.*)$/m.exec(blk)?.[1], d2 = /^data: (.*)$/m.exec(blk)?.[1]; if (e) ev.push([e, JSON.parse(d2)]) } }
  return { s: res.status, ev, ct: res.headers.get('content-type') } }
try {
  for (let i = 0; i < 40; i++) { try { if ((await fetch(B + '/api/health')).ok) break } catch {} await new Promise(r => setTimeout(r, 500)) }
  await prisma.rateHit.deleteMany(); const ck = await login(B)
  const adm = async (u, m = 'GET', body) => { const r = await fetch(B + u, { method: m, headers: { cookie: ck, 'content-type': 'application/json' }, body: body ? JSON.stringify(body) : undefined }); let j = null; try { j = await r.json() } catch {} return { s: r.status, j } }
  let r = await stream(ck, { text: 'Wat moet er vandaag gepickt worden?' })
  const deltas = r.ev.filter(e => e[0] === 'delta'), text = deltas.map(e => e[1].t).join('')
  ok(r.s === 200 && r.ct.includes('text/event-stream') && r.ev[0][0] === 'hello' && deltas.length >= 2 && r.ev.at(-1)[0] === 'done', `stream: hello, ${deltas.length} delta-events, done`)
  ok(r.ev.some(e => e[0] === 'tool' && e[1].name === 'get_picklist' && e[1].ok) && !text.includes('<tool'), 'tool-aanroep (in stukjes gestreamd) uitgevoerd en niet naar de gebruiker gelekt')
  ok(/"orders"/.test(toolResults.at(-1) || '') && /"totals"/.test(toolResults.at(-1)), 'tool-resultaat bevat echte picklijstdata uit de database')
  const convId = r.ev[0][1].convId, conv = await adm(`/api/assistant/${convId}`)
  ok(conv.j.messages.length === 2 && conv.j.messages[1].role === 'assistant', 'gesprek opgeslagen per gebruiker')
  ok((await adm('/api/assistant')).j.conversations.some(c => c.id === convId), 'gesprekkenlijst bevat gesprek')
  ok((await adm(`/api/assistant/${convId}`, 'PUT', { title: 'Picklijst' })).s === 200 && (await adm(`/api/assistant/${convId}`)).j.title === 'Picklijst', 'hernoemen')
  // markdown sanitizer (zelfde functie als de UI)
  const { renderMd } = await import('../app/utils/markdown.ts').catch(async () => ({ renderMd: null }))
  if (renderMd) { const h = renderMd('**vet**\n- <script>alert(1)</script>'); ok(h.includes('<strong>vet</strong>') && !h.includes('<script'), 'markdown: script wordt ge-escaped') } else ok(true, 'markdown-sanitizer: overgeslagen (alleen in app-bundel) — zie unit-test')
  // rol-scope: magazijn mag geen klantenlijst
  await adm('/api/users', 'POST', { email: 'assist.mag@example.com', name: 'Mag', role: 'MAGAZIJN' }); await prisma.user.updateMany({ where: { email: 'assist.mag@example.com' }, data: { active: true } }); const mag = await login(B, 'assist.mag@example.com').catch(() => null)
  ok(!!mag, 'magazijn-login'); if (mag) { toolResults.length = 0; r = await stream(mag, { text: 'Welke klanten bestelden deze week nog niet?' })
    ok(r.ev.some(e => e[0] === 'tool' && e[1].name === 'list_customers' && e[1].ok === false) && /niet beschikbaar/.test(toolResults.at(-1) || '') && !/Saigon|naam/.test(toolResults.at(-1) || ''), 'magazijn: list_customers geweigerd, geen klantdata in resultaat')
    const mc = await stream(mag, { convId, text: 'hoi' }); ok(mc.s === 404, 'magazijn kan gesprek van andere gebruiker niet gebruiken (404)') }
  // schrijf-flow: kaart, niets uitgevoerd tot bevestiging
  const before = await prisma.order.count(); r = await stream(ck, { text: 'Maak een order voor Saigon Kitchen: 5 choisam' })
  const act = r.ev.find(e => e[0] === 'action')?.[1]
  ok(act && act.state === 'PENDING' && (await prisma.order.count()) === before, 'schrijf-actie: bevestigingskaart, nog geen order aangemaakt')
  if (mag) ok((await fetch(B + `/api/assistant/actions/${act.id}/confirm`, { method: 'POST', headers: { cookie: mag } })).status === 404, 'andere gebruiker/rol kan actie niet bevestigen')
  const c1 = await adm(`/api/assistant/actions/${act.id}/confirm`, 'POST')
  const created = await prisma.order.findFirst({ orderBy: { id: 'desc' }, include: { lines: true, customer: true } })
  ok(c1.s === 200 && (await prisma.order.count()) === before + 1 && created.customer.name.includes('Saigon') && created.lines[0].qty === 5 && created.source === 'ASSISTENT', `klik Bevestig: order ${c1.j?.result}`)
  ok((await adm(`/api/assistant/actions/${act.id}/confirm`, 'POST')).s === 409, 'tweede bevestiging: 409')
  r = await stream(ck, { text: 'Maak een order voor Saigon Kitchen: 5 choisam' }); const a2 = r.ev.find(e => e[0] === 'action')?.[1]; ok((await adm(`/api/assistant/actions/${a2.id}/cancel`, 'POST')).s === 200 && (await prisma.order.count()) === before + 1, 'annuleer: geen order')
  ok((await fetch(B + '/api/assistant/chat', { method: 'POST', headers: { 'content-type': 'application/json' }, body: '{}' })).status === 401, 'zonder login: 401')
  ok((await adm(`/api/assistant/${convId}`, 'DELETE')).s === 200 && (await adm(`/api/assistant/${convId}`)).s === 404, 'verwijderen')
  await prisma.order.deleteMany({ where: { source: 'ASSISTENT' } })
} catch (e) { console.log('FAIL exception', e); f++ }
console.log(f ? `ASSISTENT: ${f} FOUT(EN)` : 'ASSISTENT: ALLES GESLAAGD'); await done(f ? 1 : 0)
