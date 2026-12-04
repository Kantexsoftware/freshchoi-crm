// Demo-data opruimen: verwijdert alle demo-klanten (isDemo) met hun orders, berichten, prijzen, facturen,
// stops en portaalaccounts, plus voorraadmutaties van demo-orders. Echte (live) berichten/orders blijven staan;
// echte WhatsApp-berichten die aan een demo-klant gekoppeld waren worden losgekoppeld i.p.v. verwijderd.
// Na het opruimen wordt 'demo.purged' gezet zodat de seed nooit meer demo-data laadt.
export async function purgeDemo(apply: boolean) {
  const demo = await prisma.customer.findMany({ where: { isDemo: true }, select: { id: true } })
  const cIds = demo.map(c => c.id)
  // echte binnengekomen berichten (via WhatsApp/mail-koppeling) herkennen we aan waId/extId
  const realMsgWhere = { customerId: { in: cIds }, OR: [{ waId: { not: '' } }, { extId: { not: '' } }] }
  const realMsgs = await prisma.message.findMany({ where: realMsgWhere, select: { id: true, orderId: true } })
  const keepOrderIds = new Set(realMsgs.map(m => m.orderId).filter((x): x is number => !!x))
  const orders = await prisma.order.findMany({ where: { customerId: { in: cIds } }, select: { id: true } })
  const delOrderIds = orders.map(o => o.id).filter(id => !keepOrderIds.has(id))
  const counts = {
    klanten: cIds.length,
    orders: delOrderIds.length,
    berichten: await prisma.message.count({ where: { OR: [{ customerId: { in: cIds }, waId: '', extId: '' }, { orderId: { in: delOrderIds } }], NOT: { id: { in: realMsgs.map(m => m.id) } } } }),
    facturen: await prisma.invoice.count({ where: { orderId: { in: delOrderIds } } }),
    voorraadmutaties: await prisma.stockMove.count({ where: { orderId: { in: delOrderIds } } }),
    portaalaccounts: await prisma.user.count({ where: { role: 'KLANT' } }),
    echteBerichtenLosgekoppeld: realMsgs.length,
    echteOrdersBehouden: keepOrderIds.size,
  }
  if (!apply) return { dryRun: true, counts }

  await prisma.$transaction(async (tx) => {
    // echte berichten + hun orders loskoppelen van de demo-klant (blijven zichtbaar op afzender)
    await tx.message.updateMany({ where: realMsgWhere, data: { customerId: null } })
    if (keepOrderIds.size) await tx.order.updateMany({ where: { id: { in: [...keepOrderIds] } }, data: { customerId: null } })
    await tx.message.deleteMany({ where: { OR: [{ customerId: { in: cIds } }, { orderId: { in: delOrderIds } }] } })
    await tx.invoice.deleteMany({ where: { orderId: { in: delOrderIds } } })
    await tx.stop.deleteMany({ where: { orderId: { in: delOrderIds } } })
    await tx.stockMove.deleteMany({ where: { orderId: { in: delOrderIds } } })
    await tx.order.deleteMany({ where: { id: { in: delOrderIds } } }) // regels + events cascaden
    await tx.customerPrice.deleteMany({ where: { customerId: { in: cIds } } })
    await tx.session.deleteMany({ where: { user: { role: 'KLANT' } } })
    await tx.user.deleteMany({ where: { role: 'KLANT' } })
    await tx.customer.deleteMany({ where: { id: { in: cIds } } })
    // lege ritten opruimen
    await tx.route.deleteMany({ where: { stops: { none: {} } } })
    await tx.setting.upsert({ where: { key: 'demo.purged' }, update: { value: new Date().toISOString() }, create: { key: 'demo.purged', value: new Date().toISOString() } })
  })
  return { ok: true, counts }
}

export async function demoPurged() {
  return !!(await prisma.setting.findUnique({ where: { key: 'demo.purged' } }))
}
