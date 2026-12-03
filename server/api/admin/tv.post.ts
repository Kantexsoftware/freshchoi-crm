// BEHEER (via /api/admin-regel): token genereren (vervangt het oude) of intrekken
export default defineEventHandler(async (e) => {
  const b = await readBody(e)
  if (b?.action === 'revoke') { await tvRevoke(); return { ok: true, active: false } }
  const token = await tvCreate(); const base = String(useRuntimeConfig().public?.siteUrl || '').replace(/\/$/, '') || getRequestURL(e).origin
  return { ok: true, active: true, token, url: `${base}/tv?token=${token}` }
})
