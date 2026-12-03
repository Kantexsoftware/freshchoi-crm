<template>
  <div class="space-y-4 pb-24">
    <h1 class="text-2xl font-bold">Mijn rit</h1>
    <Skel v-if="!data" />
    <p v-else-if="!data.routes.length" class="card p-4 text-mute">Geen rit voor vandaag.</p>
    <section v-for="r in data?.routes" :key="r.id" class="space-y-3" :aria-label="r.name">
      <div class="card p-4 flex flex-wrap items-center gap-3"><div class="mr-auto"><h2 class="font-heading font-semibold text-lg">{{ r.name }}</h2><p class="text-mute text-sm">{{ r.stops.length }} stops · {{ r.status.toLowerCase() }}</p></div>
        <button v-if="r.status === 'GEPLAND'" type="button" class="btn btn-primary min-h-14" @click="start(r)">Start rit</button>
        <label v-if="r.status === 'ACTIEF'" class="flex items-center gap-2 min-h-12"><input v-model="share" type="checkbox" class="w-6 h-6" @change="toggleGeo(r)"> Locatie delen</label></div>
      <article v-for="s in r.stops" :key="s.id" class="card p-4 space-y-2" :class="s.status === 'AFGELEVERD' ? 'opacity-60' : ''">
        <div class="flex items-center gap-2"><span class="w-9 h-9 rounded-full bg-leaf text-white grid place-items-center font-bold">{{ s.seq }}</span><div class="min-w-0"><p class="font-semibold text-lg">{{ s.customer }}</p><p class="text-mute text-sm">{{ s.address }}</p></div><span class="badge ml-auto bg-gray-100 text-ink">{{ s.status.toLowerCase() }}</span></div>
        <p class="num">{{ s.etaFrom }}–{{ s.etaTo }} · {{ s.colli }} colli · VO-{{ s.number }}</p>
        <p v-if="s.note" class="text-sm text-mute">{{ s.note }}</p>
        <div class="flex flex-wrap gap-2">
          <a v-if="s.phone" class="btn btn-ghost" :href="`tel:${s.phone}`">Bel klant</a>
          <a class="btn btn-ghost" :href="`https://www.openstreetmap.org/search?query=${encodeURIComponent(s.address)}`" target="_blank" rel="noopener">Kaart</a>
          <button v-if="r.status === 'ACTIEF' && !['AFGELEVERD', 'PROBLEEM'].includes(s.status)" type="button" class="btn btn-primary min-h-14" @click="open(s)">Afleveren / probleem</button></div>
      </article>
    </section>
    <div v-if="cur" class="fixed inset-0 z-50 bg-black/50 flex items-end sm:items-center justify-center" role="dialog" aria-modal="true" aria-label="Afleveren">
      <form class="bg-white rounded-t-2xl sm:rounded-2xl w-full max-w-lg p-4 space-y-3 max-h-[92vh] overflow-auto" @submit.prevent="submit('AFGELEVERD')">
        <h2 class="font-heading font-semibold text-lg">{{ cur.customer }} · VO-{{ cur.number }}</h2>
        <div><label class="label" for="ph">Foto (optioneel)</label><input id="ph" type="file" accept="image/*" capture="environment" class="input" @change="photoPick"></div>
        <div><p class="label">Handtekening (optioneel)</p><canvas ref="cv" width="480" height="160" class="w-full border border-line rounded-xl bg-white touch-none" aria-label="Handtekening" @pointerdown="pd" @pointermove="pm" @pointerup="drawing = false" /><button type="button" class="btn btn-ghost btn-sm" @click="clearSig">Wissen</button></div>
        <div><label class="label" for="nt">Notitie / reden probleem</label><textarea id="nt" v-model="note" class="input" rows="2" maxlength="500" /></div>
        <p v-if="err" role="alert" class="text-red-700 text-sm">{{ err }}</p>
        <div class="grid grid-cols-2 gap-2"><button class="btn btn-primary min-h-14">Afgeleverd</button><button type="button" class="btn btn-danger min-h-14" @click="submit('PROBLEEM')">Niet thuis / probleem</button></div>
        <button type="button" class="btn btn-ghost w-full" @click="cur = null">Sluiten</button>
      </form>
    </div>
  </div>
</template>
<script setup lang="ts">
const { show } = useToast(), cur = ref<any>(null), note = ref(''), err = ref(''), photo = ref(''), share = ref(false), cv = ref<HTMLCanvasElement>(), drawing = ref(false), signed = ref(false)
const { data, refresh } = await useAsyncData('driver', () => $fetch<any>('/api/driver'))
usePolling(() => refresh(), 15000)
async function start(r: any) { try { await api('/api/driver/start', { routeId: r.id }); show('Rit gestart – klanten krijgen bericht'); await refresh() } catch (e: any) { show(e.message, 'err') } }
function open(s: any) { cur.value = s; note.value = ''; err.value = ''; photo.value = ''; signed.value = false; nextTick(clearSig) }
function clearSig() { const c = cv.value; if (!c) return; const x = c.getContext('2d')!; x.fillStyle = '#fff'; x.fillRect(0, 0, c.width, c.height); x.strokeStyle = '#1F2A1F'; x.lineWidth = 3; x.lineCap = 'round'; signed.value = false }
const pos = (e: PointerEvent) => { const c = cv.value!, b = c.getBoundingClientRect(); return [(e.clientX - b.left) * c.width / b.width, (e.clientY - b.top) * c.height / b.height] as const }
function pd(e: PointerEvent) { drawing.value = true; const x = cv.value!.getContext('2d')!; const [px, py] = pos(e); x.beginPath(); x.moveTo(px, py) }
function pm(e: PointerEvent) { if (!drawing.value) return; const x = cv.value!.getContext('2d')!; const [px, py] = pos(e); x.lineTo(px, py); x.stroke(); signed.value = true }
function photoPick(ev: Event) { const f = (ev.target as HTMLInputElement).files?.[0]; if (!f) return; const img = new Image(); img.onload = () => { const c = document.createElement('canvas'), k = Math.min(1, 900 / img.width); c.width = img.width * k; c.height = img.height * k; c.getContext('2d')!.drawImage(img, 0, 0, c.width, c.height); photo.value = c.toDataURL('image/jpeg', 0.7) }; img.src = URL.createObjectURL(f) }
async function submit(result: string) { err.value = ''; try { await api('/api/driver/stop', { stopId: cur.value.id, result, note: note.value, photo: photo.value, signature: signed.value ? cv.value!.toDataURL('image/png') : '' }); show(result === 'AFGELEVERD' ? 'Afgeleverd – klant krijgt bericht' : 'Probleem gemeld'); cur.value = null; await refresh() } catch (e: any) { err.value = e.message } }
let watchId: number | null = null
function toggleGeo(r: any) { if (watchId != null) { navigator.geolocation.clearWatch(watchId); watchId = null } if (!share.value) return; if (!navigator.geolocation) { share.value = false; show('Locatie niet beschikbaar op dit apparaat', 'err'); return }
  let last = 0; watchId = navigator.geolocation.watchPosition(p => { if (Date.now() - last < 15000) return; last = Date.now(); api('/api/driver/location', { routeId: r.id, lat: p.coords.latitude, lng: p.coords.longitude }).catch(() => {}) }, () => { share.value = false; show('Geen toestemming voor locatie', 'err') }, { enableHighAccuracy: true }) }
onBeforeUnmount(() => { if (watchId != null) navigator.geolocation.clearWatch(watchId) })
</script>
