export default defineEventHandler(async (e) => {
  const b = await readBody(e)
  if (!b.text || String(b.text).trim().length < 3) throw createError({ statusCode: 400, statusMessage: 'Plak eerst een bericht' })
  const r = await ingestMessage({ channel: b.channel === 'EMAIL' ? 'EMAIL' : 'WHATSAPP', text: String(b.text), fromName: b.fromName, fromAddr: b.fromAddr, subject: b.subject })
  return { orderId: r.order.id, number: r.order.number }
})
