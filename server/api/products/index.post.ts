export default defineEventHandler(async (e) => {
  const b = await readBody(e)
  if (!b.name?.trim() || !b.barcode?.trim()) throw createError({ statusCode: 400, statusMessage: 'Naam en barcode zijn verplicht' })
  if (await prisma.product.findUnique({ where: { barcode: b.barcode.trim() } })) throw createError({ statusCode: 400, statusMessage: 'Barcode bestaat al' })
  return prisma.product.create({ data: { name: b.name.trim(), synonyms: b.synonyms || '', origin: b.origin === 'IMPORT' ? 'IMPORT' : 'EIGEN', country: b.origin === 'IMPORT' ? (b.country || 'Onbekend') : 'Nederland', unit: b.unit || 'doos (5 kg)', price: +b.price || 0, barcode: b.barcode.trim(), location: b.location || '', stock: +b.stock || 0, minStock: +b.minStock || 0 } })
})
