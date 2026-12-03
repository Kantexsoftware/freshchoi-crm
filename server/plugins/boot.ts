import { bootstrapPins, ensureUsers } from '../utils/auth'
export default defineNitroPlugin(async () => {
  try { await ensureUsers(); const bp = await bootstrapPins(); if (bp) console.log(`[boot] ${bp} PIN(s) via bootstrap gezet`); await backfillSkus(); console.log('[boot] gebruikers gecontroleerd') } catch (e: any) { console.error('[boot] ensureUsers mislukt:', e?.message) }
  // fallback-polling agenda-sync elke 5 min (naast push-notificaties)
  setInterval(() => { syncAll().catch(() => {}) }, 5 * 60 * 1000).unref()
})
