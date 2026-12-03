// Voorstel (AI) toepassen of afwijzen: alleen door gebruiker, alleen vóór picken, alleen orders van deze klant
export default defineEventHandler(async (e) => {
  const { customerId } = parseKey(getRouterParam(e, 'key')!), b = await readBody(e), u = await requireUser(e)
  if (!customerId) throw createError({ statusCode: 400, statusMessage: 'Alleen voor gekoppelde klanten' })
  const m = await prisma.message.findFirst({ where: { id: +b?.messageId, customerId } }); if (!m || !m.proposal) throw createError({ statusCode: 404, statusMessage: 'Voorstel niet gevonden' })
  const pr = JSON.parse(m.proposal); if (pr.state !== 'OPEN') throw createError({ statusCode: 409, statusMessage: 'Voorstel is al afgehandeld' })
  if (b.dismiss) { await prisma.message.update({ where: { id: m.id }, data: { proposal: JSON.stringify({ ...pr, state: 'DISMISSED' }) } }); return { ok: true } }
  const o = await prisma.order.findFirst({ where: { id: pr.orderId, customerId }, include: { lines: true } }); if (!o) throw createError({ statusCode: 404, statusMessage: 'Order niet gevonden' })
  if (!['NOG_BEVESTIGEN', 'BEVESTIGD'].includes(o.status) || o.lines.some(l => l.picked > 0)) throw createError({ statusCode: 409, statusMessage: 'Order is al in pick – wijziging niet meer mogelijk' })
  for (const c of pr.changes) {
    const l = o.lines.find(x => x.productId === c.productId)
    if (c.to <= 0) { if (l) await prisma.orderLine.delete({ where: { id: l.id } }) }
    else if (l) await prisma.orderLine.update({ where: { id: l.id }, data: { qty: c.to, uncertain: false, hint: '' } })
    else await prisma.orderLine.create({ data: { orderId: o.id, productId: c.productId, qty: c.to } })
  }
  if (pr.deliveryDate) await prisma.order.update({ where: { id: o.id }, data: { deliveryDate: pr.deliveryDate } })
  await logEvent(o.id, `Wijziging via chat toegepast door ${u.name}: ${pr.changes.map((c: any) => `${c.name} ${c.from}→${c.to}`).join(', ')}${pr.deliveryDate ? `, leverdag ${pr.deliveryDate}` : ''}`)
  await prisma.message.update({ where: { id: m.id }, data: { proposal: JSON.stringify({ ...pr, state: 'APPLIED' }) } }); return { ok: true }
})
