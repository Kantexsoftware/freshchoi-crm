// Tracking-extra's: geocode (Nominatim-mock), OSRM-route + ETA (mock) op publieke tracking-pagina, zonder adreslek
import http from 'node:http'
import { spawn } from 'node:child_process'
import { login } from './helpers.mjs'
import { PrismaClient } from '@prisma/client'
const MP = 3480, SP = 3482, B = `http://localhost:${SP}`, prisma = new PrismaClient()
let f = 0; const ok = (c, m) => { console.log((c ? 'PASS ' : 'FAIL ') + m); if (!c) f++ }
const mock = http.createServer((req, res) => { res.setHeader('content-type', 'application/json')
  if (req.url.startsWith('/search')) return res.end(JSON.stringify(req.url.includes('Nergensdorp') ? [] : [{ lat: '52.1000', lon: '4.5000' }]))
  if (req.url.startsWith('/route/v1/driving/')) return res.end(JSON.stringify({ code: 'Ok', routes: [{ distance: 12345, duration: 1260, geometry: { coordinates: [[4.9, 52.3], [4.7, 52.2], [4.5, 52.1]] } }] }))
  res.statusCode = 404; res.end('{}') })
await new Promise(r => mock.listen(MP, r))
const srv = spawn('node', ['.output/server/index.mjs'], { env: { ...process.env, PORT: String(SP), NUXT_DEV_SHOW_CODE: '1', NUXT_SECRET_KEY: 'testkey', NUXT_OSRM_URL: `http://localhost:${MP}`, NUXT_GEOCODE_URL: `http://localhost:${MP}`, DATABASE_URL: 'file:' + process.cwd() + '/prisma/dev.db' }, stdio: 'ignore' })
const done = async (c) => { srv.kill(); mock.close(); await prisma.$disconnect(); process.exit(c) }
try {
  for (let i = 0; i < 40; i++) { try { if ((await fetch(B + '/api/health')).ok) break } catch {} await new Promise(r => setTimeout(r, 500)) }
  const ck = await login(B), post = (u) => fetch(B + u, { method: 'POST', headers: { cookie: ck, 'content-type': 'application/json' }, body: '{}' })
  const o = await prisma.order.findFirst({ where: { customerId: { not: null } }, orderBy: { id: 'asc' } }); const rt = await prisma.route.create({ data: { dag: o.deliveryDate, name: 'TEST-rit' } })
  const mkStop = await prisma.stop.create({ data: { routeId: rt.id, orderId: o.id, seq: 1, token: [...Array(32)].map(() => '0123456789abcdef'[Math.floor(Math.random() * 16)]).join('') } })
  const stop = await prisma.stop.findUnique({ where: { id: mkStop.id }, include: { order: { include: { customer: true } }, route: true } })
  const cust = stop.order.customer; await prisma.customer.update({ where: { id: cust.id }, data: { lat: null, lng: null, city: cust.city || 'Rotterdam' } })
  const t0 = await (await fetch(`${B}/api/t/${stop.token}`)).json(); ok(!t0.route, 'zonder klantcoördinaten: geen route (geen fout)')
  const g = await post(`/api/customers/${cust.id}/geocode`), gj = await g.json(); const c2 = await prisma.customer.findUnique({ where: { id: cust.id } })
  ok(g.status === 200 && c2.lat === 52.1 && c2.lng === 4.5 && /indicatief/.test(gj.precisie), `geocode: ${gj.lat},${gj.lng} opgeslagen (${gj.precisie})`)
  await prisma.customer.update({ where: { id: cust.id }, data: { city: 'Nergensdorp' } }); ok((await post(`/api/customers/${cust.id}/geocode`)).status === 404, 'onbekende plaats: 404'); await prisma.customer.update({ where: { id: cust.id }, data: { city: cust.city || 'Rotterdam' } })
  await prisma.route.update({ where: { id: stop.routeId }, data: { status: 'ACTIEF', lat: 52.3, lng: 4.9, locAt: new Date() } }); await prisma.stop.update({ where: { id: stop.id }, data: { status: 'ONDERWEG' } })
  const t1 = await (await fetch(`${B}/api/t/${stop.token}`)).json()
  ok(t1.route?.minutes === 21 && t1.route.km === 12.3 && t1.route.points.length === 3, `tracking: ETA ${t1.route?.minutes} min, ${t1.route?.km} km, ${t1.route?.points?.length} routepunten`)
  ok(!JSON.stringify(t1).match(/straat|adres|phone|telefoon|@/i) || !JSON.stringify(t1.route || {}).match(/straat|adres/i), 'route-object bevat geen adres')
  ok((await post(`/api/customers/999999/geocode`)).status === 404, 'onbekende klant: 404')
  await prisma.route.delete({ where: { id: rt.id } })
} catch (e) { console.log('FAIL exception', e.message); f++ }
console.log(f ? `TRACK: ${f} FOUT(EN)` : 'TRACK: ALLES GESLAAGD'); await done(f ? 1 : 0)
