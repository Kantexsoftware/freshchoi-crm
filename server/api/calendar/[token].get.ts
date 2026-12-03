import { createHash } from 'node:crypto'
import { buildIcs } from '../../utils/ics'
import { addDays, todayStr } from '../../../shared/utils/dates'
// Publieke ICS-feed; de geheime token is de autorisatie. ?scope=all|mine|leverdagen
export default defineEventHandler(async (e) => {
  const token = String(getRouterParam(e, 'token') || '').replace(/\.ics$/i, '')
  const user = /^[a-f0-9]{32,64}$/.test(token) ? await prisma.user.findFirst({ where: { calToken: token, active: true } }) : null
  if (!user) throw createError({ statusCode: 404, statusMessage: 'Onbekende agenda-link' })
  const sc = String(getQuery(e).scope || 'all'), scope = (['mine', 'leverdagen'].includes(sc) ? sc : 'all') as 'all' | 'mine' | 'leverdagen'
  const r = await allItems({ from: addDays(todayStr(), -60), to: addDays(todayStr(), 120), scope, userId: user.id })
  const items = [...r.manual, ...r.derived].sort((a, b) => a.uid.localeCompare(b.uid))
  const body = buildIcs(items), etag = `"${createHash('sha1').update(body).digest('hex')}"`
  const last = new Date(Math.max(0, ...items.map(i => +i.modified)))
  setHeader(e, 'etag', etag); setHeader(e, 'last-modified', last.toUTCString()); setHeader(e, 'cache-control', 'private, max-age=0, must-revalidate')
  if (getRequestHeader(e, 'if-none-match') === etag) { setResponseStatus(e, 304); return '' }
  setHeader(e, 'content-type', 'text/calendar; charset=utf-8'); setHeader(e, 'content-disposition', 'inline; filename="freshchoi-os.ics"')
  return body
})
