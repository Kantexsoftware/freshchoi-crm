// Screenshots + overflow-check. BASE=http://localhost:3000 node tests/screenshots.mjs
import { chromium } from 'playwright'
const BASE = process.env.BASE || 'http://localhost:3000'
const OUT = process.env.OUT || 'docs/screenshots'
const sizes = [['desktop', 1440, 900], ['mobile', 390, 844]]
const extra = [[768, 1024], [820, 1180]]
const pickOrders = (await (await fetch(BASE + '/api/pick')).json()).orders
const target = pickOrders.find(o => o.status === 'BEVESTIGD')
const routes = [['dashboard', '/'], ['inbox', '/inbox'], ['orders', '/orders'], ['pick-lijst', '/pick', 'MAGAZIJN'], ['pick-regel', `/pick/${target.id}`, 'MAGAZIJN'], ['facturatie', '/facturatie'], ['klanten', '/klanten'], ['producten', '/producten'], ['voorraad', '/voorraad'], ['service', '/service'], ['order-detail', `/orders/${target.id}`], ['picklijst-print', '/orders/picklijst']]
const b = await chromium.launch()
const bad = []
for (const [name, w, h] of sizes) {
  const ctx = await b.newContext({ viewport: { width: w, height: h }, deviceScaleFactor: name === 'mobile' ? 2 : 1, hasTouch: name === 'mobile' })
  for (const [n, path, role = 'KANTOOR'] of routes) {
    await ctx.addCookies([{ name: 'fc_role', value: role, url: BASE }])
    const p = await ctx.newPage(); await p.goto(BASE + path, { waitUntil: 'networkidle' }); await p.waitForTimeout(400)
    const o = await p.evaluate(() => ({ sw: document.documentElement.scrollWidth, iw: innerWidth }))
    if (o.sw > o.iw) bad.push(`${name} ${path} scrollWidth ${o.sw} > ${o.iw}`)
    if (['dashboard', 'inbox', 'orders', 'pick-lijst', 'pick-regel'].includes(n) || process.env.ALL) await p.screenshot({ path: `${OUT}/${n}-${name}.png`, fullPage: n !== 'pick-regel' })
    await p.close()
  }
  await ctx.close()
}
for (const [w, h] of extra) { const ctx = await b.newContext({ viewport: { width: w, height: h } }); await ctx.addCookies([{ name: 'fc_role', value: 'KANTOOR', url: BASE }])
  for (const [n, path] of routes) { const p = await ctx.newPage(); await p.goto(BASE + path, { waitUntil: 'networkidle' }); const o = await p.evaluate(() => [document.documentElement.scrollWidth, innerWidth]); if (o[0] > o[1]) bad.push(`${w} ${path} overflow ${o}`); await p.close() } ; await ctx.close() }
// kleine touch-target scan op mobiel
const ctx = await b.newContext({ viewport: { width: 390, height: 844 } }); await ctx.addCookies([{ name: 'fc_role', value: 'MAGAZIJN', url: BASE }])
const p = await ctx.newPage(); await p.goto(BASE + `/pick/${target.id}`, { waitUntil: 'networkidle' })
const small = await p.evaluate(() => [...document.querySelectorAll('button,a,input,select')].filter(e => { const r = e.getBoundingClientRect(); return r.width && r.height && (r.height < 44 || r.width < 44) && !e.classList.contains('sr-only') }).map(e => e.outerHTML.slice(0, 80) + ' ' + Math.round(e.getBoundingClientRect().width) + 'x' + Math.round(e.getBoundingClientRect().height)))
console.log('kleine targets pick:', small)
await b.close()
console.log(bad.length ? 'OVERFLOW:\n' + bad.join('\n') : 'geen horizontale overflow op 390/768/820/1440')
