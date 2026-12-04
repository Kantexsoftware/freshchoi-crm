export default defineEventHandler(async (e) => {
  const dag = String(getQuery(e).dag || todayStr())
  const orders = await prisma.order.findMany({ where: { deliveryDate: dag }, include: orderInclude, orderBy: [{ createdAt: 'desc' }, { number: 'desc' }] })
  const totals = new Map<number, { name: string; unit: string; origin: string; country: string; qty: number; location: string }>()
  for (const o of orders.filter(o => o.status !== 'GEANNULEERD')) for (const l of o.lines) {
    const t = totals.get(l.productId) ?? { name: l.product.name, unit: l.product.unit, origin: l.product.origin, country: l.product.country, location: l.product.location, qty: 0 }
    t.qty += l.qty; totals.set(l.productId, t)
  }
  const list = await Promise.all(orders.map(o => summarize(o)))
  return {
    dag, orders: list.map(o => ({ id: o!.id, number: o!.number, customer: o!.customer?.name ?? 'Onbekende klant', channel: o!.channel, status: o!.status, lines: o!.lines.length, colli: o!.colli, progress: o!.progress, invoice: o!.invoice ? { number: o!.invoice.number, wefactId: o!.invoice.wefactId } : null, unclear: o!.unclear, check: o!.check, pickerName: o!.pickerName, deliveryStatus: o!.deliveryStatus })),
    totals: [...totals.values()].sort((a, b) => a.location.localeCompare(b.location)),
    shortages: await shortages(dag)
  }
})
