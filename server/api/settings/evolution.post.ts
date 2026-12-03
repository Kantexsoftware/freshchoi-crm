import { randomBytes } from 'node:crypto'
// acties: status | create | qr | webhook | test | logout
export default defineEventHandler(async (e) => {
  const { action, number } = await readBody(e); const c = await evoCfg(); const siteUrl = String(useRuntimeConfig().public.siteUrl || '').replace(/\/+$/, '')
  if (!c.url || !c.key) return { configured: false }
  const inst = encodeURIComponent(c.instance)
  const list = async () => { const r: any = await evo('/instance/fetchInstances'); return (Array.isArray(r) ? r : []).map((x: any) => x.instance ?? x) }
  const find = async () => (await list()).find((x: any) => (x.name ?? x.instanceName) === c.instance)
  if (action === 'status') {
    if (!c.instance) return { configured: true, instance: '', exists: false }
    const f = await find(); let state = ''; if (f) { try { state = (await evo<any>(`/instance/connectionState/${inst}`))?.instance?.state ?? '' } catch {} }
    let hook: any = null; if (f) { try { hook = await evo(`/webhook/find/${inst}`) } catch {} }
    return { configured: true, instance: c.instance, exists: !!f, state: state || f?.connectionStatus || '', webhook: hook ? { url: hook.url, enabled: hook.enabled, events: hook.events } : null, webhookUrl: `${siteUrl}/api/webhooks/evolution` }
  }
  if (!c.instance) throw createError({ statusCode: 400, statusMessage: 'Vul eerst een instance-naam in en sla op' })
  if (action === 'create') {
    if (await find()) return { ok: true, existed: true }
    await evo('/instance/create', 'POST', { instanceName: c.instance, integration: 'WHATSAPP-BAILEYS', qrcode: true })
    return { ok: true, created: true }
  }
  if (action === 'qr') { const r: any = await evo(`/instance/connect/${inst}`); return { ok: true, base64: r.base64 || null, code: r.code || null, pairingCode: r.pairingCode || null, count: r.count } }
  if (action === 'webhook') {
    let secret = c.secret; if (!secret) { secret = randomBytes(24).toString('hex'); await setSetting('evolution.webhookSecret', secret) }
    const url = `${siteUrl}/api/webhooks/evolution`
    const body = { webhook: { enabled: true, url, byEvents: false, base64: true, headers: { 'x-webhook-secret': secret }, events: ['MESSAGES_UPSERT'] } }
    try { await evo(`/webhook/set/${inst}`, 'POST', body) } catch { await evo(`/webhook/set/${inst}`, 'POST', { enabled: true, url, webhookByEvents: false, webhookBase64: true, headers: { 'x-webhook-secret': secret }, events: ['MESSAGES_UPSERT'] }) }
    return { ok: true, url }
  }
  if (action === 'test') {
    const n = waNumber(String(number || '')); if (n.length < 8) throw createError({ statusCode: 400, statusMessage: 'Vul een geldig telefoonnummer in (met landcode)' })
    await evo(`/message/sendText/${inst}`, 'POST', { number: n, text: 'Testbericht van Freshchoi OS ✅' }); return { ok: true }
  }
  if (action === 'logout') { await evo(`/instance/logout/${inst}`, 'DELETE'); return { ok: true } }
  throw createError({ statusCode: 400, statusMessage: 'Onbekende actie' })
})
