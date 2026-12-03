import { chromium } from 'playwright'
import { login } from './helpers.mjs'
const B = process.env.BASE || 'http://localhost:3417', c = await login(B), H = { cookie: c, 'content-type': 'application/json' }
await fetch(B + '/api/admin/reset', { method: 'POST', headers: H })
const c2 = await login(B); const [n, v] = c2.split('=')
const br = await chromium.launch(); const out = process.argv[2] || 'docs/screenshots'
const pages = { dashboard: '/', inbox: '/inbox', orders: '/orders', pick: '/pick', leveringen: '/leveringen', rapportage: '/rapportage', facturatie: '/facturatie', voorraad: '/voorraad', producten: '/producten', klanten: '/klanten', service: '/service', beheer: '/beheer' }
for (const [w, h] of [[1440, 900], [390, 844]]) { const ctx = await br.newContext({ viewport: { width: w, height: h }, hasTouch: w < 500, deviceScaleFactor: 1 }); await ctx.addCookies([{ name: n, value: v, url: B }])
  for (const [k, path] of Object.entries(pages)) { const p = await ctx.newPage(); await p.goto(B + path, { waitUntil: 'networkidle' }); await p.waitForTimeout(500); await p.screenshot({ path: `${out}/${w}-${k}.png` }); await p.close() } }
await br.close()
