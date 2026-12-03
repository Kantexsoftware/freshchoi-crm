import { getSettings } from './settings'
export async function evoCfg() {
  const c = useRuntimeConfig(), s = await getSettings()
  return { url: String(s['evolution.baseUrl'] || c.evolutionUrl || '').replace(/\/+$/, ''), key: s['evolution.apiKey'] || c.evolutionApiKey || '', instance: s['evolution.instance'] || c.evolutionInstance || 'freshchoi', secret: s['evolution.webhookSecret'] || '' }
}
export async function evo<T = any>(path: string, method = 'GET', body?: any): Promise<T> {
  const c = await evoCfg(); if (!c.url || !c.key) throw createError({ statusCode: 400, statusMessage: 'Evolution API is niet geconfigureerd' })
  try { return await $fetch<T>(`${c.url}${path}`, { method: method as any, headers: { apikey: c.key }, body, timeout: 15000 }) }
  catch (e: any) { throw createError({ statusCode: 502, statusMessage: `Evolution API: ${e?.data?.response?.message?.[0] || e?.data?.message || e?.statusMessage || e?.message || 'fout'}` }) }
}
export const waNumber = (phone: string) => phone.replace(/[^\d]/g, '')
export async function waConnected(): Promise<boolean> {
  const c = await evoCfg(); if (!c.url || !c.key || !c.instance) return false
  try { const r: any = await evo(`/instance/connectionState/${encodeURIComponent(c.instance)}`); return (r?.instance?.state ?? r?.state) === 'open' } catch { return false }
}
/** Stuurt tekst via WhatsApp (Evolution sendText) als de instance gekoppeld is. */
export async function sendWhatsAppDetailed(phone: string, text: string): Promise<{ ok: boolean; reason: string; id?: string }> {
  const c = await evoCfg(); const n = waNumber(phone || '')
  if (process.env.NUXT_ALLOW_DEMO_SEND !== '1' && (await prisma.customer.findMany({ where: { isDemo: true }, select: { phone: true } })).some(d => waNumber(d.phone) === n)) return { ok: false, reason: 'demo-klant: niet verzonden' }
  if (!c.url || !c.key || !c.instance) return { ok: false, reason: 'WhatsApp niet gekoppeld' }
  if (n.length < 8 || (phone || '').includes('*')) return { ok: false, reason: 'geen geldig telefoonnummer' }
  if (!(await waConnected())) return { ok: false, reason: 'WhatsApp niet gekoppeld' }
  try { const r: any = await evo(`/message/sendText/${encodeURIComponent(c.instance)}`, 'POST', { number: n, text }); return { ok: true, reason: '', id: String(r?.key?.id || '') } } catch (e: any) { console.error('[evolution] sendText mislukt:', e.statusMessage); return { ok: false, reason: 'WhatsApp-verzending mislukt' } }
}
export const sendWhatsApp = async (phone: string, text: string) => (await sendWhatsAppDetailed(phone, text)).ok
