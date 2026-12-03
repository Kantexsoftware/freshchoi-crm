// op: add {orderId} | remove {stopId} | order {ids:[stopId...]} (drag&drop volgorde) | eta {stopId, etaFrom, etaTo}
export default defineEventHandler(async (e) => {
  const id = +getRouterParam(e, 'id')!, b = await readBody(e), r = await prisma.route.findUnique({ where: { id } }); if (!r) throw createError({ statusCode: 404, statusMessage: 'Rit niet gevonden' })
  const hhmm = /^([01]\d|2[0-3]):[0-5]\d$/
  if (b.op === 'add') {
    const o = await prisma.order.findUnique({ where: { id: +b.orderId } }); if (!o || o.deliveryDate !== r.dag) throw createError({ statusCode: 400, statusMessage: 'Order hoort niet bij deze leverdag' })
    if (await prisma.stop.findUnique({ where: { orderId: o.id } })) throw createError({ statusCode: 400, statusMessage: 'Order staat al in een rit' })
    const seq = (await prisma.stop.count({ where: { routeId: id } })) + 1
    await prisma.stop.create({ data: { routeId: id, orderId: o.id, seq, token: newStopToken() } }); await logEvent(o.id, `Ingepland in ${r.name}, stop ${seq}`, 'LEVERING')
  } else if (b.op === 'remove') {
    if (r.status !== 'GEPLAND') throw createError({ statusCode: 409, statusMessage: 'Rit is al gestart' })
    const s = await prisma.stop.findFirst({ where: { id: +b.stopId, routeId: id } }); if (s) { await prisma.stop.delete({ where: { id: s.id } }); await logEvent(s.orderId, `Uit ${r.name} gehaald`, 'LEVERING') }
    const rest = await prisma.stop.findMany({ where: { routeId: id }, orderBy: { seq: 'asc' } }); for (const [i, x] of rest.entries()) await prisma.stop.update({ where: { id: x.id }, data: { seq: i + 1 } })
  } else if (b.op === 'order') {
    const ids: number[] = (b.ids || []).map(Number), have = (await prisma.stop.findMany({ where: { routeId: id } })).map(s => s.id)
    if (ids.length !== have.length || !ids.every(i => have.includes(i))) throw createError({ statusCode: 400, statusMessage: 'Ongeldige volgorde' })
    for (const [i, sid] of ids.entries()) await prisma.stop.update({ where: { id: sid }, data: { seq: i + 1 } })
  } else if (b.op === 'eta') {
    if (!hhmm.test(b.etaFrom) || !hhmm.test(b.etaTo) || b.etaTo <= b.etaFrom) throw createError({ statusCode: 400, statusMessage: 'Kies een geldig tijdvak (van < tot)' })
    const s = await prisma.stop.update({ where: { id: +b.stopId }, data: { etaFrom: b.etaFrom, etaTo: b.etaTo } }); await logEvent(s.orderId, `Bezorgvenster ${b.etaFrom}–${b.etaTo}`, 'LEVERING')
  } else throw createError({ statusCode: 400, statusMessage: 'Onbekende actie' })
  return { ok: true }
})
