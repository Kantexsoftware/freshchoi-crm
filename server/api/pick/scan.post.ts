export default defineEventHandler(async (e) => {
  const { lineId, barcode } = await readBody(e)
  const line = await prisma.orderLine.findUnique({ where: { id: +lineId }, include: { product: true, order: true } })
  if (!line) throw createError({ statusCode: 404 })
  if (line.order.status === 'BEVESTIGD') { await prisma.order.update({ where: { id: line.orderId }, data: { status: 'WORDT_GEPICKT' } }); await logEvent(line.orderId, 'Picken gestart') }
  const code = String(barcode || '').trim()
  if (code === line.product.barcode) {
    if (line.state === 'OPEN') await prisma.orderLine.update({ where: { id: line.id }, data: { state: 'GESCAND' } })
    return { ok: true }
  }
  const other = await prisma.product.findUnique({ where: { barcode: code } })
  await logEvent(line.orderId, `Verkeerd artikel gescand: ${other?.name ?? 'onbekende barcode ' + code} (verwacht ${line.product.name}) – geweigerd`, 'FOUT')
  return { ok: false, scanned: other?.name ?? 'Onbekende barcode', scannedOrigin: other ? originLabel(other.origin, other.country) : '', expected: line.product.name }
})
