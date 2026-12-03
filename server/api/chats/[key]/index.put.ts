export default defineEventHandler(async (e) => {
  const { customerId } = parseKey(getRouterParam(e, 'key')!), b = await readBody(e); if (!customerId) throw createError({ statusCode: 400, statusMessage: 'Alleen voor gekoppelde klanten' })
  const data: any = {}
  if ('aiMode' in b) { if (!['', 'MANUAL', 'CONCEPT', 'AUTO'].includes(b.aiMode)) throw createError({ statusCode: 400, statusMessage: 'Onbekende modus' }); data.aiMode = b.aiMode }
  if (b.needsHuman === false) { data.needsHuman = false; data.humanReason = '' }
  if (typeof b.aiDraft === 'string') data.aiDraft = b.aiDraft.slice(0, 2000)
  await prisma.customer.update({ where: { id: customerId }, data }); return { ok: true }
})
