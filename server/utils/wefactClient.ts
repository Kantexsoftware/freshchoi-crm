// WeFact API v2 client (https://api.mijnwefact.nl/v2/) — puur, zonder Nuxt/Nitro-afhankelijkheden zodat het met een gemockte fetch te testen is.
export type FetchLike = (url: string, init: { method: string; headers: Record<string, string>; body: string }) => Promise<{ ok: boolean; status: number; json: () => Promise<any> }>
export class WefactError extends Error { constructor(msg: string, public status = 502) { super(msg) } }

export function flatten(o: any, pre = '', out: Record<string, string> = {}) {
  for (const [k, v] of Object.entries(o ?? {})) { const key = pre ? `${pre}[${k}]` : k; if (v && typeof v === 'object') flatten(v, key, out); else if (v !== undefined && v !== null) out[key] = String(v) }
  return out
}

export function createWefactClient(cfg: { url?: string; key: string; fetch?: FetchLike }) {
  const url = cfg.url || 'https://api.mijnwefact.nl/v2/'
  const f: FetchLike = cfg.fetch ?? ((u, i) => fetch(u, { ...i, signal: AbortSignal.timeout(20000) }) as any)
  async function call<T = any>(controller: string, action: string, params: Record<string, any> = {}): Promise<T> {
    if (!cfg.key) throw new WefactError('WeFact API-key niet ingesteld', 400)
    const body = new URLSearchParams({ api_key: cfg.key, controller, action, ...flatten(params) }).toString()
    let r; try { r = await f(url, { method: 'POST', headers: { 'content-type': 'application/x-www-form-urlencoded' }, body }) } catch (e: any) { throw new WefactError(`WeFact niet bereikbaar: ${e?.message || e}`) }
    let j: any; try { j = await r.json() } catch { throw new WefactError(`WeFact gaf geen geldig antwoord (HTTP ${r.status})`) }
    if (j?.status !== 'success') throw new WefactError(`WeFact: ${(j?.errors || [j?.error || 'onbekende fout']).join('; ')}`)
    return j as T
  }
  return {
    call,
    /** Verbindingstest: haalt 1 debiteur op. */
    async test() { const r = await call('debtor', 'list', { limit: 1 }); return { ok: true, debtors: Number(r.totalresults ?? (r.debtors || []).length) } },
    async debtorAdd(c: { name: string; contact?: string; email?: string; phone?: string; city?: string }) {
      const r = await call('debtor', 'add', { CompanyName: c.name, SurName: c.contact || c.name, EmailAddress: c.email || '', PhoneNumber: c.phone || '', City: c.city || '', Country: 'NL' })
      return String(r.debtor?.DebtorCode ?? '')
    },
    async debtorShow(code: string) { const r = await call('debtor', 'show', { DebtorCode: code }); return r.debtor as Record<string, any> },
    /** Maakt een CONCEPT-factuur (Status 0): kantoor controleert en verzendt zelf in WeFact. */
    async invoiceAddConcept(i: { debtorCode: string; description: string; lines: { qty: number; code: string; description: string; price: number; vat: number }[] }) {
      const r = await call('invoice', 'add', { DebtorCode: i.debtorCode, Status: 0, Description: i.description, InvoiceLines: i.lines.map(l => ({ Number: l.qty, ProductCode: l.code, Description: l.description, PriceExcl: l.price, TaxPercentage: l.vat })) })
      return { id: String(r.invoice?.Identifier ?? r.invoice?.InvoiceCode ?? ''), code: String(r.invoice?.InvoiceCode ?? '') }
    },
    async productList(limit = 500) { const r = await call('product', 'list', { limit }); return (r.products || []) as Record<string, any>[] }
  }
}
