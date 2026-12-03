export default defineEventHandler(async (e) => {
  const id = +getRouterParam(e, 'id')!
  const o = await getOrder(id)
  if (!o) throw createError({ statusCode: 404 })
  const edited = String((await readBody(e).catch(() => null))?.body || '').trim()
  const body = edited || replyText({ customerName: o.customer?.name ?? '', deliveryDate: o.deliveryDate, notes: '', lines: o.lines.map(l => ({ qty: l.qty, name: l.product.name, unit: l.product.unit, uncertain: l.uncertain, hint: l.hint })) })
  const m = await notifyCustomer(id, o.customerId, body, `Je bestelling VO-${o.number}`)
  await prisma.message.updateMany({ where: { orderId: id, direction: 'IN', status: 'NIEUW' }, data: { status: 'NAGEVRAAGD' } })
  await logEvent(id, `Nagevraagd bij klant (${m.sendNote})`, m.sendStatus === 'VERZONDEN' ? 'INFO' : 'FOUT')
  return { ok: true, body, sendStatus: m.sendStatus, sendNote: m.sendNote }
})
