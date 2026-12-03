// Controle: elk element met oranje achtergrond heeft witte tekst (≥600); hover op primaire knop → groen. Screenshots naar docs/screenshots.
import { chromium } from 'playwright'; import { login } from './helpers.mjs'
const B = process.env.BASE || 'http://localhost:3417', ck = await login(B), br = await chromium.launch(); let bad = [], hov = null
const paths = { dashboard: '/', inbox: '/inbox', orders: '/orders', pick: '/pick', beheer: '/beheer', voorraad: '/voorraad', producten: '/producten' }
for (const [w, h] of [[1440, 900], [390, 844]]) { const ctx = await br.newContext({ viewport: { width: w, height: h }, hasTouch: w < 500 }); const [n, v] = ck.split('='); await ctx.addCookies([{ name: n, value: v, url: B }])
  for (const [name, path] of Object.entries(paths)) { const p = await ctx.newPage(); await p.goto(B + path, { waitUntil: 'networkidle' }); await p.waitForTimeout(600)
    bad.push(...await p.evaluate(({ w, path }) => [...document.querySelectorAll('body *')].filter(e => { const c = getComputedStyle(e); const m = c.backgroundColor.match(/\d+/g); if (!m || c.backgroundColor.includes('rgba(0, 0, 0, 0)')) return false; const [r, g, b] = m.map(Number); return r > 220 && g > 90 && g < 150 && b < 70 && e.innerText?.trim() }).filter(e => { const c = getComputedStyle(e); return c.color !== 'rgb(255, 255, 255)' || +c.fontWeight < 600 }).map(e => `${w} ${path} <${e.tagName.toLowerCase()}> "${e.innerText.trim().slice(0, 25)}" color=${getComputedStyle(e).color} w=${getComputedStyle(e).fontWeight}`), { w, path }))
    if (w === 1440 && !hov) { const b = p.locator('.btn-primary:visible').first(); if (await b.count()) { await b.hover(); await p.waitForTimeout(300); hov = await b.evaluate(e => getComputedStyle(e).backgroundColor + ' / ' + getComputedStyle(e).color) } }
    await p.screenshot({ path: `docs/screenshots/${w}-${name}.png`, fullPage: false }); await p.close() }
  await ctx.close() }
await br.close(); console.log('hover primair:', hov); console.log(bad.length ? bad.join('\n') : 'GEEN oranje-met-donkere-tekst'); process.exit(bad.length ? 1 : 0)
