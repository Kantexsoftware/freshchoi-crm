export default defineEventHandler(async (e) => {
  const { what } = await readBody(e); let n = 0, upd = 0
  if (what === 'debtors') {
    const r = await wf('debtor', 'list', { limit: 500 })
    for (const d of r.debtors || []) { const ex = await prisma.customer.findFirst({ where: { OR: [{ debtorCode: d.DebtorCode }, { name: d.CompanyName || d.SurName }] } }); const data = { name: d.CompanyName || d.SurName, contact: d.SurName || '', email: d.EmailAddress || '', phone: d.PhoneNumber || '', city: d.City || '', debtorCode: d.DebtorCode }
      if (ex) { await prisma.customer.update({ where: { id: ex.id }, data }); upd++ } else { await prisma.customer.create({ data }); n++ } }
  } else if (what === 'products') {
    const r = await wf('product', 'list', { limit: 500 })
    for (const p of r.products || []) { const name = p.ProductName || p.ProductCode; const ex = await prisma.product.findFirst({ where: { OR: [{ wefactCode: p.ProductCode }, { name }] } }); const price = +p.PriceExcl || 0
      if (ex) { await prisma.product.update({ where: { id: ex.id }, data: { price, wefactCode: p.ProductCode } }); upd++ } else { const c = await prisma.product.create({ data: { name, price, wefactCode: p.ProductCode, barcode: `WF-${p.ProductCode}`, sku: '' } }); await prisma.product.update({ where: { id: c.id }, data: { sku: `FC-${String(c.id).padStart(4, '0')}` } }); n++ } }
  } else throw createError({ statusCode: 400, statusMessage: 'Kies debiteuren of producten' })
  return { ok: true, created: n, updated: upd }
})
