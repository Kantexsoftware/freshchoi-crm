export default defineEventHandler(async (e) => {
  const id = +getRouterParam(e, 'id')!; const b = await readBody(e); const data: any = {}
  if (b.pallets !== undefined) { const n = Math.floor(+b.pallets); if (!(n >= 1 && n <= 99)) throw createError({ statusCode: 400, statusMessage: 'Aantal pallets 1–99' }); data.pallets = n }
  if (b.deliveryStatus !== undefined) { if (!['GEPLAND', 'ONDERWEG', 'AFGELEVERD'].includes(b.deliveryStatus)) throw createError({ statusCode: 400, statusMessage: 'Ongeldige afleverstatus' }); data.deliveryStatus = b.deliveryStatus; data.deliveredAt = b.deliveryStatus === 'AFGELEVERD' ? new Date() : null }
  const o = await prisma.order.update({ where: { id }, data })
  await logEvent(id, b.deliveryStatus ? `Afleverstatus: ${b.deliveryStatus.toLowerCase()}` : `Aantal pallets: ${o.pallets}`)
  return { ok: true }
})
