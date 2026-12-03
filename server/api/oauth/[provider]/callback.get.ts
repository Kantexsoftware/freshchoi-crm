export default defineEventHandler(async (e) => {
  const me = requireUser(e), p = getRouterParam(e, 'provider') as 'google' | 'microsoft', q = getQuery(e)
  if (!['google', 'microsoft'].includes(p) || !cfgFor(p).ok) throw createError({ statusCode: 400, statusMessage: 'nog niet geconfigureerd' })
  if (q.error || !q.code || !checkState(String(q.state || ''), me.id)) return sendRedirect(e, '/agenda?koppeling=mislukt', 302)
  try { const t = await client(p).exchange(String(q.code)); let mail = ''; try { mail = await client(p).whoami(t.access) } catch {}
    const l = await saveTokens(me.id, p, t, { accountEmail: mail }); syncLink(l.id).catch(() => {}) } catch { return sendRedirect(e, '/agenda?koppeling=mislukt', 302) }
  return sendRedirect(e, '/agenda?koppeling=ok', 302)
})
