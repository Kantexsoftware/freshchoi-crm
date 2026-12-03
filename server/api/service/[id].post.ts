export default defineEventHandler(async (e) => {
  const id = +getRouterParam(e, 'id')!
  const b = await readBody(e)
  const c = await prisma.customer.findUnique({ where: { id } })
  if (!c || !String(b.body || '').trim()) throw createError({ statusCode: 400, statusMessage: 'Typ eerst een bericht' })
  // verstuurt echt via WhatsApp (Evolution) of e-mail (SMTP) als geconfigureerd; anders alleen vastgelegd
  return notifyCustomer(null, id, String(b.body).trim(), 'Bericht van Freshchoi')
})
