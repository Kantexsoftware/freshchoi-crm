import { writeFile } from 'node:fs/promises'
import { join } from 'node:path'
import { randomBytes } from 'node:crypto'
export default defineEventHandler(async (e) => {
  const c = await evoCfg(); const got = getRequestHeader(e, 'x-webhook-secret') || getRequestHeader(e, 'apikey') || ''
  if (!c.secret && !c.key) throw createError({ statusCode: 503, statusMessage: 'Webhook niet geconfigureerd' })
  if (!(c.secret && safeEq(got, c.secret)) && !(c.key && safeEq(got, c.key))) throw createError({ statusCode: 401, statusMessage: 'Ongeldige webhook-sleutel' })
  const b = await readBody(e); const ev = String(b?.event || '').toUpperCase().replace('.', '_')
  if (ev !== 'MESSAGES_UPSERT') return { ok: true, ignored: true }
  const st = await getSettings(); await setSetting('wa.lastWebhook', new Date().toISOString())
  const list = Array.isArray(b.data) ? b.data : [b.data]; let n = 0, ign = 0
  const customerPhones = (await prisma.customer.findMany({ where: { archived: false, phone: { not: '' } }, select: { phone: true } })).map(c => c.phone)
  for (const m of list) {
    if (!m?.key) continue
    const why = ignoreReason(m, { mode: st['wa.mode'] === 'ALLES' ? 'ALLES' : 'KLANTEN', allow: parseAllow(st['wa.allowlist'] || ''), customerPhones })
    if (why) { ign++; continue }
    const extId = String(m.key.id || ''); if (extId && await prisma.message.findFirst({ where: { extId } })) continue
    const phone = senderPhone(m) || '+' + String(m.key.remoteJid).split('@')[0]; const msg = m.message || {}
    const text = msg.conversation || msg.extendedTextMessage?.text || msg.imageMessage?.caption || msg.documentMessage?.caption || ''
    let attachment = ''
    const b64 = msg.base64 || m.base64
    if (msg.imageMessage && b64) { attachment = `${Date.now()}-${randomBytes(4).toString('hex')}.jpg`; await writeFile(join(uploadDir(), attachment), Buffer.from(String(b64).replace(/^data:[^,]+,/, ''), 'base64')) }
    if (!text && !attachment) continue
    const cust = (await prisma.customer.findMany({ where: { archived: false, phone: { not: '' } } })).find(c => samePhone(c.phone, phone))
    const r = await ingestMessage({ channel: 'WHATSAPP', text: text || '(afbeelding)', fromName: cust?.name || m.pushName || phone, fromAddr: cust?.phone || phone, ai: false })
    await prisma.message.update({ where: { id: r.message.id }, data: { extId, ...(attachment ? { attachment } : {}) } })
    n++; aiRefineOrder(r.order.id, text || '').catch(() => {})
  }
  if (ign) await setSetting('wa.ignored', String((+(st['wa.ignored'] || 0)) + ign))
  return { ok: true, ingested: n, ignored: ign }
})
