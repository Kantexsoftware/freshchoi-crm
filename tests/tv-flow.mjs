// TV-kiosk: token (alleen hash opgeslagen), alleen-lezen, SSE, intrekken, geen gevoelige velden
import { login } from './helpers.mjs'
const B = process.env.BASE || 'http://localhost:3417'
let f = 0; const ok = (c, m) => { console.log((c ? 'PASS ' : 'FAIL ') + m); if (!c) f++ }
const ck = await login(B), hdr = { cookie: ck, 'content-type': 'application/json' }
const g = (u, h = {}) => fetch(B + u, { headers: h })
ok((await g('/api/tv/data')).status === 401, 'zonder token: 401')
ok((await g('/api/tv/data?token=' + 'a'.repeat(48))).status === 401, 'fout token: 401')
const mk = await (await fetch(B + '/api/admin/tv', { method: 'POST', headers: hdr, body: JSON.stringify({ action: 'create' }) })).json()
ok(/^[a-f0-9]{48}$/.test(mk.token) && mk.url.includes('/tv?token='), 'token gegenereerd (48 hex) + link')
const r = await g('/api/tv/data?token=' + mk.token); const d = await r.json()
ok(r.status === 200 && d.today && 'orders' in d.today && Array.isArray(d.shortages) && Array.isArray(d.ticker) && Array.isArray(d.routes), `data: ${d.today?.orders} orders vandaag, ${d.shortages?.length} tekorten, ${d.ticker?.length} ticker, ${d.routes?.length} ritten`)
ok(!/price|prijs|phone|telefoon|email|@/i.test(JSON.stringify(d).replace(/\d{4}-\d{2}-\d{2}T[\d:.Z]+/g, '')), 'geen prijzen/telefoon/e-mail in TV-data')
ok((await fetch(B + '/api/tv/data?token=' + mk.token, { method: 'POST', redirect: 'manual' })).status !== 200, 'schrijven niet mogelijk (alleen GET)')
ok((await fetch(B + '/api/orders', { headers: { 'x-tv-token': mk.token } })).status === 401, 'token geeft geen toegang tot andere API')
ok((await g('/tv')).status === 200, '/tv pagina publiek bereikbaar (zonder data)')
// SSE
const ac = new AbortController(), s = await fetch(B + '/api/tv/stream?token=' + mk.token, { signal: ac.signal }); const rd = s.body.getReader(); let txt = ''
const t0 = Date.now(); while (Date.now() - t0 < 8000 && !txt.includes('event: data')) { const { value, done } = await rd.read(); if (done) break; txt += new TextDecoder().decode(value) }
ok(s.status === 200 && s.headers.get('content-type').includes('text/event-stream') && txt.includes('event: data'), 'SSE levert data-event'); ac.abort()
ok((await g('/api/tv/stream?token=bad')).status === 401, 'SSE met fout token: 401')
const st = await (await g('/api/admin/tv', { cookie: ck })).json(); ok(st.active === true && !JSON.stringify(st).includes(mk.token), 'status actief, token niet terug te lezen')
const mk2 = await (await fetch(B + '/api/admin/tv', { method: 'POST', headers: hdr, body: JSON.stringify({ action: 'create' }) })).json()
ok((await g('/api/tv/data?token=' + mk.token)).status === 401 && (await g('/api/tv/data?token=' + mk2.token)).status === 200, 'nieuw token vervangt oud')
await fetch(B + '/api/admin/tv', { method: 'POST', headers: hdr, body: JSON.stringify({ action: 'revoke' }) })
ok((await g('/api/tv/data?token=' + mk2.token)).status === 401, 'ingetrokken token: 401')
console.log(f ? `TV: ${f} FOUT(EN)` : 'TV: ALLES GESLAAGD'); process.exit(f ? 1 : 0)
