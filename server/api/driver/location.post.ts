export default defineEventHandler(async (e) => {
  const me = requireUser(e), b = await readBody(e), lat = +b.lat, lng = +b.lng
  if (!isFinite(lat) || !isFinite(lng) || Math.abs(lat) > 90 || Math.abs(lng) > 180) throw createError({ statusCode: 400, statusMessage: 'Ongeldige locatie' })
  const r = await prisma.route.findFirst({ where: { id: +b.routeId, status: 'ACTIEF', ...(me.role === 'CHAUFFEUR' ? { driverId: me.id } : {}) } }); if (!r) throw createError({ statusCode: 404, statusMessage: 'Geen actieve rit' })
  await prisma.route.update({ where: { id: r.id }, data: { lat, lng, locAt: new Date() } }); return { ok: true }
})
