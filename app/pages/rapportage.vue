<template>
  <div class="space-y-5">
    <div class="flex flex-wrap items-end justify-between gap-3"><div><h1 class="text-2xl sm:text-3xl font-bold">Rapportage</h1><p class="text-mute">Omzet op basis van gepickte aantallen (excl. btw)</p></div>
      <div><label class="label" for="w">Periode</label><select id="w" v-model="weeks" class="input"><option :value="4">4 weken</option><option :value="8">8 weken</option><option :value="26">26 weken</option></select></div></div>
    <Skel v-if="!data" />
    <template v-else>
      <div class="grid grid-cols-2 lg:grid-cols-4 gap-3"><Kpi label="Omzet" :value="eur(data.total)" /><Kpi label="Pickfout" :value="data.errorPct + '%'" /><Kpi label="Tekortregels" :value="`${data.shortLines}/${data.pickLines}`" /><Kpi label="Periode" :value="data.weeks + ' wkn'" /></div>
      <div class="grid gap-4 lg:grid-cols-2">
        <section v-for="[t, rows] in blocks" :key="t" class="card p-4"><h2 class="font-heading font-semibold text-lg mb-3">{{ t }}</h2>
          <p v-if="!rows.length" class="text-mute">Nog geen gegevens.</p>
          <ul class="space-y-2"><li v-for="r in rows" :key="r.name || r.week"><div class="flex justify-between gap-2 text-sm"><span class="truncate">{{ r.name || 'week van ' + r.week }}</span><b class="num">{{ eur(r.amount) }}</b></div><div class="h-2 rounded-full bg-leaf-50 mt-1" role="img" :aria-label="`${r.name || r.week}: ${eur(r.amount)}`"><div class="h-2 rounded-full bg-brand" :style="{ width: Math.max(2, (r.amount / max(rows)) * 100) + '%' }" /></div></li></ul></section>
      </div>
      <section class="card p-4"><h2 class="font-heading font-semibold text-lg mb-2">Tekorten</h2><p v-if="!data.shortages.length" class="text-mute">Geen tekorten in deze periode.</p>
        <ul class="divide-y divide-line"><li v-for="s in data.shortages" :key="s.order + s.product" class="py-2 text-sm flex flex-wrap gap-x-3"><NuxtLink :to="`/orders/${s.id}`" class="font-semibold inline-flex items-center min-h-11">VO-{{ s.order }}</NuxtLink><span>{{ s.customer }}</span><span>{{ s.product }}</span><b class="text-bad num">{{ s.gepickt }}/{{ s.besteld }}</b></li></ul></section>
    </template>
  </div>
</template>
<script setup lang="ts">
const weeks = ref(8); const { data } = await useFetch<any>('/api/reports', { query: { weeks }, key: 'report' })
const eur = (n: number) => new Intl.NumberFormat('nl-NL', { style: 'currency', currency: 'EUR' }).format(n)
const max = (r: any[]) => Math.max(1, ...r.map(x => x.amount))
const blocks = computed(() => [['Omzet per klant', data.value.perCustomer], ['Omzet per product', data.value.perProduct], ['Omzet per week', data.value.perWeek]] as [string, any[]][])
</script>
