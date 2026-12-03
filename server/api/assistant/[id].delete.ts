export default defineEventHandler(async (e) => {
  const u = await requireUser(e), id = +getRouterParam(e, 'id')!
  const r = await prisma.assistantConv.deleteMany({ where: { id, userId: u.id } }); if (!r.count) throw createError({ statusCode: 404 }); return { ok: true }
})
