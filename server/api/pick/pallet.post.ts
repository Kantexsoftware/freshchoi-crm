export default defineEventHandler(async (e) => {
  const { orderId } = await readBody(e)
  const o = await getOrder(+orderId)
  if (!o) throw createError({ statusCode: 404 })
  const pp = pickProgress(o.lines)
  if (pp.done !== pp.total || !pp.total) throw createError({ statusCode: 400, statusMessage: `Pallet pas gereed bij ${pp.total}/${pp.total} regels (nu ${pp.done}/${pp.total})` })
  await prisma.order.update({ where: { id: o.id }, data: { status: 'GECONTROLEERD' } })
  await logEvent(o.id, 'Pallet gereed – order gecontroleerd')
  return { ok: true }
})
