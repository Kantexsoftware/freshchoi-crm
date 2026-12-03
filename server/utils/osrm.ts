/** OSRM-routing voor het tracking-scherm. Pure functies (geen Nitro-globals) zodat ze unit-testbaar zijn. */
export interface RouteInfo { points: [number, number][]; km: number; minutes: number }
const cache = new Map<string, { at: number; v: RouteInfo | null }>()
export async function osrmRoute(base: string, from: [number, number], to: [number, number], fetchImpl: typeof fetch = fetch, ttlMs = 30000): Promise<RouteInfo | null> {
  if (!base) return null
  const ok = (p: [number, number]) => Number.isFinite(p[0]) && Number.isFinite(p[1]) && Math.abs(p[0]) <= 90 && Math.abs(p[1]) <= 180
  if (!ok(from) || !ok(to)) return null
  const key = `${base}|${from.map(n => n.toFixed(3))}|${to.map(n => n.toFixed(4))}`, hit = cache.get(key); if (hit && Date.now() - hit.at < ttlMs) return hit.v
  let v: RouteInfo | null = null
  try {
    const url = `${base.replace(/\/+$/, '')}/route/v1/driving/${from[1]},${from[0]};${to[1]},${to[0]}?overview=simplified&geometries=geojson`
    const r = await fetchImpl(url, { signal: AbortSignal.timeout(3000), headers: { 'user-agent': 'freshchoi-os/1.0' } })
    if (r.ok) { const j: any = await r.json(), rt = j?.routes?.[0]; if (j?.code === 'Ok' && rt?.geometry?.coordinates?.length) v = { points: rt.geometry.coordinates.map((c: number[]) => [c[1]!, c[0]!] as [number, number]), km: Math.round(rt.distance / 100) / 10, minutes: Math.max(1, Math.round(rt.duration / 60)) } }
  } catch { v = null }
  cache.set(key, { at: Date.now(), v }); if (cache.size > 200) cache.delete(cache.keys().next().value!)
  return v
}
