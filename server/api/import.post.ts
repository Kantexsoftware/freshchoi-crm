import ExcelJS from 'exceljs'
function csvRows(text: string) {
  const first = text.split(/\r?\n/)[0] || ''
  const sep = first.includes(';') ? ';' : ','
  return text.replace(/^\ufeff/, '').split(/\r?\n/).filter(l => l.trim()).map(l => { const out: string[] = []; let cur = '', q = false
    for (const ch of l) { if (ch === '"') q = !q; else if (ch === sep && !q) { out.push(cur); cur = '' } else cur += ch }
    out.push(cur); return out.map(s => s.trim()) })
}
export default defineEventHandler(async (e) => {
  const parts = await readMultipartFormData(e)
  const file = parts?.find(p => p.name === 'file' && p.data?.length)
  const dag = parts?.find(p => p.name === 'dag')?.data.toString() || todayStr()
  if (!file) throw createError({ statusCode: 400, statusMessage: 'Kies een Excel- of CSV-bestand (kolommen: Klant, Product, Aantal)' })
  let rows: string[][]
  if ((file.filename || '').toLowerCase().endsWith('.csv')) rows = csvRows(file.data.toString('utf8'))
  else { const wb = new ExcelJS.Workbook(); await wb.xlsx.load(file.data as any); rows = []; wb.worksheets[0].eachRow(r => rows.push((r.values as any[]).slice(1).map(v => String(v?.text ?? v ?? '').trim()))) }
  const head = rows.shift()!.map(h => h.toLowerCase())
  const ci = head.findIndex(h => h.startsWith('klant')), pi = head.findIndex(h => h.startsWith('product')), qi = head.findIndex(h => h.startsWith('aantal') || h.startsWith('besteld')), di = head.findIndex(h => h.startsWith('leverdag'))
  if (ci < 0 || pi < 0 || qi < 0) throw createError({ statusCode: 400, statusMessage: 'Kolommen niet gevonden. Verwacht: Klant, Product, Aantal (optioneel Leverdag)' })
  const customers = await prisma.customer.findMany(), products = await prisma.product.findMany()
  const fold = (s: string) => s.toLowerCase().normalize('NFD').replace(/[^a-z0-9]/g, '')
  const groups = new Map<string, { cid: number; day: string; lines: Map<number, number> }>()
  const skipped: string[] = []
  for (const r of rows) {
    const c = customers.find(x => fold(x.name) === fold(r[ci] || ''))
    const p = products.find(x => fold(x.name) === fold(r[pi] || '') || x.synonyms.split(',').some(s => fold(s) === fold(r[pi] || '')))
    const qty = Math.round(Number(String(r[qi]).replace(',', '.')))
    if (!c || !p || !(qty > 0)) { skipped.push(`${r[ci]} / ${r[pi]} / ${r[qi]}`); continue }
    const day = (di >= 0 && /^\d{4}-\d{2}-\d{2}$/.test(r[di] || '')) ? r[di] : dag
    const g = groups.get(`${c.id}|${day}`) ?? { cid: c.id, day, lines: new Map() }
    g.lines.set(p.id, (g.lines.get(p.id) || 0) + qty); groups.set(`${c.id}|${day}`, g)
  }
  let created = 0
  for (const g of groups.values()) {
    const o = await prisma.order.create({ data: { number: await nextNumber(), customerId: g.cid, deliveryDate: g.day, channel: 'IMPORT', status: 'BEVESTIGD', lines: { create: [...g.lines].map(([productId, qty]) => ({ productId, qty })) } } })
    await logEvent(o.id, 'Order geïmporteerd uit Excel/CSV'); created++
  }
  return { created, skipped }
})
