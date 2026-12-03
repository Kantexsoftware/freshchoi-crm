export default defineEventHandler(async () => {
  const s = await getSettings(); const c = useRuntimeConfig(); const ai = await aiStatus(); const out: Record<string, any> = {}
  for (const [k, v] of Object.entries(s)) out[k] = SECRET_KEYS.includes(k) ? { set: !!v, masked: mask(v) } : v
  for (const k of SECRET_KEYS) if (!(k in out)) out[k] = { set: false, masked: '' }
  const ev = await evoCfg()
  out['evolution.baseUrl'] = ev.url; out['evolution.instance'] = ev.instance
  out['evolution.apiKey'] = { set: !!ev.key, masked: mask(ev.key) }
  out['ai.apiKey'] = { set: !!ai.key, masked: mask(ai.key), fromEnv: !!c.aiApiKey }
  out['ai.baseUrl'] = ai.base; out['ai.model'] = ai.model; out['ai.configured'] = ai.configured
  out['smtp'] = { configured: !!c.smtpHost, host: c.smtpHost, from: c.smtpFrom }
  out['siteUrl'] = c.public.siteUrl
  return out
})
