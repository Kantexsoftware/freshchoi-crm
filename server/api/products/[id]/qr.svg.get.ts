import QRCode from 'qrcode'
export default defineEventHandler(async (e) => {
  const p = await prisma.product.findUnique({ where: { id: +getRouterParam(e, 'id')! } })
  if (!p) throw createError({ statusCode: 404 })
  setHeader(e, 'content-type', 'image/svg+xml'); setHeader(e, 'cache-control', 'private, max-age=300')
  return QRCode.toString(`FC:${p.sku || p.barcode}`, { type: 'svg', margin: 1, errorCorrectionLevel: 'M', color: { dark: '#1F2A1F', light: '#FFFFFF' } })
})
