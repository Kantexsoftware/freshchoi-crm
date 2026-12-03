export default defineEventHandler(async (e) => {
  const weeks = Math.min(26, Math.max(1, +(getQuery(e).weeks as string) || 8))
  const from = addDays(todayStr(), -weeks * 7)
  const orders = await prisma.order.findMany({ where: { deliveryDate: { gte: from }, status: { in: ['GECONTROLEERD', 'BON_AANGEMAAKT', 'WORDT_GEPICKT'] } }, include: { customer: true, lines: { include: { product: true } } } })
  const byC = new Map<string, number>(), byP = new Map<string, number>(), byW = new Map<string, number>(); const short: any[] = []; let lines = 0, bad = 0, total = 0
  for (const o of orders) {
    const pm = await priceMap(o.customerId); const mon = addDays(o.deliveryDate, -((parseYmd(o.deliveryDate).getDay() + 6) % 7))
    for (const l of o.lines) {
      const amt = l.picked * linePrice(l, pm); total += amt
      byC.set(o.customer?.name ?? 'Onbekend', (byC.get(o.customer?.name ?? 'Onbekend') ?? 0) + amt); byP.set(l.product.name, (byP.get(l.product.name) ?? 0) + amt); byW.set(mon, (byW.get(mon) ?? 0) + amt)
      if (['GECONTROLEERD', 'BON_AANGEMAAKT'].includes(o.status)) { lines++; if (l.picked < l.qty) { bad++; short.push({ order: o.number, id: o.id, customer: o.customer?.name ?? '', product: l.product.name, besteld: l.qty, gepickt: l.picked }) } }
    }
  }
  const top = (m: Map<string, number>, n = 10) => [...m.entries()].sort((a, b) => b[1] - a[1]).slice(0, n).map(([name, amount]) => ({ name, amount: Math.round(amount * 100) / 100 }))
  return { weeks, from, total: Math.round(total * 100) / 100, perCustomer: top(byC), perProduct: top(byP), perWeek: [...byW.entries()].sort().map(([week, amount]) => ({ week, amount: Math.round(amount * 100) / 100 })), pickLines: lines, shortLines: bad, errorPct: lines ? Math.round((bad / lines) * 1000) / 10 : 0, shortages: short.slice(0, 50) }
})
