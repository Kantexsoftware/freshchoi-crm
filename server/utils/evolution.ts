import { getSettings } from './settings'
export async function evoCfg() {
  const c = useRuntimeConfig(), s = await getSettings()
  return { url: String(s['evolution.baseUrl'] || c.evolutionUrl || '').replace(/\/+$/, ''), key: s['evolution.apiKey'] || c.evolutionApiKey || '', instance: s['evolution.instance'] || c.evolutionInstance || '', secret: s['evolution.webhookSecret'] || '' }
}
export async function evo<T = any>(path: string, method = 'GET', body?: any): Promise<T> {
  const c = await evoCfg(); if (!c.url || !c.key) throw createError({ statusCode: 400, statusMessage: 'Evolution API is niet geconfigureerd' })
  try { return await $fetch<T>(`${c.url}${path}`, { method: method as any, headers: { apikey: c.key }, body, timeout: 15000 }) }
  catch (e: any) { throw createError({ statusCode: 502, statusMessage: `Evolution API: ${e?.data?.response?.message?.[0] || e?.data?.message || e?.statusMessage || e?.message || 'fout'}` }) }
}
export const waNumber = (phone: string) => phone.replace(/[^\d]/g, '')
/** Stuurt tekst via WhatsApp; false als niet geconfigureerd (dan blijft het bericht alleen in de thread). */
export async function sendWhatsApp(phone: string, text: string): Promise<boolean> {
  const c = await evoCfg(); const n = waNumber(phone || '')
  if (!c.url || !c.key || !c.instance || n.length < 8 || phone.includes('*')) return false
  try { await evo(`/message/sendText/${encodeURIComponent(c.instance)}`, 'POST', { number: n, text }); return true } catch (e: any) { console.error('[evolution] sendText mislukt:', e.statusMessage); return false }
}
