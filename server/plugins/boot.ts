import { bootstrapPins, ensureUsers } from '../utils/auth'
export default defineNitroPlugin(async () => {
  try { await ensureUsers(); const bp = await bootstrapPins(); if (bp) console.log(`[boot] ${bp} PIN(s) via bootstrap gezet`); await backfillSkus(); console.log('[boot] gebruikers gecontroleerd') } catch (e: any) { console.error('[boot] ensureUsers mislukt:', e?.message) }
  await prisma.customer.updateMany({ where: { email: { endsWith: '.example' }, isDemo: false }, data: { isDemo: true } }).catch(() => {})
  const cu = () => waCatchUp().then(r => r.ingested && console.log(`[wa] catch-up: ${r.ingested} bericht(en) opgehaald`)).catch(() => {})
  setTimeout(cu, 20000).unref(); setInterval(cu, 2 * 60 * 1000).unref()
  // fallback-polling agenda-sync elke 5 min (naast push-notificaties)
  setInterval(() => { syncAll().catch(() => {}) }, 5 * 60 * 1000).unref()
})
