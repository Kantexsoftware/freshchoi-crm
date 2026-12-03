import { buildIcs } from '../../utils/ics'
// Download één event als .ics
export default defineEventHandler(async (e) => {
  const uid = String(getQuery(e).uid || ''); const { manual, derived } = await allItems({ from: '2000-01-01', to: '2100-01-01' })
  const it = [...manual, ...derived].find(x => x.uid === uid); if (!it) throw createError({ statusCode: 404, statusMessage: 'Event niet gevonden' })
  setHeader(e, 'content-type', 'text/calendar; charset=utf-8'); setHeader(e, 'content-disposition', `attachment; filename="${uid.replace(/[^\w.-]/g, '_')}.ics"`)
  return buildIcs([it as any])
})
