export default defineEventHandler(async (e) => {
  const { customerId, addr } = parseKey(getRouterParam(e, 'key')!), b = await readBody(e), text = String(b?.text || '').trim().slice(0, 2000)
  if (!text) throw createError({ statusCode: 400, statusMessage: 'Typ eerst een bericht' })
  if (customerId) { const m = await notifyCustomer(null, customerId, text, 'Bericht van Freshchoi'); await prisma.customer.update({ where: { id: customerId }, data: { aiDraft: '', needsHuman: false, humanReason: '' } }); return m }
  const w = await sendWhatsAppDetailed(addr, text)
  return prisma.message.create({ data: { channel: 'WHATSAPP', direction: 'OUT', fromName: 'Freshchoi', fromAddr: addr, body: text, status: 'VERWERKT', sendStatus: w.ok ? 'VERZONDEN' : 'NIET_VERZONDEN', sendNote: w.ok ? 'verzonden via WhatsApp' : `niet verzonden – ${w.reason}`, waId: w.id || '', deliveryState: w.ok && w.id ? 'SENT' : '' } })
})
