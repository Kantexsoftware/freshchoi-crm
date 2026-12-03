// Unit-test WeFact-client met gemockte HTTP. Uitvoeren: npx tsx --test tests/unit/wefact.test.mjs
import test from 'node:test'
import assert from 'node:assert/strict'
import { createWefactClient, WefactError } from '../../server/utils/wefactClient.ts'

function mock(responses) {
  const calls = []
  const fetch = async (url, init) => { const p = Object.fromEntries(new URLSearchParams(init.body)); calls.push({ url, init, p }); const r = responses.shift(); return { ok: true, status: 200, json: async () => r } }
  return { fetch, calls }
}
test('zonder key: 400 en geen HTTP-call', async () => {
  const m = mock([]); const c = createWefactClient({ key: '', fetch: m.fetch })
  await assert.rejects(() => c.test(), (e) => e instanceof WefactError && e.status === 400); assert.equal(m.calls.length, 0)
})
test('test verbinding: POST controller/action + api_key naar v2-URL', async () => {
  const m = mock([{ status: 'success', totalresults: 12, debtors: [] }]); const c = createWefactClient({ key: 'K123', fetch: m.fetch })
  assert.deepEqual(await c.test(), { ok: true, debtors: 12 })
  assert.equal(m.calls[0].url, 'https://api.mijnwefact.nl/v2/'); assert.equal(m.calls[0].init.method, 'POST')
  assert.equal(m.calls[0].p.api_key, 'K123'); assert.equal(m.calls[0].p.controller, 'debtor'); assert.equal(m.calls[0].p.action, 'list')
})
test('debtor add + show', async () => {
  const m = mock([{ status: 'success', debtor: { DebtorCode: 'DB10005' } }, { status: 'success', debtor: { DebtorCode: 'DB10005', CompanyName: 'Toko Blaak' } }]); const c = createWefactClient({ key: 'k', fetch: m.fetch })
  assert.equal(await c.debtorAdd({ name: 'Toko Blaak', email: 'a@b.nl', phone: '+31611111111', city: 'Rotterdam' }), 'DB10005')
  assert.equal(m.calls[0].p.controller, 'debtor'); assert.equal(m.calls[0].p.action, 'add'); assert.equal(m.calls[0].p.CompanyName, 'Toko Blaak'); assert.equal(m.calls[0].p.EmailAddress, 'a@b.nl')
  assert.equal((await c.debtorShow('DB10005')).CompanyName, 'Toko Blaak'); assert.equal(m.calls[1].p.DebtorCode, 'DB10005')
})
test('invoice add als concept (Status 0) met genummerde regels', async () => {
  const m = mock([{ status: 'success', invoice: { Identifier: '77', InvoiceCode: 'CONCEPT0001' } }]); const c = createWefactClient({ key: 'k', fetch: m.fetch })
  const r = await c.invoiceAddConcept({ debtorCode: 'DB1', description: 'Bon VO-1064', lines: [{ qty: 10, code: 'FC-0001', description: 'Choi sum', price: 12.5, vat: 9 }, { qty: 4, code: 'FC-0002', description: 'Kai lan', price: 11, vat: 9 }] })
  assert.deepEqual(r, { id: '77', code: 'CONCEPT0001' }); const p = m.calls[0].p
  assert.equal(p.controller, 'invoice'); assert.equal(p.action, 'add'); assert.equal(p.Status, '0'); assert.equal(p.DebtorCode, 'DB1')
  assert.equal(p['InvoiceLines[0][Number]'], '10'); assert.equal(p['InvoiceLines[0][PriceExcl]'], '12.5'); assert.equal(p['InvoiceLines[1][ProductCode]'], 'FC-0002'); assert.equal(p['InvoiceLines[1][TaxPercentage]'], '9')
})
test('product list import', async () => {
  const m = mock([{ status: 'success', products: [{ ProductCode: 'P1', ProductName: 'Choi sum', PriceExcl: '12.50' }] }]); const c = createWefactClient({ key: 'k', fetch: m.fetch })
  const l = await c.productList(); assert.equal(l.length, 1); assert.equal(m.calls[0].p.controller, 'product'); assert.equal(m.calls[0].p.action, 'list')
})
test('API-fout en netwerkfout worden nette WefactError', async () => {
  let c = createWefactClient({ key: 'k', fetch: mock([{ status: 'error', errors: ['Invalid API key'] }]).fetch })
  await assert.rejects(() => c.test(), /WeFact: Invalid API key/)
  c = createWefactClient({ key: 'k', fetch: async () => { throw new Error('ECONNREFUSED') } })
  await assert.rejects(() => c.test(), /niet bereikbaar/)
})
