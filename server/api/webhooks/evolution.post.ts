import { writeFile } from 'node:fs/promises'
import { join } from 'node:path'
import { randomBytes } from 'node:crypto'
export default defineEventHandler(async (e) => {
  const c = await evoCfg(); const got = getRequestHeader(e, 'x-webhook-secret') || getRequestHeader(e, 'apikey') || ''
  if (!c.secret && !c.key) throw createError({ statusCode: 503, statusMessage: 'Webhook niet geconfigureerd' })
  if (!(c.secret && safeEq(got, c.secret)) && !(c.key && safeEq(got, c.key))) throw createError({ statusCode: 401, statusMessage: 'Ongeldige webhook-sleutel' })
  const b = await readBody(e); const ev = String(b?.event || '').toUpperCase().replace('.', '_')
  if (ev !== 'MESSAGES_UPSERT') return { ok: true, ignored: true }
  const list = Array.isArray(b.data) ? b.data : [b.data]; let n = 0
  for (const m of list) {
    if (!m?.key || m.key.fromMe) continue
    const jid = String(m.key.remoteJid || ''); if (!jid.endsWith('@s.whatsapp.net') && !jid.endsWith('@lid')) continue
    const phone = '+' + jid.split('@')[0]; const msg = m.message || {}
    const text = msg.conversation || msg.extendedTextMessage?.text || msg.imageMessage?.caption || msg.documentMessage?.caption || ''
    let attachment = ''
    const b64 = msg.base64 || m.base64
    if (msg.imageMessage && b64) { attachment = `${Date.now()}-${randomBytes(4).toString('hex')}.jpg`; await writeFile(join(uploadDir(), attachment), Buffer.from(String(b64).replace(/^data:[^,]+,/, ''), 'base64')) }
    if (!text && !attachment) continue
    const cust = await prisma.customer.findFirst({ where: { phone, archived: false } })
    const r = await ingestMessage({ channel: 'WHATSAPP', text: text || '(afbeelding)', fromName: cust?.name || m.pushName || phone, fromAddr: phone, ai: false })
    if (attachment) await prisma.message.update({ where: { id: r.message.id }, data: { attachment } })
    n++; aiRefineOrder(r.order.id, text || '').catch(() => {})
  }
  return { ok: true, ingested: n }
})
