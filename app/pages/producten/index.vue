<template>
  <div class="space-y-5">
    <div class="flex flex-wrap items-end justify-between gap-3"><div><h1 class="text-2xl sm:text-3xl font-bold">Producten</h1><p class="text-mute">Herkomst staat overal zichtbaar – ook in de pick-app.</p></div>
      <div class="flex flex-wrap gap-2"><NuxtLink to="/producten/labels" class="btn btn-secondary"><AppIcon name="print" :size="20" />QR-labels</NuxtLink><NuxtLink to="/producten/nieuw" class="btn btn-primary"><AppIcon name="plus" :size="20" />Nieuw product</NuxtLink></div></div>
    <div class="card p-3 grid sm:grid-cols-4 gap-2">
      <div class="sm:col-span-2"><label class="label" for="q">Zoeken</label><input id="q" v-model="q" type="search" class="input" placeholder="Naam, synoniem, SKU, barcode of locatie"></div>
      <div><label class="label" for="fo">Herkomst</label><select id="fo" v-model="fo" class="input"><option value="">Alle</option><option value="EIGEN">Eigen productie</option><option value="IMPORT">Import</option></select></div>
      <div><label class="label" for="fa">Status</label><select id="fa" v-model="fa" class="input"><option value="act">Actief</option><option value="arch">Gearchiveerd</option><option value="low">Lage voorraad</option></select></div>
    </div>
    <Skel v-if="!list" />
    <p v-else-if="!rows.length" class="card p-6 text-mute">Geen producten gevonden voor deze filters.</p>
    <template v-else>
      <div class="card hidden md:block overflow-hidden"><table class="tbl"><thead><tr><th>Product</th><th>Herkomst</th><th>Eenheid</th><th class="text-right">Prijs</th><th>Locatie</th><th>SKU</th><th class="text-right">Voorraad</th></tr></thead>
        <tbody><tr v-for="p in rows" :key="p.id" class="cursor-pointer hover:bg-leaf-50" @click="navigateTo(`/producten/${p.id}`)"><td class="font-semibold"><NuxtLink :to="`/producten/${p.id}`" class="flex items-center gap-2"><img v-if="p.images[0]" :src="`/api/files/${p.images[0].file}`" alt="" class="w-9 h-9 rounded-lg object-cover"><span>{{ p.name }}<span class="block text-xs text-mute font-normal max-w-xs truncate">{{ p.synonyms }}</span></span></NuxtLink></td><td><OriginBadge :origin="p.origin" :country="p.country" /></td><td>{{ p.unit }}</td><td class="text-right num">{{ eur(p.price) }}</td><td class="num">{{ p.location }}</td><td class="num text-sm">{{ p.sku }}</td><td class="text-right num" :class="p.stock < p.minStock ? 'text-bad font-bold' : ''">{{ p.stock }}</td></tr></tbody></table></div>
      <ul class="md:hidden space-y-3"><li v-for="p in rows" :key="p.id"><NuxtLink :to="`/producten/${p.id}`" class="card p-4 space-y-1.5 block min-h-12">
        <div class="flex justify-between gap-2"><b>{{ p.name }}</b><span class="num font-semibold">{{ eur(p.price) }}</span></div>
        <OriginBadge :origin="p.origin" :country="p.country" />
        <div class="text-sm text-mute">{{ p.unit }} · {{ p.location }} · voorraad <b :class="p.stock < p.minStock ? 'text-bad' : ''">{{ p.stock }}</b></div></NuxtLink></li></ul>
    </template>
  </div>
</template>
<script setup lang="ts">
const { data: list } = await useFetch<any[]>('/api/products', { key: 'prods' })
const q = ref(''), fo = ref(''), fa = ref('act')
const rows = computed(() => (list.value || []).filter(p => (fa.value === 'arch' ? p.archived : !p.archived) && (fa.value !== 'low' || p.stock < p.minStock) && (!fo.value || p.origin === fo.value) && (!q.value || [p.name, p.synonyms, p.sku, p.barcode, p.location].join(' ').toLowerCase().includes(q.value.toLowerCase()))))
</script>
