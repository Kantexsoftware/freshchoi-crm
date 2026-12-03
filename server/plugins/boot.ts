import { ensureUsers } from '../utils/auth'
export default defineNitroPlugin(async () => {
  try { await ensureUsers(); console.log('[boot] gebruikers gecontroleerd') } catch (e: any) { console.error('[boot] ensureUsers mislukt:', e?.message) }
})
