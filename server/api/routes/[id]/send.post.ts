// Stuur bezorgmoment: hele rit (geen stopId) of één klant
export default defineEventHandler(async (e) => {
  const id = +getRouterParam(e, 'id')!, b = await readBody(e).catch(() => ({}))
  const stops = await prisma.stop.findMany({ where: { routeId: id, ...(b?.stopId ? { id: +b.stopId } : {}) }, orderBy: { seq: 'asc' } })
  if (!stops.length) throw createError({ statusCode: 404, statusMessage: 'Geen stops om naar te sturen' })
  const out = []; for (const s of stops) { const r = await sendStopMessage(s.id, 'moment'); await prisma.stop.update({ where: { id: s.id }, data: { sentMoment: true } }); out.push({ stopId: s.id, note: r.note }) }
  return { ok: true, sent: out }
})
