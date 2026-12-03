export default defineEventHandler(async (e) => {
  const id = +getRouterParam(e, 'id')!; const r = await prisma.route.findUnique({ where: { id } }); if (!r) throw createError({ statusCode: 404, statusMessage: 'Rit niet gevonden' })
  if (r.status !== 'GEPLAND') throw createError({ statusCode: 409, statusMessage: 'Een gestarte rit kan niet worden verwijderd' })
  await prisma.route.delete({ where: { id } }); return { ok: true }
})
