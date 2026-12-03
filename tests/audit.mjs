// Playwright-audit: elke pagina op 1440 en 390 als BEHEER en MAGAZIJN; meldt horizontale scroll, console-fouten, 4xx/5xx, kleine touch targets en knoppen zonder effect.
import { chromium } from 'playwright'
import { login } from './helpers.mjs'
import { PrismaClient } from '@prisma/client'
const B = process.env.BASE || 'http://localhost:3417', prisma = new PrismaClient()
const admin = await login(B)
await fetch(B + '/api/users', { method: 'POST', headers: { cookie: admin, 'content-type': 'application/json' }, body: JSON.stringify({ name: 'Magazijn Test', email: 'magazijn@example.com', role: 'MAGAZIJN' }) })
const mag = await login(B, 'magazijn@example.com')
const o = await (await fetch(B + '/api/orders', { headers: { cookie: admin } })).json()
const first = (o.orders || o)[0]; const pr = await prisma.product.findFirst({ where: { archived: false } }), cu = await prisma.customer.findFirst({ where: { archived: false } })
const pages = { BEHEER: ['/', '/inbox', '/orders', '/orders/new', '/orders/picklijst', `/orders/${first.id}`, '/pick', '/leveringen', '/rapportage', '/facturatie', '/klanten', `/klanten/${cu.id}`, '/service', `/service/${cu.id}`, '/producten', `/producten/${pr.id}`, '/voorraad', '/beheer', '/meer'], MAGAZIJN: ['/', '/pick', '/orders', '/leveringen', '/voorraad', '/facturatie', '/beheer'] }
const browser = await chromium.launch(); const findings = []
for (const [role, ck] of [['BEHEER', admin], ['MAGAZIJN', mag]]) for (const [w, h] of [[1440, 900], [390, 844]]) {
  const ctx = await browser.newContext({ viewport: { width: w, height: h }, hasTouch: w < 500 }); const [n, v] = ck.split('='); await ctx.addCookies([{ name: n, value: v, url: B }])
  for (const path of pages[role]) {
    const p = await ctx.newPage(); const errs = []; p.on('console', m => m.type() === 'error' && errs.push(m.text().slice(0, 120))); p.on('pageerror', e => errs.push('JS ' + e.message.slice(0, 120))); p.on('response', r => { if (r.status() >= 400 && !r.url().includes('/api/auth/me')) errs.push(r.status() + ' ' + r.url().replace(B, '')) })
    await p.goto(B + path, { waitUntil: 'networkidle' }).catch(() => {}); await p.waitForTimeout(500)
    const tag = `${role}@${w} ${path}`; const url = new URL(p.url()).pathname
    const m = await p.evaluate(() => ({ sx: document.documentElement.scrollWidth > innerWidth + 1, small: [...document.querySelectorAll('button,a,select,input:not([type=checkbox]):not([type=hidden])')].filter(e => { const r = e.getBoundingClientRect(); return r.width > 0 && r.height > 0 && (r.height < 40 || r.width < 40) && getComputedStyle(e).visibility !== 'hidden' && !e.closest('[hidden]') }).map(e => (e.textContent || e.getAttribute('aria-label') || e.tagName).trim().slice(0, 20) + ` ${Math.round(e.getBoundingClientRect().width)}x${Math.round(e.getBoundingClientRect().height)}`).slice(0, 6) }))
    if (url !== path) findings.push(`${tag} → redirect ${url}`)
    if (m.sx) findings.push(`${tag} HORIZONTALE SCROLL`); if (m.small.length && w < 500) findings.push(`${tag} kleine targets: ${m.small.join(', ')}`); if (errs.length) findings.push(`${tag} fouten: ${[...new Set(errs)].join(' | ')}`)
    if (role === 'BEHEER' && [ '/', '/inbox', '/orders', '/pick', '/leveringen', '/rapportage', '/producten', '/klanten', '/voorraad'].includes(path)) await p.screenshot({ path: `tests/screenshots/${w}-${path === '/' ? 'dashboard' : path.slice(1)}.png`, fullPage: false })
    // dode knoppen: klik elke veilige knop, kijk of er iets verandert
    if (w === 1440 && role === 'BEHEER' && !['/beheer'].includes(path)) {
      const cnt = Math.min(25, await p.locator('main button:visible').count())
      for (let i = 0; i < cnt; i++) { try {
        const b = p.locator('main button:visible').nth(i); const t = ((await b.textContent({ timeout: 1500 })) || (await b.getAttribute('aria-label', { timeout: 1500 })) || '').trim(); if (/verwijder|annuleer|reset|uitloggen|bevestig|maak bon|credit|pallet gereed|pak|tekort/i.test(t)) continue
        const before = await p.evaluate(() => document.body.innerText.length + '|' + location.pathname); let req = 0; const f = () => req++; p.on('request', f)
        await b.click({ timeout: 2000 }).catch(() => {}); await p.waitForTimeout(400); p.off('request', f)
        const after = await p.evaluate(() => document.body.innerText.length + '|' + location.pathname + '|' + document.querySelectorAll('[role=dialog]').length)
        if (before === after.split('|').slice(0, 2).join('|') && req === 0 && !after.endsWith('|1')) findings.push(`${tag} knop zonder effect: "${t.slice(0, 30)}"`)
        if (new URL(p.url()).pathname !== path) await p.goto(B + path, { waitUntil: 'networkidle' }) } catch (e) { await p.goto(B + path, { waitUntil: 'networkidle' }).catch(() => {}) } }
    }
    await p.close()
  }
  await ctx.close()
}
await browser.close(); await prisma.$disconnect(); console.log(findings.length ? findings.join('\n') : 'GEEN BEVINDINGEN'); console.log('aantal bevindingen:', findings.length)
