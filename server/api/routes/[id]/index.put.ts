// Rit bewerken: naam, chauffeur, voertuig
export default defineEventHandler(async (e) => {
  const id = +getRouterParam(e, 'id')!, b = await readBody(e), data: any = {}
  if (typeof b.name === 'string') data.name = b.name.slice(0, 40)
  if (typeof b.vehicle === 'string') data.vehicle = b.vehicle.slice(0, 40)
  if ('driverId' in b) { const u = b.driverId ? await prisma.user.findUnique({ where: { id: +b.driverId } }) : null; data.driverId = u?.id ?? null; data.driverName = u?.name ?? '' }
  await prisma.route.update({ where: { id }, data }); return { ok: true }
})
