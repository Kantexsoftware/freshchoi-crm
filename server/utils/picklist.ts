import { prisma } from './db'
/** Enige bron voor picklijst: scherm, print en PDF gebruiken exact dit. */
export async function buildPicklist(dag: string) {
  const orders = await prisma.order.findMany({ where: { deliveryDate: dag, status: { notIn: ['NOG_BEVESTIGEN', 'GEANNULEERD'] } }, include: orderInclude, orderBy: { number: 'asc' } })
  const byLoc = (a: { product: { location: string; name: string } }, b: { product: { location: string; name: string } }) => a.product.location.localeCompare(b.product.location, 'nl', { numeric: true }) || a.product.name.localeCompare(b.product.name, 'nl')
  const out = orders.map(o => ({
    id: o.id, number: o.number, customer: o.customer?.name ?? 'Onbekende klant', city: o.customer?.city ?? '', note: o.note, status: o.status, pallets: o.pallets,
    lines: [...o.lines].sort(byLoc).map(l => ({ id: l.id, qty: l.qty, picked: l.picked, state: l.state, product: { name: l.product.name, unit: l.product.unit, location: l.product.location, origin: l.product.origin, country: l.product.country, sku: l.product.sku || l.product.barcode } }))
  }))
  const t = new Map<string, { name: string; unit: string; origin: string; country: string; location: string; qty: number }>()
  for (const o of out) for (const l of o.lines) { const x = t.get(l.product.name) ?? { name: l.product.name, unit: l.product.unit, origin: l.product.origin, country: l.product.country, location: l.product.location, qty: 0 }; x.qty += l.qty; t.set(l.product.name, x) }
  const totals = [...t.values()].sort((a, b) => a.location.localeCompare(b.location, 'nl', { numeric: true }) || a.name.localeCompare(b.name, 'nl'))
  return { dag, orders: out, totals, lineCount: out.reduce((s, o) => s + o.lines.length, 0) }
}
