// start / pauze / hervat / toewijzen
export default defineEventHandler(async (e) => {
  const { orderId, action, pickerId } = await readBody(e)
  const me = requireUser(e)
  const o = await prisma.order.findUnique({ where: { id: +orderId } })
  if (!o) throw createError({ statusCode: 404 })
  if (!['BEVESTIGD', 'WORDT_GEPICKT'].includes(o.status)) throw createError({ statusCode: 400, statusMessage: 'Order staat niet in picken' })
  if (action === 'start') {
    await prisma.order.update({ where: { id: o.id }, data: { status: 'WORDT_GEPICKT', paused: false, pickerId: me.id, pickerName: me.name } })
    await logEvent(o.id, `Picken gestart door ${me.name}`)
  } else if (action === 'pause') { await prisma.order.update({ where: { id: o.id }, data: { paused: true } }); await logEvent(o.id, `Picken gepauzeerd door ${me.name}`) }
  else if (action === 'resume') { await prisma.order.update({ where: { id: o.id }, data: { paused: false } }); await logEvent(o.id, `Picken hervat door ${me.name}`) }
  else if (action === 'assign') {
    const u = await prisma.user.findFirst({ where: { id: +pickerId, active: true } })
    if (!u) throw createError({ statusCode: 400, statusMessage: 'Kies een picker' })
    await prisma.order.update({ where: { id: o.id }, data: { pickerId: u.id, pickerName: u.name } }); await logEvent(o.id, `Order toegewezen aan ${u.name}`)
  } else throw createError({ statusCode: 400, statusMessage: 'Onbekende actie' })
  return { ok: true }
})
