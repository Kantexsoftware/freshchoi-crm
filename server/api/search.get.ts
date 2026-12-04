export default defineEventHandler(async (e) => {
  const q = String(getQuery(e).q || '').trim(); if (q.length < 2) return { customers: [], products: [], orders: [], messages: [] }
  const num = +q.replace(/^vo-?/i, '') || -1
  const [customers, products, orders, messages] = await Promise.all([
    prisma.customer.findMany({ where: { archived: false, OR: [{ name: { contains: q } }, { city: { contains: q } }, { phone: { contains: q } }, { email: { contains: q } }] }, take: 5 }),
    prisma.product.findMany({ where: { archived: false, OR: [{ name: { contains: q } }, { synonyms: { contains: q } }, { sku: { contains: q } }, { barcode: { contains: q } }] }, take: 5 }),
    prisma.order.findMany({ where: { OR: [{ number: num }, { customer: { name: { contains: q } } }] }, include: { customer: true }, orderBy: { number: 'desc' }, take: 6 }),
    prisma.message.findMany({ where: { body: { contains: q } }, include: { customer: true }, orderBy: { receivedAt: 'desc' }, take: 4 })])
  return { customers: customers.map(c => ({ id: c.id, name: c.name, sub: c.city })), products: products.map(p => ({ id: p.id, name: p.name, sub: `${p.sku} · ${p.location}` })), orders: orders.map(o => ({ id: o.id, name: `VO-${o.number}`, sub: `${o.customer?.name ?? ''} · ${o.deliveryDate}` })), messages: messages.map(m => ({ id: m.id, customerId: m.customerId, name: m.customer?.name ?? m.fromName, sub: m.body.slice(0, 60) })) }
})
