export default defineEventHandler(async (e) => {
  const o = await summarize(await getOrder(+getRouterParam(e, 'id')!))
  if (!o) throw createError({ statusCode: 404, statusMessage: 'Order niet gevonden' })
  const reply = replyText({ customerName: o.customer?.name ?? '', deliveryDate: o.deliveryDate, notes: '', lines: o.lines.map(l => ({ qty: l.qty, name: l.product.name, unit: l.product.unit, uncertain: l.uncertain, hint: l.hint })) })
  return { ...o, reply }
})
