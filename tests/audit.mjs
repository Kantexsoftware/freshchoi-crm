// Playwright-audit: elke pagina op 1440 en 390 als BEHEER en MAGAZIJN; meldt horizontale scroll, console-fouten, 4xx/5xx, kleine touch targets en knoppen zonder effect.
import { chromium } from 'playwright'
import { login } from './helpers.mjs'
import { PrismaClient } from '@prisma/client'
const B = process.env.BASE || 'http://localhost:3417', prisma = new PrismaClient()
const admin = await login(B)
await fetch(B + '/api/users', { method: 'POST', headers: { cookie: admin, 'content-type': 'application/json' }, body: JSON.stringify({ name: 'Magazijn Test', email: 'magazijn@example.com', role: 'MAGAZIJN' }) })
await prisma.user.updateMany({ where: { email: { in: ['magazijn@example.com', 'chauffeur.audit@example.com'] } }, data: { active: true } })
const mag = await login(B, 'magazijn@example.com')
await fetch(B + '/api/users', { method: 'POST', headers: { cookie: admin, 'content-type': 'application/json' }, body: JSON.stringify({ name: 'Chauffeur Test', email: 'chauffeur.audit@example.com', role: 'CHAUFFEUR' }) })
const chf = await login(B, 'chauffeur.audit@example.com')
const o = await (await fetch(B + '/api/orders', { headers: { cookie: admin } })).json()
const first = (o.orders || o)[0]; const pr = await prisma.product.findFirst({ where: { archived: false } }), cu = await prisma.customer.findFirst({ where: { archived: false } })
const pages = { CHAUFFEUR: ['/chauffeur'],  BEHEER: ['/', '/inbox', '/orders', '/orders/new', '/orders/picklijst', `/orders/${first.id}`, '/pick', '/leveringen', '/ritten', '/agenda', '/rapportage', '/facturatie', '/klanten', `/klanten/${cu.id}`, '/service', `/service/${cu.id}`, '/producten', `/producten/${pr.id}`, '/voorraad', '/beheer', '/meer'], MAGAZIJN: ['/', '/pick', '/orders', '/leveringen', '/voorraad', '/facturatie', '/beheer'] }
const browser = await chromium.launch(); const findings = [], skipped = new Set()
for (const [role, ck] of [['BEHEER', admin], ['MAGAZIJN', mag], ['CHAUFFEUR', chf]]) for (const [w, h] of [[1440, 900], [390, 844]]) {
  const ctx = await browser.newContext({ viewport: { width: w, height: h }, hasTouch: w < 500 }); const [n, v] = ck.split('='); await ctx.addCookies([{ name: n, value: v, url: B }])
  for (const path of pages[role]) {
    const p = await ctx.newPage(); const errs = []; p.on('console', m => m.type() === 'error' && errs.push(m.text().slice(0, 120))); p.on('pageerror', e => errs.push('JS ' + e.message.slice(0, 120))); p.on('response', r => { if (r.status() >= 400 && !r.url().includes('/api/auth/me')) errs.push(r.status() + ' ' + r.url().replace(B, '')) })
    await p.goto(B + path, { waitUntil: 'networkidle' }).catch(() => {}); await p.waitForTimeout(500)
    const tag = `${role}@${w} ${path}`; const url = new URL(p.url()).pathname
    const m = await p.evaluate(() => ({ sx: document.documentElement.scrollWidth > innerWidth + 1, small: [...document.querySelectorAll('button,a,select,input:not([type=checkbox]):not([type=hidden])')].filter(e => { const r = e.getBoundingClientRect(); return r.width > 0 && r.height > 0 && (r.height < 40 || r.width < 40) && getComputedStyle(e).visibility !== 'hidden' && !e.closest('[hidden]') }).map(e => (e.textContent || e.getAttribute('aria-label') || e.tagName).trim().slice(0, 20) + ` ${Math.round(e.getBoundingClientRect().width)}x${Math.round(e.getBoundingClientRect().height)}`).slice(0, 6) }))
    if (url !== path) findings.push(`${tag} → redirect ${url}`)
    if (m.sx) findings.push(`${tag} HORIZONTALE SCROLL`); if (m.small.length && w < 500) findings.push(`${tag} kleine targets: ${m.small.join(', ')}`); if (errs.length) findings.push(`${tag} fouten: ${[...new Set(errs)].join(' | ')}`)
    if (role === 'BEHEER' && [ '/', '/inbox', '/orders', '/pick', '/leveringen', '/rapportage', '/producten', '/klanten', '/voorraad'].includes(path)) await p.screenshot({ path: `tests/screenshots/${w}-${path === '/' ? 'dashboard' : path.slice(1)}.png`, fullPage: false })
    // ELKE knop/link/tab: klik en eis zichtbaar effect (DOM-wijziging, netwerk, navigatie, dialoog, print/download). Destructieve acties worden overgeslagen en apart gelijst (gedekt door e2e).
    const SKIP = /verwijder|annuleer order|reset|uitloggen|maak bon|creditnota|pallet gereed|archiveer|deactiveer|^bevestig order|^bevestig$|ongedaan/i
    const items = await p.evaluate(() => [...document.querySelectorAll('button,a[href],[role=tab],[role=button]')].filter(e => { const r = e.getBoundingClientRect(); const cs = getComputedStyle(e); return r.width > 0 && r.height > 0 && cs.visibility !== 'hidden' && !e.disabled && e.getAttribute('aria-hidden') !== 'true' }).map((e, i) => { e.setAttribute('data-aud', i); const t = (e.innerText || e.getAttribute('aria-label') || e.title || '').trim().replace(/\s+/g, ' ').slice(0, 40); return { i, t, href: e.getAttribute('href') || '', tag: e.tagName, tab: e.getAttribute('role') || '' } }))
    const seen = new Set()
    for (const it of items) {
      const key = it.tag + '|' + it.t + '|' + it.href; if (seen.has(key)) continue; seen.add(key)
      if (it.href && (/^(mailto|tel|sms):/.test(it.href) || /^https?:/.test(it.href) && !it.href.startsWith(B))) continue
      if (SKIP.test(it.t)) { skipped.add(`${role}@${w} ${path} "${it.t}"`); continue }
      try {
        const loc = p.locator(`[data-aud="${it.i}"]`); if (!(await loc.count())) continue
        await p.evaluate(() => { window.__mut = 0; window.__print = 0; window.print = () => { window.__print++ }; window.confirm = () => false; window.alert = () => {}; window.__mo?.disconnect(); window.__mo = new MutationObserver(m => { window.__mut += m.length }); window.__mo.observe(document.body, { childList: true, subtree: true, attributes: true, characterData: true }) })
        let req = 0, dl = 0, pop = 0; const f = () => req++, d = () => dl++, pp = () => pop++; p.on('request', f); p.on('download', d); p.context().on('page', pp)
        const u0 = p.url(); await loc.click({ timeout: 2500 }).catch(() => {}); await p.waitForTimeout(450)
        p.off('request', f); p.off('download', d); p.context().off('page', pp)
        const eff = await p.evaluate(() => ({ mut: window.__mut || 0, print: window.__print || 0, dlg: document.querySelectorAll('[role=dialog],dialog[open]').length }))
        const navd = p.url() !== u0
        if (!(eff.mut > 0 || eff.print || eff.dlg || req > 0 || dl || pop || navd)) findings.push(`${tag} ZONDER EFFECT: <${it.tag.toLowerCase()}> "${it.t}" ${it.href}`)
        if (navd || pop || eff.dlg) { for (const x of p.context().pages()) if (x !== p) await x.close().catch(() => {}); await p.goto(B + path, { waitUntil: 'networkidle' }).catch(() => {}); await p.waitForTimeout(300); const re = await p.evaluate(() => { [...document.querySelectorAll('button,a[href],[role=tab],[role=button]')].forEach((e, i) => e.setAttribute('data-aud', i)); return document.querySelectorAll('[data-aud]').length }); if (re !== items.length) { /* DOM-volgorde kan verschuiven na navigatie; ga door met nieuwe nummering */ } }
      } catch (e) { findings.push(`${tag} klik-fout "${it.t}": ${String(e.message).slice(0, 80)}`) }
    }
    await p.close()
  }
  await ctx.close()
}
await browser.close(); await prisma.$disconnect(); console.log('overgeslagen destructieve knoppen (gedekt door e2e):', skipped.size); console.log(findings.length ? findings.join('\n') : 'GEEN BEVINDINGEN'); console.log('aantal bevindingen:', findings.length)
