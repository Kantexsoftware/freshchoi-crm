<template>
  <div class="space-y-5">
    <div class="flex flex-wrap items-end justify-between gap-3"><div><h1 class="text-2xl sm:text-3xl font-bold">Hallo, {{ me?.name }}</h1><p class="text-mute">{{ info?.customer }}</p></div>
      <div class="flex gap-2" role="tablist" aria-label="Portaal"><button role="tab" :aria-selected="tab === 'bestel'" class="btn btn-sm" :class="tab === 'bestel' ? 'btn-primary' : 'btn-ghost'" @click="tab = 'bestel'">Bestellen</button><button role="tab" :aria-selected="tab === 'orders'" class="btn btn-sm" :class="tab === 'orders' ? 'btn-primary' : 'btn-ghost'" @click="tab = 'orders'">Mijn bestellingen</button></div></div>
    <section v-if="tab === 'bestel'" class="grid gap-5 xl:grid-cols-[1fr_380px] items-start" aria-label="Bestellen">
      <div class="space-y-4">
        <div class="card p-4 grid sm:grid-cols-2 gap-3 max-w-3xl">
          <div><label class="label" for="pd">Leverdag</label><input id="pd" v-model="date" type="date" class="input" :min="cat?.firstDay"><p class="text-xs text-mute mt-1">Vóór {{ cat?.cutoff }} besteld = levering vanaf morgen; daarna vanaf overmorgen.</p></div>
          <div class="flex items-end"><button type="button" class="btn btn-secondary w-full" :disabled="busy" @click="repeat">Bestel zoals vorige keer</button></div>
        </div>
        <p v-if="!cat" class="text-mute">Assortiment laden…</p>
        <ul class="grid gap-3 [grid-template-columns:repeat(auto-fill,minmax(260px,1fr))]">
          <li v-for="p in cat?.products" :key="p.id" class="card p-3 flex gap-3 items-center">
            <img v-if="p.image" :src="p.image" :alt="p.name" class="w-16 h-16 rounded-xl object-cover bg-gray-100" loading="lazy"><div v-else class="w-16 h-16 rounded-xl bg-leaf-50 grid place-items-center text-2xl" aria-hidden="true">🥬</div>
            <div class="min-w-0 flex-1"><p class="font-semibold leading-tight">{{ p.name }}</p><p class="text-xs text-mute">{{ p.origin === 'EIGEN' ? 'Eigen productie' : 'Import ' + p.country }} · {{ p.unit }}</p><p class="text-sm num">€ {{ p.price.toFixed(2).replace('.', ',') }}<span v-if="p.own" class="text-leaf-700"> · uw prijs</span></p></div>
            <div class="flex items-center gap-1"><button type="button" class="btn btn-ghost w-12 h-12" :aria-label="`Minder ${p.name}`" @click="bump(p.id, -1)">−</button><span class="w-8 text-center font-bold num" :aria-label="`Aantal ${p.name}`">{{ qty[p.id] || 0 }}</span><button type="button" class="btn btn-ghost w-12 h-12" :aria-label="`Meer ${p.name}`" @click="bump(p.id, 1)">+</button></div>
          </li>
        </ul>
      </div>
      <form class="card p-4 space-y-3 xl:sticky xl:top-20" @submit.prevent="place">
        <h2 class="font-heading font-semibold text-lg">Uw bestelling</h2>
        <ul class="text-sm space-y-1"><li v-for="l in chosen" :key="l.id" class="flex justify-between"><span>{{ l.name }}</span><b class="num">{{ l.q }}×</b></li><li v-if="!chosen.length" class="text-mute">Nog niets gekozen.</li></ul>
        <p class="font-semibold num">Totaal € {{ total.toFixed(2).replace('.', ',') }} <span class="text-xs text-mute font-normal">excl. btw</span></p>
        <div><label class="label" for="pn">Opmerking (optioneel)</label><textarea id="pn" v-model="note" class="input" rows="2" maxlength="500" /></div>
        <p v-if="err" role="alert" class="text-red-700 text-sm">{{ err }}</p>
        <button class="btn btn-primary w-full min-h-14" :disabled="busy || !chosen.length">Bestelling plaatsen</button>
        <p class="text-xs text-mute">Wijzigen of annuleren kan tot {{ info?.minutes || 60 }} minuten na plaatsen, zolang het picken niet is gestart.</p>
      </form>
    </section>
    <section v-else aria-label="Mijn bestellingen">
      <p v-if="!orders?.orders.length" class="card p-4 text-mute">Nog geen bestellingen.</p>
      <ul class="grid gap-3 [grid-template-columns:repeat(auto-fill,minmax(300px,1fr))]"><li v-for="o in orders?.orders" :key="o.id"><NuxtLink :to="`/portaal/${o.id}`" class="card p-4 block hover:shadow-md">
        <div class="flex justify-between"><b>VO-{{ o.number }}</b><span class="badge bg-gray-100 text-ink">{{ stLabel(o) }}</span></div>
        <p class="text-mute text-sm">Levering {{ o.deliveryDate }} · {{ o.colli }} colli</p>
        <p v-if="o.edit.editable" class="text-xs text-leaf-700 mt-1">Nog te wijzigen: {{ Math.ceil(o.edit.secondsLeft / 60) }} min</p></NuxtLink></li></ul>
    </section>
  </div>
</template>
<script setup lang="ts">
definePageMeta({ layout: 'portal' })
const me = useMe(), { show } = useToast(), route = useRoute(), tab = ref(route.query.t === 'orders' ? 'orders' : 'bestel')
const qty = reactive<Record<number, number>>({}), date = ref(''), note = ref(''), err = ref(''), busy = ref(false)
const { data: cat } = await useAsyncData<any>('pcat', () => $fetch('/api/portal/catalog')), { data: info } = await useAsyncData<any>('pinfo', () => $fetch('/api/portal/me')), { data: orders, refresh } = await useAsyncData<any>('porders', () => $fetch('/api/portal/orders'))
usePolling(() => refresh(), 15000); watch(() => route.query.t, t => { tab.value = t === 'orders' ? 'orders' : 'bestel' })
if (cat.value && !date.value) date.value = cat.value.firstDay
const bump = (id: number, d: number) => { qty[id] = Math.max(0, Math.min(999, (qty[id] || 0) + d)) }
const chosen = computed(() => (cat.value?.products || []).filter((p: any) => qty[p.id] > 0).map((p: any) => ({ id: p.id, name: p.name, q: qty[p.id], price: p.price })))
const total = computed(() => chosen.value.reduce((s: number, l: any) => s + l.q * l.price, 0))
const stLabel = (o: any) => o.status === 'GEANNULEERD' ? 'Geannuleerd' : [...o.steps].reverse().find((s: any) => s.done)?.label
async function submit(b: any) { err.value = ''; busy.value = true; try { const r = await api('/api/portal/orders', b); show(`Bestelling VO-${r.number} geplaatst`); Object.keys(qty).forEach(k => delete qty[+k]); note.value = ''; await refresh(); await navigateTo(`/portaal/${r.id}`) } catch (e: any) { err.value = e.message } finally { busy.value = false } }
const place = () => submit({ deliveryDate: date.value, note: note.value, lines: chosen.value.map((l: any) => ({ productId: l.id, qty: l.q })) })
const repeat = () => submit({ deliveryDate: date.value, repeat: true })
useHead({ title: 'Klantportaal – Freshchoi' })
</script>
