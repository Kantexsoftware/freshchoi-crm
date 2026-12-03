import { writeFile } from 'node:fs/promises'
import { join } from 'node:path'
import { randomBytes, createHmac } from 'node:crypto'
export const stableWebhookSecret = () => createHmac('sha256', String(useRuntimeConfig().secretKey || 'dev-only-insecure-key')).update('evolution-webhook').digest('hex').slice(0, 48)
/** Verwerkt Evolution-berichten (webhook én catch-up): filters, dedupe, intake */
export async function processWaMessages(list: any[]) {
  const st = await getSettings(); let n = 0, ign = 0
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
    n++; const mid = r.message.id, cid = r.message.customerId; aiRefineOrder(r.order.id, text || '').catch(() => {}).then(() => handleIncoming(cid, mid)).catch(e => console.error('[chat-ai]', e?.message))
  }
  if (ign) await setSetting('wa.ignored', String((+(st['wa.ignored'] || 0)) + ign))
  return { ingested: n, ignored: ign }
}
/** Haal berichten van de laatste 24u op bij Evolution en verwerk wat nog niet bekend is */
export async function waCatchUp() {
  const c = await evoCfg(); if (!c.url || !c.key || !c.instance || !(await waConnected())) return { ok: false, ingested: 0 }
  const since = Math.floor(Date.now() / 1000) - 86400
  const r: any = await evo(`/chat/findMessages/${encodeURIComponent(c.instance)}`, 'POST', { where: { key: { fromMe: false }, messageTimestamp: { gte: since } }, limit: 200 })
  const recs = Array.isArray(r) ? r : (r?.messages?.records || r?.records || [])
  const res = await processWaMessages(recs.filter((m: any) => (m?.messageTimestamp || since) >= since)); return { ok: true, ...res }
}

/** MESSAGES_UPDATE: vinkjes (✓ verzonden, ✓✓ afgeleverd, blauw gelezen) */
export async function processWaStatus(list: any[]) {
  const rank: Record<string, number> = { SERVER_ACK: 1, DELIVERY_ACK: 2, READ: 3, PLAYED: 3 }, name = ['', 'SENT', 'DELIVERED', 'READ']; let n = 0
  for (const u of list) {
    const id = String(u?.keyId || u?.key?.id || u?.messageId || ''), r = rank[String(u?.status || '').toUpperCase()] || 0; if (!id || !r) continue
    const m = await prisma.message.findFirst({ where: { waId: id, direction: 'OUT' } }); if (!m || rankState(m.deliveryState) >= r) continue
    await prisma.message.update({ where: { id: m.id }, data: { deliveryState: name[r] } }); n++
  }
  return n
}
