import { chromium } from 'playwright'; import { login } from './helpers.mjs'
const B = 'http://localhost:3417', ck = await login(B)
const mk = await (await fetch(B + '/api/admin/tv', { method: 'POST', headers: { cookie: ck, 'content-type': 'application/json' }, body: JSON.stringify({ action: 'create' }) })).json()
const br = await chromium.launch()
for (const [w, h, name, q] of [[1920, 1080, 'tv-1920', ''], [3840, 2160, 'tv-4k', ''], [1920, 1080, 'tv-1920-rot', '&rotate=8']]) {
  const pg = await (await br.newContext({ viewport: { width: w, height: h } })).newPage(); await pg.goto(`${B}/tv?token=${mk.token}${q}`); await pg.waitForTimeout(q ? 9500 : 2500)
  await pg.screenshot({ path: `docs/screenshots/${name}.png` }); console.log(name, 'overflow', await pg.evaluate(() => [...document.querySelectorAll('.card')].some(c => c.scrollHeight > c.clientHeight + 2)))
}
await br.close(); await fetch(B + '/api/admin/tv', { method: 'POST', headers: { cookie: ck, 'content-type': 'application/json' }, body: JSON.stringify({ action: 'revoke' }) })
