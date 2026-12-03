// {stopId, result:'AFGELEVERD'|'PROBLEEM', note, photo(dataURL), signature(dataURL)}
const img = (s: any) => typeof s === 'string' && /^data:image\/(png|jpeg);base64,/.test(s) && s.length < 1_500_000 ? s : ''
export default defineEventHandler(async (e) => {
  const me = requireUser(e), b = await readBody(e)
  const s = await prisma.stop.findUnique({ where: { id: +b.stopId }, include: { route: true } })
  if (!s || (me.role === 'CHAUFFEUR' && s.route.driverId !== me.id)) throw createError({ statusCode: 404, statusMessage: 'Stop niet gevonden' })
  if (s.route.status !== 'ACTIEF') throw createError({ statusCode: 409, statusMessage: 'Start eerst de rit' })
  if (['AFGELEVERD', 'PROBLEEM'].includes(s.status)) throw createError({ statusCode: 409, statusMessage: 'Stop is al afgehandeld' })
  const note = String(b.note || '').slice(0, 500)
  if (b.result === 'PROBLEEM') {
    if (!note) throw createError({ statusCode: 400, statusMessage: 'Beschrijf het probleem (niet thuis, geweigerd, …)' })
    await prisma.stop.update({ where: { id: s.id }, data: { status: 'PROBLEEM', note } }); await prisma.order.update({ where: { id: s.orderId }, data: { deliveryStatus: 'PROBLEEM' } }); await logEvent(s.orderId, `Levering niet gelukt: ${note}`, 'FOUT')
  } else if (b.result === 'AFGELEVERD') {
    await prisma.stop.update({ where: { id: s.id }, data: { status: 'AFGELEVERD', deliveredAt: new Date(), note, photo: img(b.photo), signature: img(b.signature) } })
    await prisma.order.update({ where: { id: s.orderId }, data: { deliveryStatus: 'AFGELEVERD', deliveredAt: new Date() } })
    await logEvent(s.orderId, `Afgeleverd door ${me.name}${img(b.photo) ? ' (foto)' : ''}${img(b.signature) ? ' (handtekening)' : ''}${note ? ': ' + note : ''}`, 'LEVERING'); await sendStopMessage(s.id, 'afgeleverd', me.name)
  } else throw createError({ statusCode: 400, statusMessage: 'Onbekend resultaat' })
  await advance(s.routeId, me.name); return { ok: true }
})
