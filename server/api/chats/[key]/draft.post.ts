export default defineEventHandler(async (e) => {
  const { customerId } = parseKey(getRouterParam(e, 'key')!); if (!customerId) throw createError({ statusCode: 400, statusMessage: 'Alleen voor gekoppelde klanten' })
  const last = await prisma.message.findFirst({ where: { customerId, direction: 'IN' }, orderBy: { receivedAt: 'desc' } }); if (!last) throw createError({ statusCode: 400, statusMessage: 'Nog geen klantbericht' })
  const r = await aiAnswer(customerId, last.body); if (!r) throw createError({ statusCode: 502, statusMessage: 'AI kon geen antwoord maken (niet geconfigureerd of niet bereikbaar)' })
  await prisma.customer.update({ where: { id: customerId }, data: { aiDraft: r.reply, ...(r.needsHuman ? { needsHuman: true, humanReason: r.reason || 'Mens nodig' } : {}) } }); return r
})
