import { chromium } from 'playwright'; import { login } from './helpers.mjs'
const B='http://localhost:3417', ck=await login(B), [n,v]=ck.split('='), br=await chromium.launch()
const pages=['/','/inbox','/orders','/orders/picklijst','/pick','/leveringen','/ritten','/agenda','/rapportage','/facturatie','/klanten','/producten','/voorraad','/service','/beheer']
let bad=[]
for (const w of [390,768,1280,1440,1920,2560]) { const ctx=await br.newContext({viewport:{width:w,height:w<500?844:1000}}); await ctx.addCookies([{name:n,value:v,url:B}])
 for (const p of pages) { const pg=await ctx.newPage(); await pg.goto(B+p,{waitUntil:'networkidle'}).catch(()=>{}); await pg.waitForTimeout(300)
  const sx=await pg.evaluate(()=>document.documentElement.scrollWidth>innerWidth+1); if(sx) bad.push(`${w} ${p} h-scroll`)
  if ([390,1920].includes(w)) await pg.screenshot({path:`docs/screenshots/layout-${w}-${p.replace(/\//g,'_')||'_'}.png`,fullPage:false}); await pg.close() } await ctx.close() }
await br.close(); console.log(bad.length?bad.join('\n'):'GEEN HORIZONTALE SCROLL (6 breedtes x 15 pagina\'s)')
