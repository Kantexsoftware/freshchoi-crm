export default defineEventHandler(async (e) => {
  const me = requireUser(e)
  const out: any[] = []
  for (const p of ['google', 'microsoft'] as const) {
    const l = await prisma.calLink.findUnique({ where: { userId_provider: { userId: me.id, provider: p } } })
    out.push({ provider: p, configured: cfgFor(p).ok, connected: !!l, account: l?.accountEmail ?? '', importCalendarId: l?.importCalendarId ?? '', lastSync: l?.lastSync ?? null, lastError: l?.lastError ?? '', push: !!l?.channelId })
  }
  return { providers: out }
})
