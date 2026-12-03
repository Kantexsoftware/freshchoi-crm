<template>
  <div class="min-h-screen bg-[var(--fc-bg,#FAFAF7)]">
    <header class="bg-leaf text-white px-4 py-3 safe-t"><span class="font-heading font-bold text-xl">fresh<span class="text-brand">choi</span></span></header>
    <main class="max-w-2xl lg:max-w-5xl mx-auto p-4 sm:p-6 space-y-4">
      <p v-if="error" class="card p-4" role="alert">Deze tracking-link is niet (meer) geldig.</p>
      <template v-else-if="d">
        <div class="card p-4 space-y-1"><p class="text-mute text-sm">Bestelling {{ d.order }} · {{ d.customer }}</p>
          <h1 class="text-2xl font-bold">{{ d.problem ? 'Levering niet gelukt' : ['Ingepland', 'Onderweg', 'Bijna bij u', 'Afgeleverd'][d.step] }}</h1>
          <p v-if="d.status !== 'AFGELEVERD' && !d.problem" class="text-lg">Verwacht tussen <b class="num">{{ d.etaFrom }}</b> en <b class="num">{{ d.etaTo }}</b></p>
          <p v-if="d.route" class="text-lg" data-testid="eta">Rijtijd nog ca. <b class="num">{{ d.route.minutes }} min</b> ({{ d.route.km }} km, indicatief)</p>
          <p v-if="d.status === 'ONDERWEG' && d.stopsBefore" class="text-mute">Nog {{ d.stopsBefore }} stop(s) voor u.</p>
          <p v-if="d.problem" class="text-mute">Neem contact met ons op om een nieuw moment af te spreken.</p></div>
        <ol class="card p-4 flex justify-between" aria-label="Voortgang"><li v-for="(s, i) in d.steps" :key="s" class="flex-1 text-center text-xs"><span class="mx-auto mb-1 w-8 h-8 rounded-full grid place-items-center font-bold" :class="+i <= d.step && !d.problem ? 'bg-leaf text-white' : 'bg-gray-200 text-mute'" :aria-current="+i === d.step ? 'step' : undefined">{{ +i < d.step ? '✓' : +i + 1 }}</span>{{ s }}</li></ol>
        <div v-if="d.loc" class="card p-2"><div ref="mapEl" class="h-56 rounded-xl" role="img" aria-label="Laatst bekende locatie van de chauffeur" /><p class="text-xs text-mute p-1">Laatst bekende locatie · {{ new Date(d.loc.at).toLocaleTimeString('nl-NL', { hour: '2-digit', minute: '2-digit' }) }} · © OpenStreetMap</p></div>
        <div class="card p-4"><h2 class="font-heading font-semibold mb-2">Uw bestelling · {{ d.colli }} colli</h2><ul class="space-y-1"><li v-for="l in d.lines" :key="l.product" class="flex justify-between"><span>{{ l.product }}</span><b class="num">{{ l.qty }}</b></li></ul>
          <a v-if="d.status === 'AFGELEVERD'" class="btn btn-ghost mt-3" :href="`/api/t/${$route.params.token}/pakbon`">Pakbon (PDF)</a></div>
        <div class="card p-4 flex flex-wrap gap-2"><a v-if="d.company.phone" class="btn btn-primary min-h-14" :href="`tel:${d.company.phone}`">Bel {{ d.company.name }}</a><a class="btn btn-ghost min-h-14" :href="`mailto:${d.company.email}`">Mail ons</a></div>
      </template>
    </main>
  </div>
</template>
<script setup lang="ts">
definePageMeta({ layout: false })
const cfg = useRuntimeConfig(), route = useRoute(), mapEl = ref<HTMLElement>()
const { data: d, error, refresh } = await useAsyncData<any>('track', () => $fetch<any>(`/api/t/${route.params.token}`))
usePolling(() => refresh(), 10000)
let map: any, marker: any, line: any, destM: any
async function draw() { if (!d.value?.loc || !mapEl.value) return; const L = (await import('leaflet')).default; await import('leaflet/dist/leaflet.css'); const p: [number, number] = [d.value.loc.lat, d.value.loc.lng]
  if (!map) { map = L.map(mapEl.value).setView(p, 14); L.tileLayer(cfg.public.mapTileUrl, { maxZoom: 19, attribution: cfg.public.mapAttribution }).addTo(map); marker = L.circleMarker(p, { radius: 9, color: '#386B3A', fillColor: '#F57B20', fillOpacity: 1 }).addTo(map) } else { marker.setLatLng(p); if (!d.value.route) map.panTo(p) }
  const L2 = L; if (d.value.route) { line?.remove(); destM?.remove(); line = L2.polyline(d.value.route.points, { color: '#F57B20', weight: 5, opacity: .85 }).addTo(map); destM = L2.circleMarker([d.value.dest.lat, d.value.dest.lng], { radius: 8, color: '#386B3A', fillColor: '#fff', fillOpacity: 1, weight: 4 }).addTo(map); map.fitBounds(line.getBounds(), { padding: [24, 24] }) } }
watch(() => d.value?.loc, () => nextTick(draw), { immediate: false }); onMounted(() => nextTick(draw))
useHead({ title: 'Uw levering – Freshchoi', meta: [{ name: 'robots', content: 'noindex' }] })
</script>
