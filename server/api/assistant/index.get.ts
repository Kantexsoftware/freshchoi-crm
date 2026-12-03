export default defineEventHandler(async (e) => {
  const u = await requireUser(e)
  return { conversations: await prisma.assistantConv.findMany({ where: { userId: u.id }, orderBy: { updatedAt: 'desc' }, take: 50, select: { id: true, title: true, updatedAt: true } }) }
})
