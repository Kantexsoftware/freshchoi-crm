<template>
  <div class="space-y-4">
    <h1 class="text-2xl font-bold">Picken</h1>
    <DayChips />
    <Skel v-if="!data" />
    <p v-else-if="!data.orders.length" class="card p-6 text-mute">Geen orders om te picken voor {{ dagLang(dag) }}.</p>
    <ul class="space-y-3">
      <li v-for="o in data?.orders" :key="o.id">
        <NuxtLink :to="`/pick/${o.id}`" class="card p-4 block min-h-24 active:bg-leaf-50">
          <div class="flex items-center justify-between gap-2"><span class="font-heading font-bold text-xl">VO-{{ o.number }}</span><StatusBadge :status="o.status" :progress="o.progress" /></div>
          <div class="font-medium text-lg mt-0.5 truncate">{{ o.customer }}</div>
          <div class="mt-3 h-4 rounded-full bg-leaf-50 border border-leaf-300 overflow-hidden" role="progressbar" :aria-valuenow="o.progress.done" aria-valuemin="0" :aria-valuemax="o.progress.total" :aria-label="`${o.progress.done} van ${o.progress.total} regels`"><div class="h-full bg-leaf-500" :style="{ width: (o.progress.total ? (100 * o.progress.done) / o.progress.total : 0) + '%' }" /></div>
          <div class="flex justify-between text-sm text-mute mt-1.5"><span class="num">{{ o.progress.done }}/{{ o.progress.total }} regels · {{ o.colli }} colli</span><span v-if="o.hasShort" class="text-bad font-semibold">tekort gemeld</span></div>
        </NuxtLink>
      </li>
    </ul>
  </div>
</template>
<script setup lang="ts">
definePageMeta({ layout: 'pick' })
const dag = useDag()
const { data, refresh } = await useFetch<any>('/api/pick', { key: 'pick', query: { dag }, watch: [dag] })
usePolling(refresh)
</script>
