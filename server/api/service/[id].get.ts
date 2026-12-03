export default defineEventHandler(async (e) => {
  const id = +getRouterParam(e, 'id')!
  const c = await prisma.customer.findUnique({ where: { id } })
  if (!c) throw createError({ statusCode: 404 })
  return { customer: c, messages: await prisma.message.findMany({ where: { customerId: id }, orderBy: { receivedAt: 'asc' }, include: { order: true } }) }
})
