// Soft-delete: het event blijft als STATUS:CANCELLED in de feed zodat agenda-apps het weghalen.
export default defineEventHandler(async (e) => {
  const id = +getRouterParam(e, 'id')!; const ex = await prisma.calEvent.findUnique({ where: { id } }); if (!ex) throw createError({ statusCode: 404, statusMessage: 'Event niet gevonden' })
  await prisma.calEvent.update({ where: { id }, data: { status: 'CANCELLED', seq: ex.seq + 1 } }); return { ok: true }
})
