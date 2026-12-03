export default defineEventHandler(async (e) => {
  const u = await requireUser(e), id = +getRouterParam(e, 'id')!
  const c = await prisma.assistantConv.findFirst({ where: { id, userId: u.id }, include: { msgs: { orderBy: { id: 'asc' } }, actions: { orderBy: { id: 'asc' } } } })
  if (!c) throw createError({ statusCode: 404, statusMessage: 'Gesprek niet gevonden' })
  return { id: c.id, title: c.title, messages: c.msgs.map(m => ({ id: m.id, role: m.role, content: m.content, tools: m.tools ? JSON.parse(m.tools) : [], at: m.createdAt })), actions: c.actions.map(a => ({ id: a.id, kind: a.kind, summary: a.summary, state: a.state, result: a.result, at: a.createdAt })) }
})
