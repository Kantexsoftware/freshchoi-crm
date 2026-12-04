import { demoPurged } from '../../utils/demoPurge'
// Demo terugzetten wist ALLES. Alleen toegestaan als NUXT_ALLOW_DEMO_RESET=1 en de demo nog niet is opgeruimd (live data).
export default defineEventHandler(async () => {
  if (process.env.NUXT_ALLOW_DEMO_RESET !== '1' || await demoPurged()) throw createError({ statusCode: 403, statusMessage: 'Demo terugzetten is uitgeschakeld: dit systeem draait op live data.' })
  await resetDemo(); return { ok: true }
})
