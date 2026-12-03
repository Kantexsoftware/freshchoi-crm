<script setup lang="ts">
definePageMeta({ layout: false })
useHead({ title: 'Freshchoi TV', meta: [{ name: 'robots', content: 'noindex' }] })
interface Panel { dag: string; label: string; orders: number; byStatus: Record<string, number>; lines: number; picked: number; pct: number; ready: number; collo: number }
interface TV { at: string; today: Panel; next: Panel | null; shortages: { product: string; demand: number; stock: number; short: number }[]; ticker: { id: number; nr: string; klant: string; regels: number; dag: string; status: string }[]; routes: { id: number; name: string; driver: string; status: string; stops: number; delivered: number; lat: number | null; lng: number | null }[] }
const route = useRoute(), d = ref<TV | null>(null), err = ref(''), now = ref(new Date()), view = ref(0)
const token = ref(''), rotate = computed(() => +(route.query.rotate || 0)), live = ref(false)
let es: EventSource | null = null, poll: any, clock: any, rot: any, wl: any, map: any, layer: any, L: any
const mapEl = ref<HTMLElement>()
const STAT = [['NOG_BEVESTIGEN', 'Nog bevestigen', '#F57B20'], ['BEVESTIGD', 'Bevestigd', '#386B3A'], ['WORDT_GEPICKT', 'Wordt gepickt', '#F5B020'], ['GECONTROLEERD', 'Gecontroleerd', '#70A068'], ['BON_AANGEMAAKT', 'Bon aangemaakt', '#5c7a5e']] as const
const time = computed(() => now.value.toLocaleTimeString('nl-NL', { hour: '2-digit', minute: '2-digit' })), date = computed(() => now.value.toLocaleDateString('nl-NL', { weekday: 'long', day: 'numeric', month: 'long' }))
const show = (n: number) => !rotate.value || view.value === n
async function load() { try { d.value = await $fetch<TV>('/api/tv/data', { query: { token: token.value } }); err.value = ''; drawMap() } catch (e: any) { err.value = e?.statusCode === 401 ? 'Dit TV-token is ongeldig of ingetrokken. Vraag een nieuwe link aan bij Beheer.' : 'Geen verbinding – opnieuw proberen…' } }
function connect() {
  es?.close(); es = new EventSource(`/api/tv/stream?token=${token.value}`)
  es.addEventListener('data', (ev) => { d.value = JSON.parse((ev as MessageEvent).data); err.value = ''; live.value = true; drawMap() })
  es.addEventListener('revoked', () => { err.value = 'Dit TV-token is ingetrokken.'; es?.close(); live.value = false })
  es.onerror = () => { live.value = false }
}
async function drawMap() {
  const rs = d.value?.routes.filter(r => r.lat != null && r.lng != null) || []; if (!mapEl.value || !rs.length) return
  if (!L) { L = (await import('leaflet')).default; await import('leaflet/dist/leaflet.css') }
  if (!map) { map = L.map(mapEl.value, { zoomControl: false, attributionControl: true }); L.tileLayer(useRuntimeConfig().public.mapTileUrl, { maxZoom: 18, attribution: useRuntimeConfig().public.mapAttribution }).addTo(map); layer = L.layerGroup().addTo(map) }
  layer.clearLayers(); const pts: [number, number][] = []
  for (const r of rs) { const p: [number, number] = [r.lat!, r.lng!]; pts.push(p); L.circleMarker(p, { radius: 12, color: '#386B3A', fillColor: '#F57B20', fillOpacity: .95, weight: 3 }).bindTooltip(`${r.name}${r.driver ? ' · ' + r.driver : ''}`, { permanent: true, direction: 'top' }).addTo(layer) }
  map.fitBounds(pts, { maxZoom: 13, padding: [30, 30] }); map.invalidateSize()
}
async function wake() { try { wl = await (navigator as any).wakeLock?.request('screen') } catch { /* niet ondersteund of geweigerd */ } }
onMounted(() => {
  token.value = String(route.query.token || localStorage.getItem('tv.token') || ''); if (token.value) localStorage.setItem('tv.token', token.value)
  if (!token.value) { err.value = 'Geen TV-token. Open de link uit Beheer → TV-scherm.'; return }
  load(); connect(); poll = setInterval(() => { if (!live.value) load() }, 5000); clock = setInterval(() => { now.value = new Date() }, 1000)
  rot = setInterval(() => { if (rotate.value) { view.value = (view.value + 1) % 2; nextTick(() => map?.invalidateSize()) } }, Math.max(8, rotate.value || 20) * 1000)
  wake(); document.addEventListener('visibilitychange', () => { if (document.visibilityState === 'visible') wake() })
  document.documentElement.style.overflow = 'hidden'
})
onBeforeUnmount(() => { es?.close(); clearInterval(poll); clearInterval(clock); clearInterval(rot); wl?.release?.(); map?.remove(); document.documentElement.style.overflow = '' })
</script>
<template>
  <main class="tv" aria-live="polite">
    <header class="top"><div class="logo" aria-label="Freshchoi"><span>fresh</span><b>choi</b></div><div class="clk"><div class="time">{{ time }}</div><div class="date">{{ date }}</div></div>
      <div class="conn"><span :class="['dot', live ? 'on' : '']" /> {{ live ? 'Live' : 'Verversen elke 5 s' }}</div></header>
    <p v-if="err" class="err" role="alert">{{ err }}</p>
    <template v-if="d">
      <section v-show="show(0)" class="view v0">
        <article v-for="(p, i) in [d.today, d.next]" :key="i" class="card">
          <template v-if="p"><h2>{{ i === 0 ? 'Vandaag' : 'Volgende leverdag' }} · {{ p.label }}</h2>
            <div class="kpis"><div><b>{{ p.orders }}</b><span>orders</span></div><div><b>{{ p.collo }}</b><span>colli</span></div><div><b>{{ p.ready }}</b><span>klaar</span></div></div>
            <div class="bar" role="progressbar" :aria-valuenow="p.pct" aria-valuemin="0" aria-valuemax="100"><i :style="{ width: p.pct + '%' }" /><em>Picken {{ p.picked }}/{{ p.lines }} regels · {{ p.pct }}%</em></div>
            <ul class="stat"><li v-for="s in STAT" :key="s[0]"><i :style="{ background: s[2] }" />{{ s[1] }}<b>{{ p.byStatus[s[0]] || 0 }}</b></li></ul></template>
          <p v-else class="muted">Geen volgende leverdag met orders.</p>
        </article>
        <article class="card"><h2>Tekorten vandaag</h2><ul v-if="d.shortages.length" class="short"><li v-for="s in d.shortages" :key="s.product"><b>{{ s.product }}</b><span>nodig {{ s.demand }} · voorraad {{ s.stock }}</span><em>−{{ s.short }}</em></li></ul><p v-else class="ok">✓ Geen tekorten</p></article>
      </section>
      <section v-show="show(1)" class="view v1">
        <article class="card"><h2>Nieuwe orders</h2><ul class="tick"><li v-for="t in d.ticker" :key="t.id"><b>{{ t.nr }}</b><span>{{ t.klant }}</span><small>{{ t.regels }} regels · {{ t.dag }} · {{ t.status }}</small></li></ul></article>
        <article class="card"><h2>Ritten vandaag</h2><ul v-if="d.routes.length" class="rit"><li v-for="r in d.routes" :key="r.id"><b>{{ r.name }}</b><span>{{ r.driver || 'geen chauffeur' }}</span><em>{{ r.delivered }}/{{ r.stops }} afgeleverd</em><small>{{ r.status === 'ACTIEF' ? 'onderweg' : r.status.toLowerCase() }}</small></li></ul><p v-else class="muted">Geen ritten gepland.</p>
          <div v-show="d.routes.some(r => r.lat != null)" ref="mapEl" class="map" /></article>
      </section>
    </template>
  </main>
</template>
<style scoped>
.tv { position: fixed; inset: 0; background: #f4f5ef; color: #1f2a1f; font-family: Inter, system-ui, sans-serif; font-size: clamp(16px, 1.25vw, 40px); display: flex; flex-direction: column; padding: 1.2vw 1.6vw; gap: 1.2vw; overflow: hidden; font-variant-numeric: tabular-nums }
.top { display: flex; align-items: center; justify-content: space-between; background: #386B3A; color: #fff; border-radius: 14px; padding: .6em 1.2em }
.logo { font-family: Poppins, sans-serif; font-weight: 700; font-size: 2.6em } .logo span { color: #fff } .logo b { color: #F57B20; font-weight: 700 }
.clk { text-align: center } .time { font-family: Poppins, sans-serif; font-weight: 700; font-size: 3.2em; line-height: 1 } .date { font-size: 1.2em; text-transform: capitalize; opacity: .9 }
.conn { font-size: 1em; opacity: .9; display: flex; align-items: center; gap: .5em } .dot { width: .8em; height: .8em; border-radius: 50%; background: #F5B020 } .dot.on { background: #70e08a }
.err { background: #fff; border: .2em solid #DC2626; color: #DC2626; border-radius: 14px; padding: 1em; font-size: 1.6em; font-weight: 600 }
.view { flex: 1; min-height: 0; display: grid; gap: 1.2vw } .v0 { grid-template-columns: 1fr 1fr 1fr } .v1 { grid-template-columns: 1fr 1fr }
.card h2 { flex: none } .card { background: #fff; border-radius: 14px; box-shadow: 0 2px 8px rgba(31,42,31,.08); padding: 1.1em 1.4em; display: flex; flex-direction: column; gap: .8em; min-height: 0; overflow: hidden }
h2 { font-family: Poppins, sans-serif; font-weight: 600; font-size: 1.55em; color: #386B3A }
.kpis { display: grid; grid-template-columns: repeat(3, 1fr); gap: .6em } .kpis div { text-align: center } .kpis b { display: block; font-family: Poppins, sans-serif; font-size: 3.2em; line-height: 1; color: #F57B20 } .kpis span { font-size: 1.15em; color: #3d4a3f }
.bar { position: relative; height: 2.4em; flex: none; background: #e8ebe2; border-radius: 1.5em; overflow: hidden } .bar i { position: absolute; inset: 0 auto 0 0; background: #70A068; transition: width .6s } .bar em { position: absolute; inset: 0; display: flex; align-items: center; justify-content: center; font-style: normal; font-weight: 700; font-size: 1.15em }
.stat { display: grid; grid-template-columns: 1fr 1fr; gap: .3em 1.4em; font-size: 1.05em } .stat li { display: flex; align-items: center; gap: .6em } .stat li i { width: .9em; height: .9em; border-radius: 50% } .stat li b { margin-left: auto; font-size: 1.3em }
.short { display: grid; gap: .6em; overflow: hidden } .short li { display: grid; grid-template-columns: 1fr auto; gap: 0 .6em; font-size: 1.2em; border-left: .3em solid #DC2626; padding-left: .6em } .short li span { grid-column: 1; color: #3d4a3f; font-size: .9em } .short li em { grid-row: 1 / 3; grid-column: 2; font-style: normal; font-weight: 800; color: #DC2626; font-size: 1.6em; align-self: center }
.ok { font-size: 1.8em; color: #386B3A; font-weight: 700 } .muted { color: #3d4a3f; font-size: 1.2em }
.tick { display: grid; gap: .7em; overflow: hidden } .tick li { display: grid; grid-template-columns: 5.5em 1fr; gap: 0 .8em; font-size: 1.25em } .tick li b { color: #F57B20 } .tick li small { grid-column: 2; color: #3d4a3f; font-size: .8em }
.rit { display: grid; gap: .35em; font-size: 1.05em; overflow: hidden } .rit li { display: grid; grid-template-columns: auto 1fr auto; gap: 0 .8em; align-items: baseline } .rit li small { display: none } .rit li em { font-style: normal; font-weight: 700; color: #386B3A }
.map { flex: 1; min-height: 12em; border-radius: 12px; overflow: hidden }
@media (max-width: 1100px) { .tv { overflow: auto; position: static; min-height: 100vh } .v0, .v1 { grid-template-columns: 1fr } }
@media (prefers-reduced-motion: reduce) { .bar i { transition: none } }
</style>
