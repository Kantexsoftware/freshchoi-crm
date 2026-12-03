// Push-notificatie van microsoft; verificatie via geheim token. Start direct een sync (debounced) voor de gekoppelde gebruiker(s).
export default defineEventHandler(async (e) => {
  const q = getQuery(e); if (q.validationToken) { setHeader(e, 'content-type', 'text/plain'); return String(q.validationToken) }
  const body: any = await readBody(e).catch(() => ({})), ok = (body?.value || []).every((v: any) => v.clientState === hookSecret()) && (body?.value || []).length > 0
  if (!ok) throw createError({ statusCode: 401, statusMessage: 'Ongeldig token' })
  const chan = body.value?.[0]?.subscriptionId
  const l = chan ? await prisma.calLink.findFirst({ where: { channelId: String(chan), provider: 'microsoft' } }) : null; if (l) syncLink(l.id).catch(() => {})
  setResponseStatus(e, 202); return ''
})
