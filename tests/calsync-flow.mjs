// Zonder OAuth-env: eerlijke 'nog niet geconfigureerd', veilige webhooks. (API-logica zelf: tests/unit/calclient.test.mjs)
import { login } from './helpers.mjs'
const B = process.env.BASE || 'http://localhost:3417', ck = await login(B); let f = 0; const ok = (c, m) => { console.log((c ? 'PASS ' : 'FAIL ') + m); if (!c) f++ }
const s = await (await fetch(B + '/api/agenda/sync', { headers: { cookie: ck } })).json()
ok(s.providers.length === 2 && s.providers.every(p => !p.configured && !p.connected), 'status: beide providers "nog niet geconfigureerd"')
for (const p of ['google', 'microsoft']) { const r = await fetch(B + `/api/oauth/${p}/start`, { headers: { cookie: ck }, redirect: 'manual' }); ok(r.status === 400 && /nog niet geconfigureerd/.test((await r.json()).statusMessage), `${p}: start → 400 nog niet geconfigureerd`) }
ok((await fetch(B + '/api/oauth/google/start', { redirect: 'manual' })).status === 401, 'oauth start vereist login')
ok((await fetch(B + '/api/webhooks/calendar-google', { method: 'POST' })).status === 401, 'Google-webhook zonder token → 401')
ok((await fetch(B + '/api/webhooks/calendar-microsoft', { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ value: [{ clientState: 'fout' }] }) })).status === 401, 'Graph-webhook met fout clientState → 401')
const v = await fetch(B + '/api/webhooks/calendar-microsoft?validationToken=abc123', { method: 'POST' }); ok(v.status === 200 && (await v.text()) === 'abc123', 'Graph validationToken wordt teruggegeven')
ok((await fetch(B + '/api/agenda/sync', { method: 'POST', headers: { cookie: ck, 'content-type': 'application/json' }, body: JSON.stringify({ provider: 'google', action: 'sync' }) })).status === 404, 'sync zonder koppeling → 404')
console.log(f ? f + ' FAIL' : 'CALSYNC: ALLES GESLAAGD'); process.exit(f ? 1 : 0)
