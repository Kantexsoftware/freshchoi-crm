export default defineEventHandler(async (e) => {
  const u = await requireUser(e), id = +getRouterParam(e, 'id')!
  const r = await prisma.assistantAction.updateMany({ where: { id, userId: u.id, state: 'PENDING' }, data: { state: 'CANCELLED' } }); if (!r.count) throw createError({ statusCode: 409, statusMessage: 'Actie niet gevonden of al afgehandeld' }); return { ok: true }
})
