<template>
  <div v-if="o" class="space-y-4">
    <div class="flex items-center gap-3">
      <NuxtLink to="/pick" class="btn btn-ghost !px-3 shrink-0" aria-label="Terug naar orders"><AppIcon name="back" /></NuxtLink>
      <div class="min-w-0"><h1 class="text-xl font-bold truncate">VO-{{ o.number }} · {{ o.customer?.name }}</h1><p class="text-sm text-mute num">{{ o.progress.done }}/{{ o.progress.total }} regels gedaan</p></div>
    </div>
    <div class="h-4 rounded-full bg-leaf-50 border border-leaf-300 overflow-hidden"><div class="h-full bg-leaf-500 transition-all" :style="{ width: (100 * o.progress.done) / o.progress.total + '%' }" /></div>

    <!-- klaar -->
    <section v-if="finished" class="card p-6 text-center space-y-4" aria-live="polite">
      <div class="mx-auto w-20 h-20 rounded-full bg-leaf-500 text-white grid place-items-center"><AppIcon name="check" :size="44" /></div>
      <h2 class="text-2xl font-bold">Pallet gereed</h2>
      <p class="text-mute">Order is gecontroleerd. De bon volgt de gepickte aantallen.</p>
      <NuxtLink to="/pick" class="btn btn-secondary btn-lg w-full">Volgende order</NuxtLink>
    </section>
    <section v-else-if="allDone" class="card p-6 text-center space-y-4">
      <h2 class="text-2xl font-bold num">{{ o.progress.done }}/{{ o.progress.total }} regels</h2>
      <p class="text-mute">Alle regels afgehandeld<span v-if="o.lines.some((l: any) => l.state === 'TEKORT')"> – <b class="text-bad">met tekort</b>: de klant krijgt hierover bericht</span>. Zet de pallet klaar.</p>
      <button class="btn btn-primary btn-lg w-full" :disabled="busy" @click="pallet"><AppIcon name="check" :size="26" />Pallet gereed</button>
    </section>
    <!-- huidige regel -->
    <section v-else-if="cur" class="space-y-3" aria-label="Huidige regel">
      <div class="rounded-2xl bg-leaf text-white p-4 text-center">
        <div class="text-sm font-semibold uppercase tracking-widest text-white">Locatie</div>
        <div class="font-heading font-bold text-5xl num mt-1">{{ cur.product.location }}</div>
      </div>
      <div class="card p-4 text-center space-y-3">
        <h2 class="font-heading font-bold text-3xl leading-tight">{{ cur.product.name }}</h2>
        <OriginBadge :origin="cur.product.origin" :country="cur.product.country" big strong />
        <div class="font-heading font-bold text-6xl text-brand num">{{ cur.qty }}<span class="text-2xl text-ink font-semibold"> × {{ cur.product.unit }}</span></div>
      </div>
      <div class="card p-4 space-y-3" v-if="cur.state === 'OPEN'">
        <QrScanner v-if="cam" @code="c => { cam = false; scan(c) }" @close="cam = false" />
        <button v-else type="button" class="btn btn-primary btn-lg w-full !min-h-16 text-lg" @click="cam = true"><AppIcon name="scan" />Scan met camera</button>
        <form class="flex gap-2" @submit.prevent="scan(code)">
          <label class="sr-only" for="bc">Barcode</label>
          <input id="bc" v-model="code" class="input !min-h-14 num" autocomplete="off" inputmode="text" enterkeyhint="go" placeholder="Handscanner of typ code (bijv. FC-0004)">
          <button class="btn btn-secondary !min-h-14">Controleer</button>
        </form>
        <div class="grid grid-cols-2 gap-2">
          <button class="btn btn-ghost !min-h-14 text-sm" :disabled="busy" @click="scan(cur.product.barcode)">Simuleer scan: juist artikel</button>
          <button class="btn btn-danger !min-h-14 text-sm" :disabled="busy" @click="scan(wrongCode())">Simuleer scan: verkeerd artikel</button>
        </div>
        <p class="text-xs text-mute text-center">Verwacht: <span class="num">{{ cur.product.sku }}</span> · barcode <span class="num">{{ cur.product.barcode }}</span></p>
      </div>
      <div v-else class="space-y-3">
        <div class="rounded-2xl bg-leaf-50 border border-leaf-500 p-3 text-center font-semibold text-leaf flex items-center justify-center gap-2" role="status"><AppIcon name="check" />Barcode klopt – artikel gescand</div>
        <button class="btn btn-primary btn-lg w-full" :disabled="busy" @click="done"><AppIcon name="check" :size="26" />Gepakt: {{ cur.qty }} × {{ cur.product.name }}</button>
      </div>
      <div class="card p-3" v-if="!shortOpen"><button class="btn btn-ghost w-full !min-h-14 text-[#B45309]" @click="openShort">Tekort melden</button></div>
      <form v-else class="card p-4 space-y-3" @submit.prevent="short">
        <h3 class="font-heading font-semibold">Hoeveel heb je gevonden? (van {{ cur.qty }})</h3>
        <div class="flex items-center gap-3 justify-center">
          <button type="button" class="btn btn-ghost !min-w-14 !min-h-14 text-2xl" aria-label="Minder" @click="found = Math.max(0, found - 1)">−</button>
          <input v-model.number="found" type="number" min="0" :max="cur.qty - 1" inputmode="numeric" class="input !w-24 !min-h-14 text-center text-2xl font-bold num" aria-label="Gevonden aantal">
          <button type="button" class="btn btn-ghost !min-w-14 !min-h-14 text-2xl" aria-label="Meer" @click="found = Math.min(cur.qty - 1, found + 1)">+</button>
        </div>
        <div class="grid grid-cols-2 gap-2"><button class="btn btn-ghost !min-h-14" type="button" @click="shortOpen = false">Annuleren</button><button class="btn btn-danger !min-h-14" :disabled="busy">Meld tekort</button></div>
      </form>
    </section>

    <section class="card p-4">
      <h2 class="font-heading font-semibold mb-1">Alle regels</h2>
      <ul class="divide-y divide-line">
        <li v-for="l in o.lines" :key="l.id" class="py-2.5 flex items-center gap-3 min-h-12" :class="cur?.id === l.id ? 'font-semibold' : ''">
          <span class="w-8 h-8 rounded-full grid place-items-center text-white shrink-0" :class="l.state === 'GEPAKT' ? 'bg-leaf-500' : l.state === 'TEKORT' ? 'bg-bad' : 'bg-line !text-mute'"><AppIcon :name="l.state === 'TEKORT' ? 'alert' : 'check'" :size="16" /></span>
          <span class="flex-1 min-w-0 truncate">{{ l.product.name }}<span class="block text-xs text-mute font-normal">{{ l.product.location }} · {{ originLabel(l.product.origin, l.product.country) }}</span></span>
          <span class="num font-bold">{{ l.state === 'TEKORT' ? `${l.picked}/${l.qty}` : l.qty }}</span>
        </li>
      </ul>
    </section>

    <!-- verkeerd artikel -->
    <div v-if="wrong" class="fixed inset-0 z-[70] bg-bad text-white flex flex-col items-center justify-center text-center p-6 gap-5" role="alertdialog" aria-modal="true" aria-labelledby="wt">
      <AppIcon name="x" :size="96" />
      <h2 id="wt" class="font-heading font-bold text-4xl">VERKEERD ARTIKEL</h2>
      <p class="text-xl">Gescand: <b>{{ wrong.scanned }}</b><span v-if="wrong.scannedOrigin" class="block text-base opacity-90">{{ wrong.scannedOrigin }}</span></p>
      <p class="text-xl">Nodig: <b>{{ wrong.expected }}</b></p>
      <button class="btn btn-lg bg-white !text-bad w-full max-w-sm" @click="wrong = null">Opnieuw scannen</button>
    </div>
  </div>
  <Skel v-else />
</template>
<script setup lang="ts">
definePageMeta({ layout: 'pick' })
const id = useRoute().params.id
const { data: o, refresh } = await useFetch<any>(`/api/orders/${id}`, { key: `pickorder-${id}` })
const { data: products } = await useFetch<any[]>('/api/products', { key: 'prods' })
const { show } = useToast()
const busy = ref(false), code = ref(''), wrong = ref<any>(null), shortOpen = ref(false), found = ref(0), finished = ref(false)
const cur = computed(() => o.value?.lines.find((l: any) => l.state === 'OPEN' || l.state === 'GESCAND'))
const allDone = computed(() => o.value && !cur.value && o.value.status !== 'GECONTROLEERD' && o.value.status !== 'BON_AANGEMAAKT')
watchEffect(() => { if (o.value && ['GECONTROLEERD', 'BON_AANGEMAAKT'].includes(o.value.status)) finished.value = true })
function wrongCode() {
  const first = cur.value.product.name.split(' ').pop().toLowerCase()
  const other = products.value!.find(p => p.id !== cur.value.productId && p.name.toLowerCase().includes(first)) || products.value!.find(p => p.id !== cur.value.productId)
  return other.barcode
}
async function go(fn: () => Promise<any>) { busy.value = true; try { return await fn() } catch (e: any) { show(e.message, 'err') } finally { busy.value = false } }
const cam = ref(false)
async function scan(c: string) {
  if (!c?.trim()) { show('Scan of typ eerst een barcode', 'err'); return }
  await go(async () => {
    const r = await api('/api/pick/scan', { lineId: cur.value.id, barcode: c })
    if (!r.ok) { wrong.value = r; navigator.vibrate?.([200, 100, 200]) }
    code.value = ''; await refresh()
  })
}
const done = () => go(async () => { await api('/api/pick/done', { lineId: cur.value.id }); await refresh() })
function openShort() { shortOpen.value = true; found.value = Math.max(0, cur.value.qty - 2) }
const short = () => go(async () => { await api('/api/pick/short', { lineId: cur.value.id, qty: found.value }); shortOpen.value = false; show('Tekort gemeld'); await refresh() })
const pallet = () => go(async () => { await api('/api/pick/pallet', { orderId: +id }); await refresh() })
</script>
