export default defineEventHandler(async (e) => {
  const dag = String(getQuery(e).dag || todayStr())
  const orders = await prisma.order.findMany({ where: { deliveryDate: dag }, include: orderInclude, orderBy: [{ createdAt: 'desc' }, { number: 'desc' }] })
  const by: Record<string, number> = {}
  for (const o of orders) by[o.status] = (by[o.status] || 0) + 1
  const att: { kind: string; title: string; detail: string; link: string }[] = []
  const pending = await prisma.order.findMany({ where: { status: 'NOG_BEVESTIGEN' }, include: orderInclude, orderBy: [{ createdAt: 'desc' }, { number: 'desc' }] })
  for (const o of pending) {
    const f = flags(o)
    if (f.unclear) att.push({ kind: 'bericht', title: `Onduidelijk bericht (VO-${o.number})`, detail: o.customer ? o.customer.name : 'Klant niet herkend', link: '/inbox' })
    else if (f.check) att.push({ kind: 'aantal', title: `Controleer aantal (VO-${o.number})`, detail: `${o.customer?.name} – voorstel o.b.v. eerdere orders`, link: '/inbox' })
  }
  for (const s of await shortages(dag)) att.push({ kind: 'voorraad', title: `Voorraadtekort ${s.name}`, detail: `${s.demand} nodig, ${s.stock} op voorraad (tekort ${s.short})`, link: '/voorraad' })
  const issues = orders.filter(o => o.lines.some(l => l.state === 'TEKORT'))
  for (const o of issues) att.push({ kind: 'tekort', title: `Tekort gemeld bij VO-${o.number}`, detail: o.customer?.name ?? '', link: `/orders/${o.id}` })
  const ready = orders.filter(o => o.status === 'GECONTROLEERD')
  return {
    dag,
    kpi: { orders: orders.length, nogBevestigen: by.NOG_BEVESTIGEN || 0, wordtGepickt: by.WORDT_GEPICKT || 0, gereed: (by.GECONTROLEERD || 0) + (by.BON_AANGEMAAKT || 0), bonTeMaken: ready.length, colli: orders.reduce((s, o) => s + o.lines.reduce((a, l) => a + l.qty, 0), 0) },
    byStatus: by, attention: att,
    inbox: await prisma.message.count({ where: { direction: 'IN', status: 'NIEUW', readAt: null } })
  }
})
