export default defineEventHandler(async (e) => {
  const u = await requireUser(e), b = await readBody(e), id = Math.floor(Number(b?.id)); if (!Number.isFinite(id) || id < 0) throw createError({ statusCode: 400, statusMessage: 'Ongeldig id' })
  if (id > await seenId(u.id)) await setSetting(seenKey(u.id), String(id)); return { ok: true }
})
