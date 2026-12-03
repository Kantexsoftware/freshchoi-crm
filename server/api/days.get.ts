export default defineEventHandler(async () => {
  const today = todayStr()
  const rows = await prisma.order.groupBy({ by: ['deliveryDate'], _count: true, where: { deliveryDate: { gte: addDays(today, -3) } }, orderBy: { deliveryDate: 'asc' } })
  const set = new Map(rows.map(r => [r.deliveryDate, r._count]))
  for (let i = -1; i <= 3; i++) if (!set.has(addDays(today, i))) set.set(addDays(today, i), 0)
  return { today, days: [...set.entries()].sort().map(([date, count]) => ({ date, count, label: dagLabel(date) })) }
})
