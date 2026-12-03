export default defineEventHandler(async (e) => {
  const { lineId, barcode } = await readBody(e)
  const line = await prisma.orderLine.findUnique({ where: { id: +lineId }, include: { product: true, order: true } })
  if (!line) throw createError({ statusCode: 404 })
  if (!['BEVESTIGD', 'WORDT_GEPICKT'].includes(line.order.status)) throw createError({ statusCode: 400, statusMessage: 'Deze order kan niet (meer) gepickt worden' })
  if (line.order.paused) throw createError({ statusCode: 400, statusMessage: 'Picken is gepauzeerd – hervat eerst' })
  const me = requireUser(e)
  if (line.order.status === 'BEVESTIGD') { await prisma.order.update({ where: { id: line.orderId }, data: { status: 'WORDT_GEPICKT', ...(line.order.pickerId ? {} : { pickerId: me.id, pickerName: me.name }) } }); await logEvent(line.orderId, `Picken gestart door ${me.name}`) }
  else if (!line.order.pickerId) await prisma.order.update({ where: { id: line.orderId }, data: { pickerId: me.id, pickerName: me.name } })
  const code = String(barcode || '').trim().replace(/^FC:/i, '')
  if (code === line.product.barcode || (line.product.sku && code.toLowerCase() === line.product.sku.toLowerCase())) {
    if (line.state === 'OPEN') await prisma.orderLine.update({ where: { id: line.id }, data: { state: 'GESCAND', pickedAt: new Date() } }), await logEvent(line.orderId, `Gescand: ${line.product.name} (juist artikel)`, 'PICK')
    return { ok: true }
  }
  const other = await prisma.product.findFirst({ where: { OR: [{ barcode: code }, { sku: code }] } })
  await logEvent(line.orderId, `Verkeerd artikel gescand: ${other?.name ?? 'onbekende barcode ' + code} (verwacht ${line.product.name}) – geweigerd`, 'FOUT')
  return { ok: false, scanned: other?.name ?? 'Onbekende barcode', scannedOrigin: other ? originLabel(other.origin, other.country) : '', expected: line.product.name }
})
