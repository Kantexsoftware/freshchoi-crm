// RFC 5545 builder (puur, geen Nitro-afhankelijkheden → unit-testbaar)
export type CalItem = { uid: string; title: string; start: string; end?: string; allDay: boolean; location?: string; notes?: string; type: string; status: 'ACTIVE' | 'CANCELLED'; seq: number; modified: Date }
const esc = (t: string) => String(t ?? '').replace(/\\/g, '\\\\').replace(/;/g, '\\;').replace(/,/g, '\\,').replace(/\r?\n/g, '\\n')
export function fold(line: string) {
  const out: string[] = []; let cur = '', bytes = 0, limit = 75
  for (const ch of line) { const b = Buffer.byteLength(ch); if (bytes + b > limit) { out.push(cur); cur = ' '; bytes = 1; limit = 75 } cur += ch; bytes += b }
  out.push(cur); return out.join('\r\n')
}
const utc = (d: Date) => d.toISOString().replace(/[-:]/g, '').replace(/\.\d{3}/, '')
const dOnly = (s: string) => s.slice(0, 10).replace(/-/g, '')
const dtLocal = (s: string) => `${s.slice(0, 10).replace(/-/g, '')}T${(s.slice(11, 16) || '00:00').replace(':', '')}00`
function nextDay(s: string) { const d = new Date(s.slice(0, 10) + 'T12:00:00Z'); d.setUTCDate(d.getUTCDate() + 1); return d.toISOString().slice(0, 10) }
const addMin = (s: string, m: number) => { const d = new Date(s.slice(0, 16) + ':00Z'); d.setUTCMinutes(d.getUTCMinutes() + m); return d.toISOString().slice(0, 16) }
export const VTIMEZONE = ['BEGIN:VTIMEZONE', 'TZID:Europe/Amsterdam', 'BEGIN:STANDARD', 'DTSTART:19701025T030000', 'TZOFFSETFROM:+0200', 'TZOFFSETTO:+0100', 'RRULE:FREQ=YEARLY;BYMONTH=10;BYDAY=-1SU', 'TZNAME:CET', 'END:STANDARD', 'BEGIN:DAYLIGHT', 'DTSTART:19700329T020000', 'TZOFFSETFROM:+0100', 'TZOFFSETTO:+0200', 'RRULE:FREQ=YEARLY;BYMONTH=3;BYDAY=-1SU', 'TZNAME:CEST', 'END:DAYLIGHT', 'END:VTIMEZONE']
export function vevent(e: CalItem): string[] {
  const l = ['BEGIN:VEVENT', `UID:${e.uid}`, `DTSTAMP:${utc(e.modified)}`, `LAST-MODIFIED:${utc(e.modified)}`, `SEQUENCE:${e.seq}`]
  if (e.allDay) { l.push(`DTSTART;VALUE=DATE:${dOnly(e.start)}`, `DTEND;VALUE=DATE:${dOnly(nextDay(e.end && e.end.slice(0, 10) > e.start.slice(0, 10) ? e.end : e.start))}`) }
  else { const end = e.end && e.end > e.start ? e.end : addMin(e.start, 30); l.push(`DTSTART;TZID=Europe/Amsterdam:${dtLocal(e.start)}`, `DTEND;TZID=Europe/Amsterdam:${dtLocal(end)}`) }
  l.push(`SUMMARY:${esc(e.title)}`); if (e.notes) l.push(`DESCRIPTION:${esc(e.notes)}`); if (e.location) l.push(`LOCATION:${esc(e.location)}`)
  l.push(`CATEGORIES:${esc(e.type)}`, `STATUS:${e.status === 'CANCELLED' ? 'CANCELLED' : 'CONFIRMED'}`, `TRANSP:${e.allDay ? 'TRANSPARENT' : 'OPAQUE'}`, 'END:VEVENT'); return l
}
export function buildIcs(items: CalItem[], name = 'Freshchoi OS') {
  const lines = ['BEGIN:VCALENDAR', 'VERSION:2.0', 'PRODID:-//Kantex//Freshchoi OS//NL', 'CALSCALE:GREGORIAN', 'METHOD:PUBLISH', `X-WR-CALNAME:${esc(name)}`, 'X-WR-TIMEZONE:Europe/Amsterdam', 'REFRESH-INTERVAL;VALUE=DURATION:PT15M', 'X-PUBLISHED-TTL:PT15M', ...VTIMEZONE, ...items.flatMap(vevent), 'END:VCALENDAR']
  return lines.map(fold).join('\r\n') + '\r\n'
}
