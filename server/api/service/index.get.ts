export default defineEventHandler(async () => {
  const cs = await prisma.customer.findMany({ include: { messages: { orderBy: { receivedAt: 'desc' }, take: 1 }, _count: { select: { messages: true } } } })
  return cs.filter(c => c.messages.length).map(c => ({ id: c.id, name: c.name, channel: c.channel, count: c._count.messages, last: c.messages[0].body, lastAt: c.messages[0].receivedAt, pending: c.messages[0].status === 'NIEUW' })).sort((a, b) => +new Date(b.lastAt) - +new Date(a.lastAt))
})
