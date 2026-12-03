export default defineEventHandler(async (e) => {
  const u = await requireUser(e), id = +getRouterParam(e, 'id')!, b = await readBody(e), title = String(b?.title || '').trim().slice(0, 80)
  if (!title) throw createError({ statusCode: 400, statusMessage: 'Geef een titel' })
  const r = await prisma.assistantConv.updateMany({ where: { id, userId: u.id }, data: { title } }); if (!r.count) throw createError({ statusCode: 404 }); return { ok: true }
})
