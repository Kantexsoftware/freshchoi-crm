import ExcelJS from 'exceljs'
export default defineEventHandler(async (e) => {
  const q = getQuery(e)
  const dag = String(q.dag || todayStr())
  const fmt = q.format === 'csv' ? 'csv' : 'xlsx'
  const orders = await prisma.order.findMany({ where: { deliveryDate: dag }, include: orderInclude, orderBy: { number: 'asc' } })
  const rows: (string | number)[][] = [['Leverdag', 'Order', 'Klant', 'Product', 'Herkomst', 'Eenheid', 'Besteld', 'Gepickt', 'Status']]
  for (const o of orders) for (const l of o.lines) rows.push([dag, `VO-${o.number}`, o.customer?.name ?? '', l.product.name, originLabel(l.product.origin, l.product.country), l.product.unit, l.qty, l.picked, STATUS_LABEL[o.status]])
  setHeader(e, 'Content-Disposition', `attachment; filename="freshchoi-leverdag-${dag}.${fmt}"`)
  if (fmt === 'csv') {
    setHeader(e, 'Content-Type', 'text/csv; charset=utf-8')
    return '\ufeff' + rows.map(r => r.map(c => `"${String(c).replace(/"/g, '""')}"`).join(';')).join('\r\n')
  }
  const wb = new ExcelJS.Workbook(); const ws = wb.addWorksheet(`Leverdag ${dag}`)
  rows.forEach(r => ws.addRow(r)); ws.getRow(1).font = { bold: true }; ws.columns.forEach(c => { c.width = 18 })
  setHeader(e, 'Content-Type', 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet')
  return Buffer.from(await wb.xlsx.writeBuffer())
})
