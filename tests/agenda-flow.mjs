// ICS-feed + agenda-CRUD, gevalideerd met node-ical.
import ical from 'node-ical'
import { login } from './helpers.mjs'
const B = process.env.BASE || 'http://localhost:3417', ck = await login(B), H = { cookie: ck, 'content-type': 'application/json' }
let f = 0; const ok = (c, m) => { console.log((c ? 'PASS ' : 'FAIL ') + m); if (!c) f++ }
const j = async (p, b, m) => { const r = await fetch(B + p, { method: m || (b ? 'POST' : 'GET'), headers: H, body: b ? JSON.stringify(b) : undefined }); return { status: r.status, ...(await r.json().catch(() => ({}))) } }
const tok = await j('/api/agenda/link', {}); ok(/^https?:\/\/.+\/api\/calendar\/[a-f0-9]{48}\.ics$/.test(tok.url), 'persoonlijke feed-URL: ' + tok.url.replace(/[a-f0-9]{48}/, '<token>'))
const path = new URL(tok.url).pathname
const ev = await j('/api/agenda/events', { title: 'Test; met, tekens', start: '2026-12-10T09:00', end: '2026-12-10T10:30', type: 'AFSPRAAK', location: 'Magazijn', notes: 'Regel 1\nRegel 2' }); ok(ev.ok, 'event aangemaakt')
const fetchIcs = (q = '', h = {}) => fetch(B + path + q, { headers: h })
let r = await fetchIcs(); const txt = await r.text(); const etag = r.headers.get('etag')
ok(r.status === 200 && /text\/calendar/.test(r.headers.get('content-type')), 'feed 200 text/calendar zonder login (token = auth)')
for (const k of ['BEGIN:VCALENDAR', 'VERSION:2.0', 'PRODID:', 'X-WR-CALNAME:Freshchoi OS', 'X-WR-TIMEZONE:Europe/Amsterdam', 'BEGIN:VTIMEZONE', 'TZID:Europe/Amsterdam', 'REFRESH-INTERVAL;VALUE=DURATION:PT15M', 'X-PUBLISHED-TTL:PT15M', 'DTSTAMP:', 'SEQUENCE:', 'LAST-MODIFIED:', 'UID:']) ok(txt.includes(k), 'feed bevat ' + k)
ok(txt.split('\r\n').every(l => Buffer.byteLength(l) <= 75), 'alle regels ≤75 bytes (folding) en CRLF'); ok(!!etag && !!r.headers.get('last-modified'), 'ETag + Last-Modified aanwezig')
const cal = ical.sync.parseICS(txt); const evs = Object.values(cal).filter(x => x.type === 'VEVENT'); ok(evs.length > 3, `node-ical parse OK: ${evs.length} events`)
const mine = evs.find(x => x.summary === 'Test; met, tekens'); ok(mine && mine.description === 'Regel 1\nRegel 2' && mine.location === 'Magazijn' && mine.start.tz === 'Europe/Amsterdam', 'manueel event correct (escaping, TZID)')
ok(evs.some(x => x.uid.startsWith('leverdag-') && x.datetype === 'date'), 'leverdag als hele-dag event'); ok(evs.some(x => x.uid.startsWith('pick-')) && evs.some(x => x.uid.startsWith('route-')) && evs.some(x => x.uid.startsWith('cutoff-')), 'pick, route en cut-off events aanwezig')
ok(new Set(evs.map(x => x.uid)).size === evs.length, 'UID\'s uniek')
r = await fetchIcs('', { 'if-none-match': etag }); ok(r.status === 304, 'If-None-Match → 304')
const seq0 = mine.sequence ?? 0; await j(`/api/agenda/events/${ev.id}`, { title: 'Test gewijzigd', start: '2026-12-10T09:00', end: '2026-12-10T11:00', type: 'AFSPRAAK' }, 'PUT')
r = await fetchIcs(); ok(r.status === 200 && r.headers.get('etag') !== etag, 'na wijziging nieuwe ETag'); const c2 = Object.values(ical.sync.parseICS(await r.text())).find(x => x.summary === 'Test gewijzigd'); ok(c2 && +c2.sequence > seq0, `SEQUENCE verhoogd (${seq0} → ${c2?.sequence})`)
r = await fetchIcs('?scope=leverdagen'); const lv = Object.values(ical.sync.parseICS(await r.text())).filter(x => x.type === 'VEVENT'); ok(lv.length > 0 && lv.every(x => x.uid.startsWith('leverdag-')), 'scope=leverdagen: alleen leverdagen')
r = await fetchIcs('?scope=mine'); const mn = Object.values(ical.sync.parseICS(await r.text())).filter(x => x.type === 'VEVENT'); ok(mn.every(x => x.uid.startsWith('ev-')), 'scope=mine: geen systeemevents')
const one = await (await fetch(B + '/api/agenda/ics?uid=' + encodeURIComponent(`ev-${ev.id}@freshchoi-os`), { headers: { cookie: ck } })).text(); ok(Object.values(ical.sync.parseICS(one)).filter(x => x.type === 'VEVENT').length === 1, 'download .ics van één event')
const l = await j('/api/agenda?from=2026-12-01&to=2026-12-31'); ok(l.items.some(x => x.id === ev.id), 'API-lijst toont event')
await j(`/api/agenda/events/${ev.id}`, undefined, 'DELETE'); const c3 = Object.values(ical.sync.parseICS(await (await fetchIcs()).text())).find(x => x.uid === `ev-${ev.id}@freshchoi-os`); ok(c3?.status === 'CANCELLED', 'verwijderd event → STATUS:CANCELLED in feed')
ok((await j('/api/agenda/events', { title: '', start: 'x' })).status === 400, 'validatie: lege titel → 400')
ok((await fetch(B + '/api/calendar/' + 'a'.repeat(48) + '.ics')).status === 404, 'onbekende token → 404')
const old = tok.token, t2 = await j('/api/agenda/link', { regenerate: true }); ok(t2.token !== old && (await fetch(B + `/api/calendar/${old}.ics`)).status === 404 && (await fetch(B + `/api/calendar/${t2.token}.ics`)).status === 200, 'token regenereren: oude link werkt niet meer')
ok((await fetch(B + '/api/agenda')).status === 401, 'agenda-API vereist login')
console.log(f ? f + ' FAIL' : 'AGENDA: ALLES GESLAAGD'); process.exit(f ? 1 : 0)
