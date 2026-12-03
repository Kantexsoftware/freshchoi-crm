import PDFDocument from 'pdfkit'
import { prisma } from './db'
import { getSettings } from './settings'
import { buildPicklist } from './picklist'

type Doc = InstanceType<typeof PDFDocument>
const G = '#386B3A', O = '#F57B20', INK = '#1F2A1F', MUTE = '#596070', LINE = '#E3E8E0'
const eur = (n: number) => '€ ' + n.toFixed(2).replace('.', ',')
const originTxt = (o: string, c: string) => (o === 'EIGEN' ? 'Eigen productie' : `Import · ${c}`)

function newDoc(title: string) {
  const doc = new PDFDocument({ size: 'A4', margin: 40, bufferPages: true, info: { Title: title, Author: 'Freshchoi OS' } })
  const chunks: Buffer[] = []; doc.on('data', c => chunks.push(c))
  const done = new Promise<Buffer>(r => doc.on('end', () => r(Buffer.concat(chunks))))
  return { doc, done }
}
function header(doc: Doc, title: string, sub = '') {
  doc.save().rect(0, 0, doc.page.width, 64).fill(G)
  doc.font('Helvetica-Bold').fontSize(24).fillColor('#fff').text('fresh', 40, 18, { continued: true }).fillColor(O).text('choi')
  doc.font('Helvetica-Bold').fontSize(13).fillColor('#fff').text(title, 200, 16, { width: doc.page.width - 240, align: 'right' })
  if (sub) doc.font('Helvetica').fontSize(9).fillColor('#E8F0E6').text(sub, 200, 36, { width: doc.page.width - 240, align: 'right' })
  doc.restore(); doc.fillColor(INK); doc.y = 84; doc.x = 40
}
function footer(doc: Doc, left: string) {
  const r = doc.bufferedPageRange()
  for (let i = r.start; i < r.start + r.count; i++) {
    doc.switchToPage(i); doc.page.margins.bottom = 0
    doc.font('Helvetica').fontSize(8).fillColor(MUTE).text(`${left} · Demo – fictieve data`, 40, doc.page.height - 28, { width: 400, lineBreak: false })
    doc.text(`Pagina ${i + 1} van ${r.count}`, doc.page.width - 140, doc.page.height - 28, { width: 100, align: 'right', lineBreak: false })
  }
}
const need = (doc: Doc, h: number) => { if (doc.y + h > doc.page.height - 50) { doc.addPage(); doc.y = 50 } }
function tableRow(doc: Doc, cols: { t: string; w: number; a?: 'left' | 'right' | 'center'; b?: boolean; c?: string }[], opt: { head?: boolean; h?: number } = {}) {
  const h = opt.h ?? 20; need(doc, h); const y = doc.y; let x = 40
  if (opt.head) doc.save().rect(40, y, doc.page.width - 80, h).fill('#EEF3EC').restore()
  for (const c of cols) { doc.font(opt.head || c.b ? 'Helvetica-Bold' : 'Helvetica').fontSize(opt.head ? 9 : 10).fillColor(c.c ?? INK).text(c.t, x + 4, y + 5, { width: c.w - 8, align: c.a ?? 'left', lineBreak: false, ellipsis: true }); x += c.w }
  doc.moveTo(40, y + h).lineTo(doc.page.width - 40, y + h).lineWidth(0.5).strokeColor(LINE).stroke(); doc.y = y + h
}
const box = (doc: Doc, x: number, y: number) => doc.save().lineWidth(1.2).strokeColor(INK).rect(x, y, 12, 12).stroke().restore()
function sign(doc: Doc) {
  need(doc, 50); const y = doc.y + 14; doc.font('Helvetica').fontSize(9).fillColor(MUTE)
  doc.text('Gecontroleerd door:', 40, y, { lineBreak: false }); doc.moveTo(140, y + 10).lineTo(290, y + 10).strokeColor(INK).lineWidth(.5).stroke()
  doc.text('Paraaf:', 310, y, { lineBreak: false }); doc.moveTo(350, y + 10).lineTo(430, y + 10).stroke()
  doc.text('Datum:', 450, y, { lineBreak: false }); doc.moveTo(485, y + 10).lineTo(doc.page.width - 40, y + 10).stroke(); doc.y = y + 28; doc.fillColor(INK)
}
const COLS_PICK = [{ w: 22 }, { w: 54 }, { w: 255 }, { w: 90 }, { w: 94 }]
function pickOrderSection(doc: Doc, o: Awaited<ReturnType<typeof buildPicklist>>['orders'][number]) {
  need(doc, 80)
  doc.font('Helvetica-Bold').fontSize(12).fillColor(G).text(`VO-${o.number} · ${o.customer}${o.city ? ' (' + o.city + ')' : ''}`, 40, doc.y + 6); doc.moveDown(.3)
  if (o.note) doc.font('Helvetica-Oblique').fontSize(9).fillColor(MUTE).text('Opmerking: ' + o.note)
  tableRow(doc, [{ t: '☐'.replace('☐', ''), w: 22 }, { t: 'Loc.', w: 54 }, { t: 'Product · herkomst', w: 255 }, { t: 'Eenheid', w: 90 }, { t: 'Aantal', w: 94, a: 'right' }], { head: true })
  for (const l of o.lines) {
    need(doc, 28); const y = doc.y; box(doc, 46, y + 7)
    tableRow(doc, [{ t: '', w: 22 }, { t: l.product.location, w: 54, b: true }, { t: `${l.product.name}  –  ${originTxt(l.product.origin, l.product.country)}`, w: 255, c: l.product.origin === 'IMPORT' ? '#B8500C' : '#2F5B31' }, { t: l.product.unit, w: 90 }, { t: String(l.qty), w: 94, a: 'right', b: true }], { h: 26 })
  }
  sign(doc)
}
function totalsSection(doc: Doc, p: Awaited<ReturnType<typeof buildPicklist>>) {
  doc.font('Helvetica-Bold').fontSize(13).fillColor(G).text('Totaal per product', 40, doc.y); doc.moveDown(.3)
  tableRow(doc, [{ t: 'Loc.', w: 54 }, { t: 'Product · herkomst', w: 277 }, { t: 'Eenheid', w: 90 }, { t: 'Totaal', w: 94, a: 'right' }], { head: true })
  for (const t of p.totals) tableRow(doc, [{ t: t.location, w: 54, b: true }, { t: `${t.name}  –  ${originTxt(t.origin, t.country)}`, w: 277 }, { t: t.unit, w: 90 }, { t: String(t.qty), w: 94, a: 'right', b: true }], { h: 22 })
}

export async function pdfPicklist(dag: string) {
  const p = await buildPicklist(dag); const { doc, done } = newDoc(`Picklijst ${dag}`)
  header(doc, `Picklijst ${dagLang(dag)}`, `${p.orders.length} orders · ${p.lineCount} regels · gesorteerd op locatie`)
  totalsSection(doc, p)
  for (const o of p.orders) { doc.addPage(); header(doc, `Picklijst ${dagLang(dag)}`, `VO-${o.number}`); pickOrderSection(doc, o) }
  footer(doc, `Picklijst ${dagLang(dag)}`); doc.end(); return done
}
async function loadOrder(id: number) {
  const o = await prisma.order.findUnique({ where: { id }, include: { customer: true, invoice: true, lines: { include: { product: true } } } })
  if (!o) throw createError({ statusCode: 404, statusMessage: 'Order niet gevonden' })
  const pm = await priceMap(o.customerId); return { o, pm }
}
function party(doc: Doc, s: Record<string, string>, o: any) {
  const y = doc.y
  doc.font('Helvetica-Bold').fontSize(10).fillColor(INK).text(s['company.name'], 40, y).font('Helvetica').fillColor(MUTE).fontSize(9).text(s['company.address']).text(`KvK ${s['company.kvk']} · BTW ${s['company.btw']}`)
  doc.font('Helvetica-Bold').fontSize(10).fillColor(INK).text(o.customer?.name ?? 'Onbekende klant', 330, y).font('Helvetica').fillColor(MUTE).fontSize(9).text(o.customer?.contact || '', 330).text(o.customer?.city || '', 330)
  doc.y = y + 62; doc.x = 40; doc.fillColor(INK)
}
export async function pdfPakbon(id: number) {
  const { o } = await loadOrder(id); const s = await getSettings(); const { doc, done } = newDoc(`Pakbon VO-${o.number}`)
  header(doc, `Pakbon VO-${o.number}`, `Leverdag ${dagLang(o.deliveryDate)}`); party(doc, s, o)
  tableRow(doc, [{ t: 'Product · herkomst', w: 285 }, { t: 'Eenheid', w: 90 }, { t: 'Besteld', w: 70, a: 'right' }, { t: 'Geleverd', w: 70, a: 'right' }], { head: true })
  for (const l of [...o.lines].sort((a, b) => a.product.location.localeCompare(b.product.location, 'nl', { numeric: true }))) {
    const del = ['GECONTROLEERD', 'BON_AANGEMAAKT'].includes(o.status) ? l.picked : l.qty
    tableRow(doc, [{ t: `${l.product.name}  –  ${originTxt(l.product.origin, l.product.country)}`, w: 285 }, { t: l.product.unit, w: 90 }, { t: String(l.qty), w: 70, a: 'right' }, { t: String(del), w: 70, a: 'right', b: true, c: del < l.qty ? '#DC2626' : INK }], { h: 22 })
  }
  doc.moveDown(1); doc.font('Helvetica').fontSize(9).fillColor(MUTE).text(`Aantal pallets: ${o.pallets}   ·   Afgeleverd: ${o.deliveryStatus === 'AFGELEVERD' ? 'ja' : 'nee'}`)
  if (o.note) doc.text('Opmerking: ' + o.note); doc.moveDown(2)
  const y = doc.y; doc.text('Ontvangen door (naam + handtekening):', 40, y); doc.moveTo(250, y + 10).lineTo(doc.page.width - 40, y + 10).strokeColor(INK).lineWidth(.5).stroke()
  footer(doc, `Pakbon VO-${o.number}`); doc.end(); return done
}
export async function pdfBevestiging(id: number) {
  const { o, pm } = await loadOrder(id); const s = await getSettings(); const { doc, done } = newDoc(`Orderbevestiging VO-${o.number}`)
  header(doc, `Orderbevestiging VO-${o.number}`, `Leverdag ${dagLang(o.deliveryDate)}`); party(doc, s, o)
  doc.font('Helvetica').fontSize(10).fillColor(INK).text(`Beste ${o.customer?.contact || o.customer?.name || 'klant'}, bedankt voor je bestelling. Hieronder de bevestiging voor ${dagLang(o.deliveryDate)}.`, 40, doc.y, { width: 515 }); doc.moveDown()
  tableRow(doc, [{ t: 'Product · herkomst', w: 235 }, { t: 'Eenheid', w: 85 }, { t: 'Aantal', w: 50, a: 'right' }, { t: 'Prijs', w: 65, a: 'right' }, { t: 'Totaal', w: 80, a: 'right' }], { head: true })
  let sub = 0
  for (const l of o.lines) { const pr = linePrice(l, pm); sub += pr * l.qty; tableRow(doc, [{ t: `${l.product.name}  –  ${originTxt(l.product.origin, l.product.country)}`, w: 235 }, { t: l.product.unit, w: 85 }, { t: String(l.qty), w: 50, a: 'right' }, { t: eur(pr), w: 65, a: 'right' }, { t: eur(pr * l.qty), w: 80, a: 'right' }], { h: 22 }) }
  totalsBlock(doc, sub, +s['vat.default'] || 9); doc.moveDown().font('Helvetica').fontSize(9).fillColor(MUTE).text('Definitieve bedragen volgen op de bon, op basis van gepickte aantallen.')
  footer(doc, `Orderbevestiging VO-${o.number}`); doc.end(); return done
}
function totalsBlock(doc: Doc, sub: number, vat: number) {
  need(doc, 70); const x = 360; let y = doc.y + 8
  for (const [l, v, b] of [['Subtotaal excl. btw', eur(sub), false], [`Btw ${vat}%`, eur(sub * vat / 100), false], ['Totaal incl. btw', eur(sub * (1 + vat / 100)), true]] as const) {
    doc.font(b ? 'Helvetica-Bold' : 'Helvetica').fontSize(b ? 11 : 10).fillColor(INK).text(l, x, y, { width: 110, lineBreak: false }).text(v, x + 110, y, { width: 85, align: 'right', lineBreak: false }); y += 17
  }
  doc.y = y
}
export async function pdfBon(id: number) {
  const { o, pm } = await loadOrder(id); const s = await getSettings()
  const inv = o.invoice; if (!inv) throw createError({ statusCode: 404, statusMessage: 'Voor deze order is nog geen bon' })
  const { doc, done } = newDoc(`Bon ${inv.number}`); const vat = +s['vat.default'] || 9
  header(doc, `Bon ${inv.number}`, `VO-${o.number} · leverdag ${dagLang(o.deliveryDate)}`); party(doc, s, o)
  tableRow(doc, [{ t: 'Product (gepickt)', w: 235 }, { t: 'Besteld', w: 50, a: 'right' }, { t: 'Gepickt', w: 55, a: 'right' }, { t: 'Prijs', w: 65, a: 'right' }, { t: 'Totaal', w: 110, a: 'right' }], { head: true })
  let sub = 0
  for (const l of o.lines) { const pr = linePrice(l, pm); sub += pr * l.picked; tableRow(doc, [{ t: l.product.name, w: 235 }, { t: String(l.qty), w: 50, a: 'right' }, { t: String(l.picked), w: 55, a: 'right', b: true, c: l.picked < l.qty ? '#DC2626' : INK }, { t: eur(pr), w: 65, a: 'right' }, { t: eur(pr * l.picked), w: 110, a: 'right' }], { h: 22 }) }
  totalsBlock(doc, sub, vat)
  if (inv.creditAmount > 0) { doc.moveDown().font('Helvetica-Bold').fontSize(10).fillColor('#DC2626').text(`Creditnota ${inv.creditNumber}: − ${eur(inv.creditAmount)} excl. btw ${inv.creditNote ? '(' + inv.creditNote + ')' : ''}`, 40) }
  doc.moveDown().font('Helvetica').fontSize(9).fillColor(MUTE).text(`WeFact-id ${inv.wefactId} (${inv.syncStatus}) · status ${inv.status}`)
  footer(doc, `Bon ${inv.number}`); doc.end(); return done
}
export async function pdfUitdraai(dag: string) {
  const p = await buildPicklist(dag); const s = await getSettings(); const { doc, done } = newDoc(`Volledige uitdraai ${dag}`)
  header(doc, `Volledige uitdraai ${dagLang(dag)}`, `${p.orders.length} orders · ${p.lineCount} regels`)
  doc.font('Helvetica-Bold').fontSize(16).fillColor(G).text(`Leverdag ${dagLang(dag)}`, 40, 110); doc.font('Helvetica').fontSize(10).fillColor(MUTE).text(`${s['company.name']} · ${p.orders.length} orders`); doc.moveDown()
  tableRow(doc, [{ t: 'Order', w: 70 }, { t: 'Klant', w: 285 }, { t: 'Regels', w: 70, a: 'right' }, { t: 'Status', w: 90 }], { head: true })
  for (const o of p.orders) tableRow(doc, [{ t: `VO-${o.number}`, w: 70, b: true }, { t: o.customer, w: 285 }, { t: String(o.lines.length), w: 70, a: 'right' }, { t: STATUS_LABEL[o.status] ?? o.status, w: 90 }], { h: 20 })
  doc.addPage(); header(doc, `Totaal per product`, dagLang(dag)); totalsSection(doc, p)
  for (const o of p.orders) { doc.addPage(); header(doc, `Picklijst VO-${o.number}`, dagLang(dag)); pickOrderSection(doc, o) }
  const ids = p.orders.map(o => o.id)
  for (const id of ids) {
    const { o } = await loadOrder(id); doc.addPage(); header(doc, `Pakbon VO-${o.number}`, `Leverdag ${dagLang(o.deliveryDate)}`); party(doc, s, o)
    tableRow(doc, [{ t: 'Product · herkomst', w: 285 }, { t: 'Eenheid', w: 90 }, { t: 'Besteld', w: 70, a: 'right' }, { t: 'Geleverd', w: 70, a: 'right' }], { head: true })
    for (const l of [...o.lines].sort((a, b) => a.product.location.localeCompare(b.product.location, 'nl', { numeric: true }))) tableRow(doc, [{ t: `${l.product.name}  –  ${originTxt(l.product.origin, l.product.country)}`, w: 285 }, { t: l.product.unit, w: 90 }, { t: String(l.qty), w: 70, a: 'right' }, { t: '', w: 70 }], { h: 22 })
    doc.moveDown().font('Helvetica').fontSize(9).fillColor(MUTE).text('Ontvangen door:  ____________________   Handtekening: ____________________', 40)
  }
  footer(doc, `Uitdraai ${dagLang(dag)}`); doc.end(); return done
}
