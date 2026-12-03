export default defineEventHandler(async (e) => {
  const b = await readBody(e)
  if (!b.name?.trim()) throw createError({ statusCode: 400, statusMessage: 'Naam is verplicht' })
  return prisma.product.update({ where: { id: +getRouterParam(e, 'id')! }, data: { name: b.name.trim(), synonyms: b.synonyms || '', origin: b.origin === 'IMPORT' ? 'IMPORT' : 'EIGEN', country: b.origin === 'IMPORT' ? (b.country || 'Onbekend') : 'Nederland', unit: b.unit, price: +b.price || 0, location: b.location || '', minStock: +b.minStock || 0 } })
})
