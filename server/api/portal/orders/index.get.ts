export default defineEventHandler(async (e) => {
  const { customerId } = await portalCtx(e)
  const os = await prisma.order.findMany({ where: { customerId }, include: { lines: true, stop: true }, orderBy: { id: 'desc' }, take: 100 })
  return { orders: await Promise.all(os.map(async o => ({ id: o.id, number: o.number, deliveryDate: o.deliveryDate, status: o.status, colli: o.lines.reduce((n, l) => n + l.qty, 0), delivery: o.stop?.status ?? '', steps: timeline(o), edit: await editState(o) }))) }
})
