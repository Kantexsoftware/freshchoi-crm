<template>
  <div>
    <div class="no-print flex flex-wrap items-center justify-between gap-2 mb-4">
      <NuxtLink to="/producten" class="btn btn-ghost btn-sm"><AppIcon name="back" :size="18" />Producten</NuxtLink>
      <div class="flex gap-2"><button class="btn btn-ghost btn-sm" @click="all">Alles</button><button class="btn btn-ghost btn-sm" @click="sel = []">Niets</button><button class="btn btn-primary" :disabled="!sel.length" @click="print"><AppIcon name="print" :size="20" />Print {{ sel.length }} label(s)</button></div>
    </div>
    <h1 class="text-2xl font-bold no-print">QR-labels</h1>
    <p class="text-mute no-print mb-3">Kies producten (enkel of bulk). De QR bevat de SKU; de pick-app scant deze met de camera.</p>
    <ul class="no-print grid sm:grid-cols-2 lg:grid-cols-3 gap-2 mb-6"><li v-for="p in list" :key="p.id"><label class="card p-3 flex items-center gap-3 min-h-12 cursor-pointer"><input v-model="sel" type="checkbox" :value="p.id" class="w-6 h-6"><span class="flex-1"><b>{{ p.name }}</b><span class="block text-xs text-mute num">{{ p.sku }}</span></span></label></li></ul>
    <div class="sheet"><div v-for="p in chosen" :key="p.id" class="lbl"><img :src="`/api/products/${p.id}/qr.svg`" alt=""><div><b>{{ p.name }}</b><div class="num">{{ p.sku }}</div><div>{{ originLabel(p.origin, p.country) }}</div><div class="num">{{ p.location }}</div></div></div></div>
  </div>
</template>
<script setup lang="ts">
const { data: list } = await useFetch<any[]>('/api/products', { key: 'prods' })
const route = useRoute(); const sel = ref<number[]>(route.query.id ? [+route.query.id] : [])
const chosen = computed(() => (list.value || []).filter(p => sel.value.includes(p.id)))
const all = () => { sel.value = (list.value || []).filter(p => !p.archived).map(p => p.id) }
const print = () => window.print()
</script>
<style>
.sheet { display: grid; grid-template-columns: repeat(2, 1fr); gap: 8px }
.lbl { display: flex; gap: 10px; align-items: center; border: 1px dashed #999; border-radius: 8px; padding: 8px; break-inside: avoid; font-size: 13px }
.lbl img { width: 110px; height: 110px }
@media print { .sheet { grid-template-columns: repeat(2, 90mm); gap: 4mm } .lbl { height: 45mm } .lbl img { width: 36mm; height: 36mm } }
</style>
