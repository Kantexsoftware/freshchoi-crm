// acties: sent | paid | credit
export default defineEventHandler(async (e) => {
  const id = +getRouterParam(e, 'id')!; const { action, amount, note } = await readBody(e)
  const inv = await prisma.invoice.findUnique({ where: { id }, include: { order: { include: orderInclude } } }); if (!inv) throw createError({ statusCode: 404 })
  if (action === 'sent') { await prisma.invoice.update({ where: { id }, data: { status: 'VERZONDEN', sentAt: new Date() } }); await logEvent(inv.orderId, `Bon ${inv.number} gemarkeerd als verzonden`) }
  else if (action === 'paid') { await prisma.invoice.update({ where: { id }, data: { status: 'BETAALD', paidAt: new Date(), sentAt: inv.sentAt ?? new Date() } }); await logEvent(inv.orderId, `Bon ${inv.number} gemarkeerd als betaald`) }
  else if (action === 'credit') {
    const pm = await priceMap(inv.order.customerId)
    const auto = inv.order.lines.reduce((s, l) => s + Math.max(0, l.qty - l.picked) * linePrice(l, pm), 0)
    const amt = amount !== undefined && amount !== '' ? +amount : auto
    if (!(amt > 0)) throw createError({ statusCode: 400, statusMessage: 'Geen tekort om te crediteren' })
    await prisma.invoice.update({ where: { id }, data: { creditAmount: amt, creditNumber: `CR-${inv.number}`, creditNote: String(note || 'Tekort geleverde aantallen') } })
    await logEvent(inv.orderId, `Creditnota CR-${inv.number} aangemaakt (€ ${amt.toFixed(2)} excl.)`)
  } else throw createError({ statusCode: 400, statusMessage: 'Onbekende actie' })
  return { ok: true }
})
