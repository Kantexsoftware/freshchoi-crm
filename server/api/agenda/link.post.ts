export default defineEventHandler(async (e) => {
  const me = requireUser(e), b = await readBody(e).catch(() => ({})); const token = await tokenFor(me.id, !!b?.regenerate)
  const site = String(useRuntimeConfig().public.siteUrl || getRequestURL(e).origin).replace(/\/+$/, '')
  return { token, url: `${site}/api/calendar/${token}.ics`, webcal: `${site.replace(/^https?:/, 'webcal:')}/api/calendar/${token}.ics` }
})
