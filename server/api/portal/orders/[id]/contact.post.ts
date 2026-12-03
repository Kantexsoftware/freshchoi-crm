// Na de wijzigtermijn: bericht naar kantoor (komt in Inbox/klantenservice)
export default defineEventHandler(async (e) => {
  const { customerId } = await portalCtx(e), id = +getRouterParam(e, 'id')!, o = await ownOrder(customerId, id), b = await readBody(e)
  const text = String(b?.text || '').trim().slice(0, 500) || 'Ik wil graag mijn bestelling wijzigen of annuleren.'
  const c = await prisma.customer.findUnique({ where: { id: customerId } })
  await prisma.message.create({ data: { channel: 'PORTAAL', direction: 'IN', fromName: c?.name ?? '', subject: `Wijzigingsverzoek VO-${o.number}`, body: `[Wijzigingsverzoek VO-${o.number}] ${text}`, customerId, orderId: id } })
  await logEvent(id, `Klant vraagt wijziging via portaal: ${text}`); return { ok: true }
})
