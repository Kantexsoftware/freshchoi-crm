export default defineEventHandler(async () => {
  const c = await wefactCfg()
  if (!c.key) return { ok: false, simulated: true, message: 'Geen API-key ingesteld – bonnen blijven gesimuleerd.' }
  try { const r = await (await wefactClient()).test(); return { ok: true, simulated: false, message: `Verbonden met WeFact (${r.debtors} debiteuren)` } }
  catch (e: any) { return { ok: false, simulated: false, message: e?.message || 'Verbinding mislukt' } }
})
