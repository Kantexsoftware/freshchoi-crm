export default defineEventHandler(async (e) => {
  const id = +getRouterParam(e, 'id')!, b = await readBody(e), u = await prisma.user.findFirst({ where: { id: +b.userId, role: 'KLANT', customerId: id } })
  if (!u) throw createError({ statusCode: 404, statusMessage: 'Contact niet gevonden' })
  await prisma.user.update({ where: { id: u.id }, data: { active: false } }); await prisma.session.deleteMany({ where: { userId: u.id } }); return { ok: true }
})
