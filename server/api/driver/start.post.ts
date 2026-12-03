export default defineEventHandler(async (e) => {
  const me = requireUser(e), id = +(await readBody(e)).routeId, r = await prisma.route.findUnique({ where: { id }, include: { stops: true } })
  if (!r || (me.role === 'CHAUFFEUR' && r.driverId !== me.id)) throw createError({ statusCode: 404, statusMessage: 'Rit niet gevonden' })
  if (r.status !== 'GEPLAND') throw createError({ statusCode: 409, statusMessage: 'Rit is al gestart' })
  if (!r.stops.length) throw createError({ statusCode: 400, statusMessage: 'Deze rit heeft geen stops' })
  await prisma.route.update({ where: { id }, data: { status: 'ACTIEF', startedAt: new Date() } })
  await prisma.stop.updateMany({ where: { routeId: id }, data: { status: 'ONDERWEG' } })
  for (const s of r.stops) { await logEvent(s.orderId, `Rit ${r.name} gestart door ${me.name}`, 'LEVERING'); await sendStopMessage(s.id, 'onderweg', me.name) }
  return { ok: true }
})
