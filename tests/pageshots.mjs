import { chromium } from 'playwright'; import { login } from './helpers.mjs'
const B='http://localhost:3417', ck=await login(B), [n,v]=ck.split('='), br=await chromium.launch()
const pages=(process.argv[2]||'/,/orders,/klanten,/producten').split(','), sizes=(process.argv[3]||'1920x1080,390x844').split(',')
for (const sz of sizes) { const [w,h]=sz.split('x').map(Number); const ctx=await br.newContext({viewport:{width:w,height:h}}); await ctx.addCookies([{name:n,value:v,url:B}]); const pg=await ctx.newPage()
 for (const u of pages) { await pg.goto(B+u,{waitUntil:'networkidle'}); await pg.waitForTimeout(500); const f=`docs/screenshots/s-${w}-${u.replace(/\W+/g,'_')||'home'}.png`; await pg.screenshot({path:f}); console.log(f, 'hscroll', await pg.evaluate(()=>document.documentElement.scrollWidth>innerWidth+1)) }
 await ctx.close() }
await br.close()
