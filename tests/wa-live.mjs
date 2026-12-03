// Live Evolution: beheer opent → /api/settings/evolution {action:'auto'} geeft QR zonder invoer (NIET koppelen).
import { login } from './helpers.mjs'
const B = process.env.BASE || 'http://localhost:3417', ck = await login(B)
const r = await (await fetch(B + '/api/settings/evolution', { method: 'POST', headers: { cookie: ck, 'content-type': 'application/json' }, body: JSON.stringify({ action: 'auto' }) })).json()
const ok = r.state === 'open' || (typeof r.base64 === 'string' && r.base64.length > 1000)
console.log(ok ? 'PASS' : 'FAIL', 'state=' + r.state, 'qrBytes=' + (r.base64 || '').length, 'error=' + (r.error || '-'), 'number=' + (r.number || '-'))
const s = await (await fetch(B + '/api/settings/evolution', { method: 'POST', headers: { cookie: ck, 'content-type': 'application/json' }, body: JSON.stringify({ action: 'status' }) })).json()
console.log('webhook:', s.webhook?.url, 'enabled=' + s.webhook?.enabled, 'events=' + (s.webhook?.events || []).join(','))
process.exit(ok ? 0 : 1)
