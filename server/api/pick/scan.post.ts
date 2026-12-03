export default defineEventHandler(async (e) => {
  const { lineId, barcode } = await readBody(e)
  const line = await prisma.orderLine.findUnique({ where: { id: +lineId }, include: { product: true, order: true } })
  if (!line) throw createError({ statusCode: 404 })
  if (!['BEVESTIGD', 'WORDT_GEPICKT'].includes(line.order.status)) throw createError({ statusCode: 400, statusMessage: 'Deze order kan niet (meer) gepickt worden' })
  if (line.order.paused) throw createError({ statusCode: 400, statusMessage: 'Picken is gepauzeerd – hervat eerst' })
  const me = requireUser(e)
  if (line.order.status === 'BEVESTIGD') { await prisma.order.update({ where: { id: line.orderId }, data: { status: 'WORDT_GEPICKT', ...(line.order.pickerId ? {} : { pickerId: me.id, pickerName: me.name }) } }); await logEvent(line.orderId, `Picken gestart door ${me.name}`) }
  else if (!line.order.pickerId) await prisma.order.update({ where: { id: line.orderId }, data: { pickerId: me.id, pickerName: me.name } })
  const raw = String(barcode || '').replace(/[\u0000-\u001f]/g, '').trim()
  // accepteer FC:<sku>, een URL die eindigt op de sku/barcode, of de kale code
  const code = raw.replace(/^FC:/i, '').replace(/^https?:\/\/\S*\//i, '').trim()
  const digits = (s?: string | null) => (s && /^\d+$/.test(s) ? s.replace(/^0+/, '') : null) // UPC-A (12) == EAN-13 met voorloopnul
  const same = (p: { barcode: string | null; sku: string | null }) =>
    (!!p.barcode && (code === p.barcode || (digits(code) !== null && digits(code) === digits(p.barcode)))) ||
    (!!p.sku && code.toLowerCase() === p.sku.toLowerCase())
  if (same(line.product)) {
    if (line.state === 'OPEN') await prisma.orderLine.update({ where: { id: line.id }, data: { state: 'GESCAND', pickedAt: new Date() } }), await logEvent(line.orderId, `Gescand: ${line.product.name} (juist artikel)`, 'PICK')
    return { ok: true }
  }
  const other = (await prisma.product.findMany({ select: { id: true, name: true, barcode: true, sku: true, origin: true, country: true } })).find(same)
  await logEvent(line.orderId, `Verkeerd artikel gescand: ${other?.name ?? 'onbekende barcode ' + code} (verwacht ${line.product.name}) – geweigerd`, 'FOUT')
  return { ok: false, scanned: other?.name ?? 'Onbekende barcode', scannedOrigin: other ? originLabel(other.origin, other.country) : '', expected: line.product.name }
})
