export default defineEventHandler(async (e) => {
  const id = +getRouterParam(e, 'id')!; const b = await readBody(e)
  if (!b.name?.trim()) throw createError({ statusCode: 400, statusMessage: 'Naam is verplicht' })
  const clash = b.barcode ? await prisma.product.findFirst({ where: { barcode: String(b.barcode).trim(), NOT: { id } } }) : null
  if (clash) throw createError({ statusCode: 400, statusMessage: 'Barcode is al in gebruik' })
  const d: any = { name: b.name.trim(), synonyms: b.synonyms ?? '', origin: b.origin === 'IMPORT' ? 'IMPORT' : 'EIGEN', country: b.origin === 'IMPORT' ? (b.country || 'Onbekend') : 'Nederland', unit: b.unit || 'doos (5 kg)', price: +b.price || 0, location: b.location ?? '', minStock: +b.minStock || 0, category: b.category ?? '', supplier: b.supplier ?? '' }
  if (b.barcode) d.barcode = String(b.barcode).trim()
  if (b.sku) d.sku = String(b.sku).trim()
  if (typeof b.archived === 'boolean') d.archived = b.archived
  return prisma.product.update({ where: { id }, data: d })
})
