export default defineEventHandler(async (e) => {
  const b = await readBody(e)
  if (!b.name?.trim()) throw createError({ statusCode: 400, statusMessage: 'Naam is verplicht' })
  return prisma.customer.create({ data: { name: b.name.trim(), contact: b.contact || '', phone: b.phone || '', email: b.email || '', city: b.city || '', channel: b.channel || 'WHATSAPP' } })
})
