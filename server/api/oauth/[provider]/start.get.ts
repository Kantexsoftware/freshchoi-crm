export default defineEventHandler(async (e) => {
  const me = requireUser(e), p = getRouterParam(e, 'provider') as 'google' | 'microsoft'
  if (!['google', 'microsoft'].includes(p)) throw createError({ statusCode: 404, statusMessage: 'Onbekende provider' })
  if (!cfgFor(p).ok) throw createError({ statusCode: 400, statusMessage: 'nog niet geconfigureerd' })
  return sendRedirect(e, startUrl(p, me.id), 302)
})
