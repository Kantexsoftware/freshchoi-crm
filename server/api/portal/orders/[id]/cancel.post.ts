export default defineEventHandler(async (e) => {
  const { customerId } = await portalCtx(e), id = +getRouterParam(e, 'id')!, o = await ownOrder(customerId, id), st = await editState(o)
  if (!st.editable) throw createError({ statusCode: 409, statusMessage: `Annuleren niet meer mogelijk: ${st.reason}` })
  await prisma.order.update({ where: { id }, data: { status: 'GEANNULEERD' } }); await prisma.stop.deleteMany({ where: { orderId: id } })
  await prisma.message.updateMany({ where: { orderId: id, direction: 'IN', status: 'NIEUW' }, data: { status: 'GEARCHIVEERD' } })
  await logEvent(id, 'Klant annuleerde via portaal')
  await prisma.message.create({ data: { channel: 'PORTAAL', direction: 'IN', fromName: String((await prisma.customer.findUnique({ where: { id: customerId } }))?.name), body: `Klant annuleerde VO-${o.number}`, customerId, orderId: id } })
  return { ok: true }
})
