// {deliveryDate, note, lines:[{productId, qty}]} of {repeat:true, deliveryDate}
export default defineEventHandler(async (e) => {
  const { customerId } = await portalCtx(e), b = await readBody(e), r = await dayRules()
  if (!r.ok(String(b.deliveryDate))) throw createError({ statusCode: 400, statusMessage: `Kies een geldige leverdag (vroegste ${r.first}, bestel vóór ${r.cutoff} voor de volgende dag)` })
  let lines: { productId: number; qty: number }[] = []
  if (b.repeat) { const last = await prisma.order.findFirst({ where: { customerId, status: { not: 'GEANNULEERD' } }, orderBy: { id: 'desc' }, include: { lines: true } }); if (!last) throw createError({ statusCode: 400, statusMessage: 'Er is nog geen eerdere bestelling' }); lines = last.lines.map(l => ({ productId: l.productId, qty: l.qty })) }
  else lines = (Array.isArray(b.lines) ? b.lines : []).map((l: any) => ({ productId: +l.productId, qty: Math.floor(+l.qty) })).filter((l: any) => l.qty > 0)
  if (!lines.length) throw createError({ statusCode: 400, statusMessage: 'Kies minstens één product' })
  if (lines.some(l => l.qty > 999)) throw createError({ statusCode: 400, statusMessage: 'Aantal te groot' })
  const ps = await prisma.product.findMany({ where: { id: { in: lines.map(l => l.productId) }, archived: false } })
  if (ps.length !== new Set(lines.map(l => l.productId)).size) throw createError({ statusCode: 400, statusMessage: 'Onbekend of niet beschikbaar product' })
  const merged = [...lines.reduce((m, l) => m.set(l.productId, (m.get(l.productId) || 0) + l.qty), new Map<number, number>())]
  const auto = (await getSettings())['portal.autoConfirm'] === '1', number = await nextNumber(), note = String(b.note || '').slice(0, 500)
  const o = await prisma.order.create({ data: { number, customerId, deliveryDate: b.deliveryDate, channel: 'PORTAAL', source: 'PORTAAL', status: auto ? 'BEVESTIGD' : 'NOG_BEVESTIGEN', note, lines: { create: merged.map(([productId, qty]) => ({ productId, qty })) } } })
  await logEvent(o.id, `Besteld via klantportaal${auto ? ' (automatisch bevestigd)' : ''}`)
  const c = await prisma.customer.findUnique({ where: { id: customerId } })
  await prisma.message.create({ data: { channel: 'PORTAAL', direction: 'IN', fromName: c?.name ?? '', body: `Portaalbestelling VO-${number} voor ${b.deliveryDate}: ${merged.length} regels${note ? ' – ' + note : ''}`, customerId, orderId: o.id, status: auto ? 'VERWERKT' : 'NIEUW' } })
  return { ok: true, id: o.id, number }
})
