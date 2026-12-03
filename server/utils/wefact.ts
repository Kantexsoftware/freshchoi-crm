import { getSettings } from './settings'
/** WeFact API v2 (form-encoded POST). Zonder API-key: gesimuleerd. */
export async function wefactCfg() { const s = await getSettings(); return { url: s['wefact.url'] || 'https://api.mijnwefact.nl/v2/', key: s['wefact.apiKey'] || '' } }
function flat(o: any, pre = '', out: Record<string, string> = {}) { for (const [k, v] of Object.entries(o)) { const key = pre ? `${pre}[${k}]` : k; if (v && typeof v === 'object') flat(v, key, out); else out[key] = String(v ?? '') } return out }
export async function wf<T = any>(controller: string, action: string, params: Record<string, any> = {}): Promise<T> {
  const c = await wefactCfg(); if (!c.key) throw createError({ statusCode: 400, statusMessage: 'WeFact API-key niet ingesteld' })
  const body = new URLSearchParams({ api_key: c.key, controller, action, ...flat(params) })
  const r: any = await $fetch(c.url, { method: 'POST', body, headers: { 'content-type': 'application/x-www-form-urlencoded' }, timeout: 20000, parseResponse: JSON.parse })
  if (r.status !== 'success') throw createError({ statusCode: 502, statusMessage: `WeFact: ${(r.errors || [r.error || 'onbekende fout']).join('; ')}` })
  return r
}
export async function ensureDebtor(c: { id: number; name: string; contact: string; email: string; phone: string; city: string; debtorCode: string }) {
  if (c.debtorCode) return c.debtorCode
  const r = await wf('debtor', 'add', { CompanyName: c.name, Initials: '', SurName: c.contact || c.name, EmailAddress: c.email, PhoneNumber: c.phone, City: c.city, Country: 'NL' })
  const code = r.debtor?.DebtorCode; await prisma.customer.update({ where: { id: c.id }, data: { debtorCode: code } }); return code as string
}
export async function createWefactInvoice(o: any, pm: Map<number, number>, vat: number) {
  const code = await ensureDebtor(o.customer)
  const r = await wf('invoice', 'add', { DebtorCode: code, InvoiceLines: o.lines.filter((l: any) => l.picked > 0).map((l: any) => ({ Number: l.picked, ProductCode: l.product.wefactCode || l.product.sku, Description: `${l.product.name} (${l.product.unit})`, PriceExcl: linePrice(l, pm), TaxPercentage: vat })), Description: `Bon VO-${o.number} leverdag ${o.deliveryDate}` })
  return { id: String(r.invoice?.InvoiceCode ?? r.invoice?.Identifier ?? ''), number: String(r.invoice?.InvoiceCode ?? '') }
}
