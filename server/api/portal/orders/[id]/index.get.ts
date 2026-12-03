export default defineEventHandler(async (e) => {
  const { customerId } = await portalCtx(e), o = await ownOrder(customerId, +getRouterParam(e, 'id')!), pm = await priceMap(customerId)
  const usePicked = ['GECONTROLEERD', 'BON_AANGEMAAKT'].includes(o.status), tot = orderTotals(o.lines as any, usePicked, pm)
  return { id: o.id, number: o.number, deliveryDate: o.deliveryDate, status: o.status, note: o.note, steps: timeline(o), edit: await editState(o), source: o.source,
    track: o.stop && o.stop.status !== 'PROBLEEM' ? `/t/${o.stop.token}` : '', pakbon: o.status === 'GECONTROLEERD' || o.status === 'BON_AANGEMAAKT' || o.deliveryStatus === 'AFGELEVERD', totals: tot,
    history: o.events.filter(x => /portaal|klant|geannuleerd|gewijzigd/i.test(x.text)).map(x => ({ at: x.at, text: x.text })),
    lines: o.lines.map(l => ({ id: l.id, productId: l.productId, name: l.product.name, unit: l.product.unit, qty: l.qty, picked: usePicked ? l.picked : null, price: linePrice(l as any, pm) })) }
})
