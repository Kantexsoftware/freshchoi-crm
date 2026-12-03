<template>
  <div class="space-y-5">
    <div class="flex flex-wrap items-end justify-between gap-3"><div><h1 class="text-2xl sm:text-3xl font-bold">Leveringen</h1><p class="text-mute">Per leverdag: pallets, colli en afleverstatus per klant</p></div>
      <PdfPreview v-if="data?.rows.length" kind="uitdraai" :dag="dag" label="Volledige uitdraai (PDF)" /></div>
    <DayChips />
    <Skel v-if="!data" />
    <template v-else>
      <div class="grid grid-cols-2 lg:grid-cols-4 gap-3"><Kpi label="Orders" :value="data.totals.orders" /><Kpi label="Colli" :value="data.totals.colli" /><Kpi label="Pallets" :value="data.totals.pallets" /><Kpi label="Afgeleverd" :value="`${data.totals.delivered}/${data.totals.orders}`" /></div>
      <p v-if="!data.rows.length" class="card p-6 text-mute">Geen bevestigde orders voor deze leverdag.</p>
      <ul class="grid gap-3 lg:grid-cols-2">
        <li v-for="r in data.rows" :key="r.id" class="card p-4 space-y-3">
          <div class="flex items-start justify-between gap-2"><div class="min-w-0"><NuxtLink :to="`/orders/${r.id}`" class="font-semibold underline-offset-2 hover:underline inline-flex items-center min-h-11">VO-{{ r.number }} · {{ r.customer }}</NuxtLink><p class="text-sm text-mute">{{ r.city }} · {{ r.colli }} colli · {{ r.lines }} regels</p></div><StatusBadge :status="r.status" /></div>
          <div class="flex flex-wrap items-center gap-2">
            <label class="text-sm font-medium" :for="`p${r.id}`">Pallets</label><input :id="`p${r.id}`" type="number" min="1" max="99" :value="r.pallets" class="input !w-20" @change="e => put(r, { pallets: +(e.target as HTMLInputElement).value })">
            <select :value="r.deliveryStatus" class="input !w-auto" :aria-label="`Afleverstatus VO-${r.number}`" @change="e => put(r, { deliveryStatus: (e.target as HTMLSelectElement).value })"><option value="GEPLAND">Gepland</option><option value="ONDERWEG">Onderweg</option><option value="AFGELEVERD">Afgeleverd</option></select>
            <PdfPreview kind="pakbon" :id="r.id" label="Pakbon" small />
          </div>
          <p v-if="!r.ready" class="text-xs text-brand-dark font-medium">Nog niet gecontroleerd – pakbon toont bestelde aantallen.</p>
        </li></ul>
    </template>
  </div>
</template>
<script setup lang="ts">
const dag = useDag(); const { show } = useToast()
const { data, refresh } = await useFetch<any>('/api/deliveries', { query: { dag }, key: 'deliveries' })
usePolling(refresh)
async function put(r: any, b: any) { try { await api(`/api/deliveries/${r.id}`, b, 'PUT'); show('Opgeslagen'); await refresh() } catch (e: any) { show(e.message, 'err'); await refresh() } }
</script>
