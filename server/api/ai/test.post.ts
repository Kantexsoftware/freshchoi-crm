export default defineEventHandler(async () => {
  const t0 = Date.now()
  try { const out = await aiComplete('Antwoord alleen met JSON {"ok":true}', 'ping'); return { ok: /true/.test(out), ms: Date.now() - t0 } } catch (e: any) { return { ok: false, ms: Date.now() - t0, error: e.statusMessage } }
})
