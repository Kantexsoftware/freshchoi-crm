import test from 'node:test'
import assert from 'node:assert/strict'
import http from 'node:http'
import { osrmRoute } from '../../server/utils/osrm.ts'
const srv = http.createServer((req, res) => { res.setHeader('content-type', 'application/json'); if (req.url.includes('/route/v1/driving/4.9,52.3;4.5,52.1')) return res.end(JSON.stringify({ code: 'Ok', routes: [{ distance: 41234, duration: 1800, geometry: { coordinates: [[4.9, 52.3], [4.7, 52.2], [4.5, 52.1]] } }] })); res.end(JSON.stringify({ code: 'NoRoute' })) })
await new Promise(r => srv.listen(3481, r)); const B = 'http://localhost:3481'
test('route: afstand, minuten en lat/lng-volgorde', async () => { const r = await osrmRoute(B, [52.3, 4.9], [52.1, 4.5]); assert.equal(r.km, 41.2); assert.equal(r.minutes, 30); assert.deepEqual(r.points[0], [52.3, 4.9]) })
test('geen route → null', async () => assert.equal(await osrmRoute(B, [52.3, 4.9], [51, 5]), null))
test('ongeldige coördinaten / geen basis-URL → null', async () => { assert.equal(await osrmRoute(B, [999, 4.9], [52.1, 4.5]), null); assert.equal(await osrmRoute('', [52.3, 4.9], [52.1, 4.5]), null) })
test('server onbereikbaar → null (geen exception)', async () => assert.equal(await osrmRoute('http://localhost:3499', [52.3, 4.9], [52.0, 4.4]), null))
test.after(() => srv.close())
