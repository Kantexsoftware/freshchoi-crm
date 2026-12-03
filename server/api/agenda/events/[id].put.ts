export default defineEventHandler(async (e) => {
  const id = +getRouterParam(e, 'id')!; const ex = await prisma.calEvent.findUnique({ where: { id } }); if (!ex) throw createError({ statusCode: 404, statusMessage: 'Event niet gevonden' })
  await prisma.calEvent.update({ where: { id }, data: { ...cleanEvent(await readBody(e)), status: 'ACTIVE', seq: ex.seq + 1 } }); return { ok: true }
})
