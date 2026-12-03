export default defineEventHandler(async (e) => {
  const { customerId } = await portalCtx(e), o = await ownOrder(customerId, +getRouterParam(e, 'id')!)
  if (!['GECONTROLEERD', 'BON_AANGEMAAKT'].includes(o.status) && o.deliveryStatus !== 'AFGELEVERD') throw createError({ statusCode: 409, statusMessage: 'Pakbon is nog niet beschikbaar' })
  setHeader(e, 'content-type', 'application/pdf'); setHeader(e, 'content-disposition', `inline; filename="pakbon-VO-${o.number}.pdf"`); return await pdfPakbon(o.id)
})
