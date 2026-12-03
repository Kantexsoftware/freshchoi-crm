// Zet de plaatsnaam van een klant om naar (indicatieve) coördinaten via Nominatim/OSM; resultaat wordt opgeslagen. Handmatig door kantoor/beheer.
export default defineEventHandler(async (e) => {
  const id = +getRouterParam(e, 'id')!, c = await prisma.customer.findUnique({ where: { id } })
  if (!c) throw createError({ statusCode: 404, statusMessage: 'Klant niet gevonden' })
  const base = String(useRuntimeConfig().geocodeUrl || '').replace(/\/+$/, ''); if (!base) throw createError({ statusCode: 400, statusMessage: 'Geocoding is niet ingesteld' })
  if (!c.city.trim()) throw createError({ statusCode: 400, statusMessage: 'Klant heeft geen plaats' })
  let r: any[] = []
  try { r = await $fetch<any[]>(`${base}/search`, { query: { q: `${c.city}, Nederland`, format: 'json', limit: 1, countrycodes: 'nl' }, headers: { 'user-agent': 'freshchoi-os/1.0 (demo)' }, timeout: 5000 }) } catch { throw createError({ statusCode: 502, statusMessage: 'Geocoding niet bereikbaar' }) }
  const g = r?.[0]; if (!g) throw createError({ statusCode: 404, statusMessage: `Plaats "${c.city}" niet gevonden` })
  const lat = +g.lat, lng = +g.lon; if (!Number.isFinite(lat) || !Number.isFinite(lng)) throw createError({ statusCode: 502, statusMessage: 'Ongeldig antwoord' })
  await prisma.customer.update({ where: { id }, data: { lat, lng } }); return { ok: true, lat, lng, precisie: 'plaatsniveau (indicatief)' }
})
