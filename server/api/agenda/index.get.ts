export default defineEventHandler(async (e) => {
  const q = getQuery(e), me = requireUser(e)
  const r = await allItems({ from: q.from ? String(q.from) : undefined, to: q.to ? String(q.to) : undefined, scope: (['mine', 'leverdagen'].includes(String(q.scope)) ? String(q.scope) : 'all') as any, userId: me.id })
  const users = await prisma.user.findMany({ where: { active: true }, select: { id: true, name: true } })
  const un = new Map(users.map(u => [u.id, u.name]))
  const items = [...r.manual.filter(m => m.status === 'ACTIVE').map(m => ({ ...m, source: 'handmatig', userName: m.userId ? un.get(m.userId) ?? '' : '', modified: undefined })), ...r.derived.filter(d => d.status === 'ACTIVE').map(d => ({ ...d, source: 'systeem', id: null, userId: null, userName: '', modified: undefined }))]
  items.sort((a, b) => a.start.localeCompare(b.start))
  return { items, users }
})
