export default defineEventHandler(async (e) => {
  const id = +getRouterParam(e, 'id')!
  const b = await readBody(e)
  const c = await prisma.customer.findUnique({ where: { id } })
  if (!c || !b.body?.trim()) throw createError({ statusCode: 400, statusMessage: 'Typ eerst een bericht' })
  return prisma.message.create({ data: { channel: b.channel === 'EMAIL' ? 'EMAIL' : c.channel === 'EMAIL' ? 'EMAIL' : 'WHATSAPP', direction: 'OUT', fromName: 'Freshchoi', customerId: id, body: b.body.trim(), status: 'VERWERKT' } })
})
