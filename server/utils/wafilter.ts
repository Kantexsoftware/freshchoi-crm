// Privacyfilter voor inkomende WhatsApp-berichten (pure functies, unit-testbaar)
export const digits = (s: string) => String(s || '').replace(/\D/g, '')
/** Normaliseer naar internationale cijfers (NL: 06… → 316…) */
export function normPhone(s: string) { let d = digits(s); if (d.startsWith('00')) d = d.slice(2); if (d.startsWith('0')) d = '31' + d.slice(1); return d }
export const samePhone = (a: string, b: string) => { const x = normPhone(a), y = normPhone(b); return x.length >= 8 && y.length >= 8 && x.slice(-9) === y.slice(-9) }
export const parseAllow = (s: string) => String(s || '').split(/[,;\n]/).map(x => x.trim()).filter(x => digits(x).length >= 8)
/** Bepaal afzendernummer: bij @lid het echte nummer uit remoteJidAlt/senderPn */
export function senderPhone(m: any): string {
  const k = m?.key || {}, cands = [k.remoteJidAlt, k.senderPn, m?.senderPn, k.remoteJid]
  for (const j of cands) { const s = String(j || ''); if (s.endsWith('@s.whatsapp.net')) return '+' + s.split('@')[0]!.split(':')[0] }
  return ''
}
export type Skip = 'GROEP' | 'STATUS' | 'EIGEN' | 'SYSTEEM' | 'ONBEKEND_NUMMER' | 'GEEN_NUMMER'
/** null = verwerken; anders reden om te negeren */
export function ignoreReason(m: any, o: { mode: string; allow: string[]; customerPhones: string[] }): Skip | null {
  const k = m?.key || {}, jid = String(k.remoteJid || '')
  if (k.fromMe) return 'EIGEN'
  if (jid.endsWith('@g.us') || String(k.participant || '').length && jid.endsWith('@g.us')) return 'GROEP'
  if (jid === 'status@broadcast' || jid.endsWith('@broadcast') || jid.endsWith('@newsletter')) return 'STATUS'
  const msg = m?.message || {}
  if (m?.messageStubType || msg.protocolMessage || msg.reactionMessage || msg.senderKeyDistributionMessage && !msg.conversation && !msg.extendedTextMessage || m?.messageType === 'protocolMessage') return 'SYSTEEM'
  if (!(msg.conversation || msg.extendedTextMessage?.text || msg.imageMessage || msg.documentMessage)) return 'SYSTEEM'
  const ph = senderPhone(m); if (!ph) return o.mode === 'ALLES' && (jid.endsWith('@lid')) ? null : 'GEEN_NUMMER'
  if (o.mode === 'ALLES') return null
  return [...o.allow, ...o.customerPhones].some(p => samePhone(p, ph)) ? null : 'ONBEKEND_NUMMER'
}
