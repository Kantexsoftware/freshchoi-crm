export default defineEventHandler(async (e) => {
  const id = +getRouterParam(e, 'id')!
  const c = await prisma.customer.findUnique({ where: { id }, include: { orders: { orderBy: { deliveryDate: 'desc' }, take: 15, include: { lines: true } } } })
  if (!c) throw createError({ statusCode: 404, statusMessage: 'Klant niet gevonden' })
  return c
})
