export default defineEventHandler(async (e) => {
  const u = await requireUser(e), s = await getSettings(), latest = await latestInId()
  // eerste keer voor deze gebruiker: alleen berichten vanaf nu melden (geen stortvloed van oude berichten)
  if (s[seenKey(u.id)] === undefined || s[seenKey(u.id)] === '') { await setSetting(seenKey(u.id), String(latest)); return { seen: latest, items: [], latest } }
  const since = +s[seenKey(u.id)]!
  return { seen: since, items: await newItems(since), latest }
})
