import { createCipheriv, createDecipheriv, createHash, randomBytes } from 'node:crypto'
import { prisma } from './db'
const key = () => createHash('sha256').update(String(useRuntimeConfig().secretKey || 'dev-only-insecure-key')).digest()
export function encrypt(s: string) { const iv = randomBytes(12), c = createCipheriv('aes-256-gcm', key(), iv); const enc = Buffer.concat([c.update(s, 'utf8'), c.final()]); return `enc:${iv.toString('hex')}:${c.getAuthTag().toString('hex')}:${enc.toString('hex')}` }
export function decrypt(s: string) { if (!s.startsWith('enc:')) return s; const [, iv, tag, d] = s.split(':'); const x = createDecipheriv('aes-256-gcm', key(), Buffer.from(iv, 'hex')); x.setAuthTag(Buffer.from(tag, 'hex')); return Buffer.concat([x.update(Buffer.from(d, 'hex')), x.final()]).toString('utf8') }

export const SECRET_KEYS = ['wefact.apiKey', 'evolution.apiKey', 'evolution.webhookSecret', 'ai.apiKey', 'push.vapidPriv']
export const DEFAULTS: Record<string, string> = {
  'company.name': 'Freshchoi B.V.', 'company.address': 'Voorbeeldstraat 1, 3000 AA Rotterdam', 'company.kvk': '00000000', 'company.btw': 'NL000000000B01', 'company.email': 'info@freshchoi.example', 'company.phone': '', 'company.logo': '',
  'delivery.days': 'ma,di,wo,do,vr,za', 'delivery.cutoff': '16:00', 'vat.rates': '9,21', 'vat.default': '9',
  'numbering.order': 'VO-', 'numbering.invoice': 'BON-', 'mail.from': 'noreply@kantex.nl',
  'wefact.url': 'https://api.mijnwefact.nl/v2/', 'evolution.baseUrl': '', 'evolution.instance': '',
  'msg.moment': 'Hallo {klant}, uw bestelling {order} wordt {dag} bezorgd tussen {van} en {tot}. Volg uw levering: {link}',
  'msg.onderweg': 'Hallo {klant}, uw bestelling {order} is onderweg. Verwachte aankomst {van}–{tot}. Volg: {link}',
  'msg.bijna': 'Hallo {klant}, onze chauffeur is bijna bij u met bestelling {order}. Volg: {link}',
  'msg.afgeleverd': 'Hallo {klant}, uw bestelling {order} is afgeleverd. Pakbon: {pakbon}. Bedankt!',
  'ai.autoReply': 'CONCEPT', 'ai.maxPerHour': '6', 'ai.hours': '07:00-20:00', 'ai.orderHours': 'Bestellen kan t/m 16:00 voor levering de volgende dag.',
  'portal.editMinutes': '60', 'portal.autoConfirm': '0',
  'wa.mode': 'KLANTEN',
  'wa.allowlist': '+31103220410, +31629142001',
  'wa.ignored': '0',
  'wa.lastWebhook': '',
  'ai.intake': '0', 'ai.product': '0', 'ai.reply': '0', 'ai.summary': '0'
}
export async function getSettings(): Promise<Record<string, string>> {
  const rows = await prisma.setting.findMany(); const o = { ...DEFAULTS }
  for (const r of rows) { try { o[r.key] = r.secret ? decrypt(r.value) : r.value } catch { o[r.key] = '' } }
  return o
}
export async function setSetting(k: string, v: string) {
  const secret = SECRET_KEYS.includes(k)
  await prisma.setting.upsert({ where: { key: k }, update: { value: secret && v ? encrypt(v) : v, secret }, create: { key: k, value: secret && v ? encrypt(v) : v, secret } })
}
export const mask = (v: string) => (v ? '••••••••' + v.slice(-3) : '')
