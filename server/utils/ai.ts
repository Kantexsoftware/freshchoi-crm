import { getSettings } from './settings'
// Eén OpenAI-compatibele provider (Hermes). Env: NUXT_AI_BASE_URL, NUXT_AI_API_KEY, NUXT_AI_MODEL. Key blijft server-side.
export async function aiStatus() {
  const c = useRuntimeConfig(), s = await getSettings()
  const key = c.aiApiKey || s['ai.apiKey'], base = String(c.aiBaseUrl || s['ai.baseUrl'] || '').replace(/\/+$/, ''), model = c.aiModel || s['ai.model'] || 'freshchoi-ai'
  const configured = !!(key && base), t = (k: string) => s[k] === '1'
  return { configured, base, model, intake: configured && t('ai.intake'), product: configured && t('ai.product'), reply: configured && t('ai.reply'), summary: configured && t('ai.summary'), toggles: { intake: t('ai.intake'), product: t('ai.product'), reply: t('ai.reply'), summary: t('ai.summary') }, key }
}
export async function aiComplete(system: string, user: string, img?: { mime: string; b64: string }): Promise<string> {
  const st = await aiStatus(); if (!st.configured) throw createError({ statusCode: 400, statusMessage: 'AI niet geconfigureerd' })
  const content: any[] = [{ type: 'text', text: user }]; if (img) content.push({ type: 'image_url', image_url: { url: `data:${img.mime};base64,${img.b64}` } })
  try {
    const r: any = await $fetch(`${st.base}/chat/completions`, { method: 'POST', headers: { authorization: `Bearer ${st.key}` }, body: { model: st.model, messages: [{ role: 'system', content: system }, { role: 'user', content: img ? content : user }], temperature: 0.2 }, timeout: 45000 })
    return r.choices?.[0]?.message?.content ?? ''
  } catch (e: any) { throw createError({ statusCode: 502, statusMessage: `AI niet bereikbaar: ${e?.statusMessage || e?.message || 'fout'}` }) }
}
export const parseJson = (t: string) => { const m = t.match(/\{[\s\S]*\}/); if (!m) throw new Error('Geen JSON'); return JSON.parse(m[0]) }
