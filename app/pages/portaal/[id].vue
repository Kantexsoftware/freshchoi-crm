<template>
  <div v-if="o" class="grid gap-5 xl:grid-cols-2 items-start">
    <div class="xl:col-span-2"><NuxtLink to="/portaal?t=orders" class="btn btn-ghost btn-sm">← Mijn bestellingen</NuxtLink><h1 class="text-2xl sm:text-3xl font-bold mt-2">VO-{{ o.number }}</h1><p class="text-mute">Levering {{ o.deliveryDate }}</p></div>
    <ol class="card p-4 grid grid-cols-3 sm:grid-cols-6 gap-2" aria-label="Voortgang"><li v-for="s in o.steps" :key="s.k" class="text-center text-xs"><span class="mx-auto mb-1 w-8 h-8 rounded-full grid place-items-center font-bold" :class="s.done && o.status !== 'GEANNULEERD' ? 'bg-leaf text-white' : 'bg-gray-200 text-mute'">{{ s.done ? '✓' : '·' }}</span>{{ s.label }}</li></ol>
    <div class="card p-4 space-y-3">
      <p v-if="o.status === 'GEANNULEERD'" class="badge bg-red-50 text-red-700">Geannuleerd</p>
      <h2 class="font-heading font-semibold">Regels</h2>
      <ul class="space-y-2"><li v-for="l in lines" :key="l.productId" class="flex items-center justify-between gap-2"><span class="min-w-0">{{ l.name }} <span class="text-xs text-mute">{{ l.unit }}</span></span>
        <span v-if="editing" class="flex items-center gap-1"><button type="button" class="btn btn-ghost w-12 h-12" :aria-label="`Minder ${l.name}`" @click="l.qty = Math.max(0, l.qty - 1)">−</button><b class="w-8 text-center num">{{ l.qty }}</b><button type="button" class="btn btn-ghost w-12 h-12" :aria-label="`Meer ${l.name}`" @click="l.qty++">+</button></span>
        <b v-else class="num">{{ l.qty }}<span v-if="l.picked != null" class="text-mute font-normal"> (gepickt {{ l.picked }})</span></b></li></ul>
      <p class="num">Totaal excl. btw € {{ o.totals.subtotal?.toFixed?.(2).replace('.', ',') ?? '' }}</p>
      <div v-if="editing" class="grid sm:grid-cols-2 gap-3"><div><label class="label" for="ed">Leverdag</label><input id="ed" v-model="date" type="date" class="input"></div><div><label class="label" for="en">Opmerking</label><input id="en" v-model="note" class="input"></div></div>
      <p v-else-if="o.note" class="text-sm text-mute">Opmerking: {{ o.note }}</p>
    </div>
    <div class="card p-4 space-y-3">
      <div v-if="o.edit.editable"><p class="text-sm" role="status">Wijzigen kan nog <b>{{ mm }}:{{ ss }}</b> (en alleen vóór het picken start).</p>
        <div class="flex flex-wrap gap-2 mt-2"><button v-if="!editing" type="button" class="btn btn-secondary" @click="editing = true">Wijzigen</button><button v-else type="button" class="btn btn-primary" @click="save">Opslaan</button><button v-if="editing" type="button" class="btn btn-ghost" @click="editing = false; reset()">Annuleer wijziging</button><button type="button" class="btn btn-danger" @click="cancel">Bestelling annuleren</button></div></div>
      <div v-else-if="o.status !== 'GEANNULEERD'"><p class="text-sm text-mute">{{ o.edit.reason }}. Neem contact op als u toch iets wilt wijzigen.</p><div class="mt-2"><label class="label" for="ct">Uw bericht aan Freshchoi</label><textarea id="ct" v-model="msg" class="input" rows="2" maxlength="500" /></div><button type="button" class="btn btn-secondary mt-2" @click="contact">Neem contact op</button></div>
      <p v-if="err" role="alert" class="text-red-700 text-sm">{{ err }}</p>
      <div class="flex flex-wrap gap-2"><a v-if="o.track" class="btn btn-primary" :href="o.track" target="_blank" rel="noopener">Volg levering live</a><a v-if="o.pakbon" class="btn btn-ghost" :href="`/api/portal/orders/${o.id}/pakbon`" target="_blank" rel="noopener">Pakbon (PDF)</a></div>
      <div v-if="o.history.length"><h3 class="font-semibold text-sm">Wijzigingen</h3><ul class="text-sm text-mute"><li v-for="h in o.history" :key="h.at">{{ new Date(h.at).toLocaleString('nl-NL') }} · {{ h.text }}</li></ul></div>
    </div>
  </div>
</template>
<script setup lang="ts">
definePageMeta({ layout: 'portal' })
const id = useRoute().params.id, { show } = useToast(), err = ref(''), editing = ref(false), msg = ref(''), date = ref(''), note = ref(''), now = ref(Date.now())
const { data: o, refresh } = await useAsyncData<any>(`po${id}`, () => $fetch(`/api/portal/orders/${id}`))
const lines = ref<any[]>([]); const reset = () => { lines.value = (o.value?.lines || []).map((l: any) => ({ ...l })); date.value = o.value?.deliveryDate; note.value = o.value?.note || '' }; reset()
let left = o.value?.edit.secondsLeft || 0, t0 = Date.now(); const tick = setInterval(() => { now.value = Date.now() }, 1000); onBeforeUnmount(() => clearInterval(tick))
const rem = computed(() => Math.max(0, left - Math.floor((now.value - t0) / 1000))); const mm = computed(() => String(Math.floor(rem.value / 60)).padStart(2, '0')), ss = computed(() => String(rem.value % 60).padStart(2, '0'))
watch(rem, v => { if (v === 0 && o.value?.edit.editable) refresh().then(() => { editing.value = false }) })
usePolling(async () => { if (!editing.value) { await refresh(); left = o.value?.edit.secondsLeft || 0; t0 = Date.now() } }, 15000)
const go = async (fn: () => Promise<any>, ok: string) => { err.value = ''; try { await fn(); show(ok); editing.value = false; await refresh(); reset(); left = o.value?.edit.secondsLeft || 0; t0 = Date.now() } catch (e: any) { err.value = e.message; await refresh() } }
const save = () => go(() => api(`/api/portal/orders/${id}`, { deliveryDate: date.value, note: note.value, lines: lines.value.map(l => ({ productId: l.productId, qty: l.qty })) }, 'PUT'), 'Bestelling gewijzigd')
const cancel = () => confirm('Bestelling annuleren?') && go(() => api(`/api/portal/orders/${id}/cancel`, {}), 'Bestelling geannuleerd')
const contact = () => go(() => api(`/api/portal/orders/${id}/contact`, { text: msg.value }), 'Bericht verstuurd naar Freshchoi')
</script>
