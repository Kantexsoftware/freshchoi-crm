<template>
  <div class="-mx-4 sm:mx-0 px-4 sm:px-0 flex gap-2 overflow-x-auto pb-1 no-print" role="tablist" aria-label="Leverdag" style="scrollbar-width:none">
    <button v-for="d in data?.days" :key="d.date" role="tab" :aria-selected="dag === d.date" class="shrink-0 rounded-xl border px-4 min-h-12 text-left transition-colors"
      :class="dag === d.date ? 'bg-leaf text-white border-leaf' : 'bg-white border-line hover:bg-leaf-50'" @click="dag = d.date">
      <span class="block text-sm font-semibold">{{ d.date === data?.today ? 'Vandaag' : d.label }}</span>
      <span class="block text-xs opacity-80">{{ d.date === data?.today ? d.label + ' · ' : '' }}{{ d.count }} orders</span>
    </button>
    <div v-if="!data" v-for="i in 5" :key="i" class="skeleton h-12 w-24 shrink-0" />
  </div>
</template>
<script setup lang="ts">
const dag = useDag()
const { data, refresh } = await useFetch<any>('/api/days', { key: 'days' })
usePolling(refresh, 10000)
</script>
