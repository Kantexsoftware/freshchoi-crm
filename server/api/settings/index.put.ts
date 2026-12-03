const ALLOWED = ['ai.autoReply', 'ai.maxPerHour', 'ai.hours', 'ai.orderHours', 'portal.editMinutes', 'portal.autoConfirm', 'wa.mode', 'wa.allowlist', 'msg.moment', 'msg.onderweg', 'msg.bijna', 'msg.afgeleverd', 'company.name', 'company.address', 'company.kvk', 'company.btw', 'company.email', 'company.phone', 'delivery.days', 'delivery.cutoff', 'vat.rates', 'vat.default', 'numbering.order', 'numbering.invoice', 'mail.from', 'wefact.url', 'wefact.apiKey', 'evolution.baseUrl', 'evolution.instance', 'evolution.apiKey', 'evolution.webhookSecret', 'ai.baseUrl', 'ai.model', 'ai.apiKey', 'ai.intake', 'ai.product', 'ai.reply', 'ai.summary']
export default defineEventHandler(async (e) => {
  const b = await readBody(e); let n = 0
  for (const [k, v] of Object.entries(b || {})) {
    if (!ALLOWED.includes(k) || typeof v !== 'string') continue
    if (SECRET_KEYS.includes(k) && (v === '' || v.startsWith('••'))) continue // leeg/masker = ongewijzigd
    await setSetting(k, v.trim()); n++
  }
  return { ok: true, saved: n }
})
