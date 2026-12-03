import { getSettings } from './settings'
import { createWefactClient } from './wefactClient'
/** WeFact API v2. Zonder API-key (instellingen) blijft alles gesimuleerd. */
export async function wefactCfg() { const s = await getSettings(); return { url: s['wefact.url'] || 'https://api.mijnwefact.nl/v2/', key: s['wefact.apiKey'] || '' } }
export async function wefactClient() { const c = await wefactCfg(); return createWefactClient({ url: c.url, key: c.key }) }
const wrap = async <T>(fn: () => Promise<T>) => { try { return await fn() } catch (e: any) { throw createError({ statusCode: e?.status || 502, statusMessage: e?.message || 'WeFact-fout' }) } }
export const wf = async (controller: string, action: string, params: Record<string, any> = {}) => wrap(async () => (await wefactClient()).call(controller, action, params))
export async function ensureDebtor(c: { id: number; name: string; contact: string; email: string; phone: string; city: string; debtorCode: string }) {
  if (c.debtorCode) return c.debtorCode
  const code = await wrap(async () => (await wefactClient()).debtorAdd(c))
  await prisma.customer.update({ where: { id: c.id }, data: { debtorCode: code } }); return code
}
export async function createWefactInvoice(o: any, pm: Map<number, number>, vat: number) {
  const code = await ensureDebtor(o.customer)
  return wrap(async () => (await wefactClient()).invoiceAddConcept({ debtorCode: code, description: `Bon VO-${o.number} leverdag ${o.deliveryDate}`, lines: o.lines.filter((l: any) => l.picked > 0).map((l: any) => ({ qty: l.picked, code: l.product.wefactCode || l.product.sku, description: `${l.product.name} (${l.product.unit})`, price: linePrice(l, pm), vat })) }))
}
