export default defineEventHandler(async (e) => {
  const c = await evoCfg(); const got = getRequestHeader(e, 'x-webhook-secret') || getRequestHeader(e, 'apikey') || ''
  const stable = stableWebhookSecret()
  if (!c.secret && !c.key && !stable) throw createError({ statusCode: 503, statusMessage: 'Webhook niet geconfigureerd' })
  if (!safeEq(got, stable) && !(c.secret && safeEq(got, c.secret)) && !(c.key && safeEq(got, c.key))) throw createError({ statusCode: 401, statusMessage: 'Ongeldige webhook-sleutel' })
  const b = await readBody(e); const ev = String(b?.event || '').toUpperCase().replace('.', '_')
  if (ev === 'MESSAGES_UPDATE') { await setSetting('wa.lastWebhook', new Date().toISOString()); return { ok: true, updated: await processWaStatus(Array.isArray(b.data) ? b.data : [b.data]) } }
  if (ev !== 'MESSAGES_UPSERT') return { ok: true, ignored: true }
  await setSetting('wa.lastWebhook', new Date().toISOString())
  const r = await processWaMessages(Array.isArray(b.data) ? b.data : [b.data])
  return { ok: true, ingested: r.ingested, ignored: r.ignored }
})
