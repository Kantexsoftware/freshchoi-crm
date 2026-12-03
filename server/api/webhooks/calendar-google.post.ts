// Push-notificatie van google; verificatie via geheim token. Start direct een sync (debounced) voor de gekoppelde gebruiker(s).
export default defineEventHandler(async (e) => {
  const q = getQuery(e); if (q.validationToken) { setHeader(e, 'content-type', 'text/plain'); return String(q.validationToken) }
  const ok = getRequestHeader(e, 'x-goog-channel-token') === hookSecret()
  if (!ok) throw createError({ statusCode: 401, statusMessage: 'Ongeldig token' })
  const chan = getRequestHeader(e, 'x-goog-channel-id')
  const l = chan ? await prisma.calLink.findFirst({ where: { channelId: String(chan), provider: 'google' } }) : null; if (l) syncLink(l.id).catch(() => {})
  setResponseStatus(e, 202); return ''
})
