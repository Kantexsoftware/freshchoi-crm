<template>
  <div class="space-y-5">
    <div class="flex flex-wrap items-end justify-between gap-3">
      <div><h1 class="text-2xl sm:text-3xl font-bold">Ritten &amp; bezorgmomenten</h1><p class="text-mute">Plan per leverdag de rit, volgorde en bezorgvenster.</p></div>
      <div class="flex gap-2 items-end"><div><label class="label" for="rd">Leverdag</label><input id="rd" v-model="dag" type="date" class="input"></div><button type="button" class="btn btn-primary" @click="addRoute">Nieuwe rit</button></div>
    </div>
    <Skel v-if="!data" />
    <template v-else>
      <section v-if="data.open.length" class="card p-4" aria-labelledby="oh"><h2 id="oh" class="font-heading font-semibold mb-2">Nog niet ingepland ({{ data.open.length }})</h2>
        <ul class="grid sm:grid-cols-2 gap-2"><li v-for="o in data.open" :key="o.id" class="flex items-center justify-between gap-2 border border-line rounded-xl p-2"><span class="min-w-0"><b>VO-{{ o.number }}</b> {{ o.customer }} <span class="text-mute">{{ o.city }} · {{ o.colli }} colli</span></span>
          <select class="input !w-auto" :aria-label="`Plan VO-${o.number} in rit`" @change="(ev: any) => { addStop(+ev.target.value, o.id); ev.target.value = '' }"><option value="">+ rit…</option><option v-for="r in data.routes.filter((r: any) => r.status === 'GEPLAND')" :key="r.id" :value="r.id">{{ r.name }}</option></select></li></ul></section>
      <p v-if="!data.routes.length" class="card p-4 text-mute">Nog geen ritten voor deze leverdag. Maak een rit en plan orders in.</p>
      <section v-for="r in data.routes" :key="r.id" class="card p-4 space-y-3" :aria-label="r.name">
        <div class="flex flex-wrap gap-2 items-end">
          <h2 class="font-heading font-semibold text-lg mr-auto">{{ r.name }} <span class="badge" :class="r.status === 'ACTIEF' ? 'bg-brand text-white' : 'bg-gray-100 text-ink'">{{ r.status.toLowerCase() }}</span></h2>
          <div><label class="label" :for="`dr${r.id}`">Chauffeur</label><select :id="`dr${r.id}`" class="input" :value="r.driverId ?? ''" @change="(ev: any) => put(r.id, { driverId: ev.target.value || null })"><option value="">— kies —</option><option v-for="d in data.drivers" :key="d.id" :value="d.id">{{ d.name }}</option></select></div>
          <div><label class="label" :for="`vh${r.id}`">Voertuig</label><input :id="`vh${r.id}`" class="input" :value="r.vehicle" placeholder="bv. Bus 2" @change="(ev: any) => put(r.id, { vehicle: ev.target.value })"></div>
        </div>
        <ol class="space-y-2">
          <li v-for="(s, i) in r.stops" :key="s.id" class="border border-line rounded-xl p-2 flex flex-wrap items-center gap-2 bg-white" :draggable="r.status === 'GEPLAND'" @dragstart="drag = { r: r.id, i: +i }" @dragover.prevent @drop="drop(r, i)">
            <span class="w-8 h-8 rounded-full bg-leaf text-white grid place-items-center font-bold num" aria-hidden="true">{{ s.seq }}</span>
            <span class="min-w-0 flex-1"><b>{{ s.customer }}</b> <span class="text-mute">{{ s.city }} · {{ s.colli }} colli · VO-{{ s.number }}</span><br><span class="badge bg-gray-100 text-ink">{{ s.status.toLowerCase() }}</span> <span v-if="s.sentMoment" class="text-xs text-leaf-700">✓ bezorgmoment verstuurd</span></span>
            <span class="flex items-center gap-1"><label class="sr-only" :for="`ef${s.id}`">Van</label><input :id="`ef${s.id}`" type="time" class="input !w-28" :value="s.etaFrom" @change="(ev: any) => eta(r.id, s, ev.target.value, s.etaTo)"><span>–</span><label class="sr-only" :for="`et${s.id}`">Tot</label><input :id="`et${s.id}`" type="time" class="input !w-28" :value="s.etaTo" @change="(ev: any) => eta(r.id, s, s.etaFrom, ev.target.value)"></span>
            <span class="flex gap-1 flex-wrap">
              <template v-if="r.status === 'GEPLAND'"><button type="button" class="btn btn-ghost btn-sm" :disabled="i === 0" :aria-label="`${s.customer} omhoog`" @click="move(r, i, -1)">↑</button><button type="button" class="btn btn-ghost btn-sm" :disabled="i === r.stops.length - 1" :aria-label="`${s.customer} omlaag`" @click="move(r, i, 1)">↓</button><button type="button" class="btn btn-ghost btn-sm" @click="stop(r.id, { op: 'remove', stopId: s.id })">Uit rit</button></template>
              <button type="button" class="btn btn-secondary btn-sm" @click="send(r.id, s.id)">Stuur bezorgmoment</button>
              <a class="btn btn-ghost btn-sm" :href="`/t/${s.token}`" target="_blank" rel="noopener">Tracking</a></span>
          </li>
        </ol>
        <p v-if="!r.stops.length" class="text-mute text-sm">Nog geen stops.</p>
        <div class="flex flex-wrap gap-2"><button type="button" class="btn btn-primary" :disabled="!r.stops.length" @click="send(r.id)">Stuur bezorgmoment aan alle klanten</button><button v-if="r.status === 'GEPLAND'" type="button" class="btn btn-danger" @click="delRoute(r)">Rit verwijderen</button></div>
      </section>
    </template>
  </div>
</template>
<script setup lang="ts">
import { todayStr } from '~~/shared/utils/dates'
const { show } = useToast(), dag = ref(todayStr()), drag = ref<any>(null)
const { data, refresh } = await useAsyncData<any>('ritten', () => $fetch<any>(`/api/routes?dag=${dag.value}`), { watch: [dag] })
usePolling(() => refresh(), 15000)
const run = async (fn: () => Promise<any>, ok = '') => { try { const r = await fn(); if (ok) show(ok); await refresh(); return r } catch (e: any) { show(e.message, 'err') } }
const addRoute = () => run(() => api('/api/routes', { dag: dag.value }), 'Rit aangemaakt')
const put = (id: number, b: any) => run(() => api(`/api/routes/${id}`, b, 'PUT'), 'Opgeslagen')
const addStop = (rid: number, orderId: number) => rid && run(() => api(`/api/routes/${rid}/stops`, { op: 'add', orderId }), 'Ingepland')
const stop = (rid: number, b: any) => run(() => api(`/api/routes/${rid}/stops`, b))
const eta = (rid: number, s: any, a: string, b: string) => run(() => api(`/api/routes/${rid}/stops`, { op: 'eta', stopId: s.id, etaFrom: a, etaTo: b }), 'Bezorgvenster opgeslagen')
function reorder(r: any, from: any, to: any) { const ids = r.stops.map((s: any) => s.id); ids.splice(to, 0, ids.splice(from, 1)[0]); return stop(r.id, { op: 'order', ids }) }
const move = (r: any, i: any, d: number) => reorder(r, +i, +i + d)
const drop = (r: any, to: any) => { if (drag.value?.r === r.id && drag.value.i !== to) reorder(r, drag.value.i, to); drag.value = null }
async function send(rid: number, stopId?: number) { const r = await run(() => api(`/api/routes/${rid}/send`, { stopId })); if (r) show(r.sent.map((x: any) => x.note).join('; ').slice(0, 140) || 'Verstuurd') }
const delRoute = (r: any) => confirm(`${r.name} verwijderen?`) && run(() => api(`/api/routes/${r.id}`, undefined, 'DELETE'), 'Rit verwijderd')
</script>
