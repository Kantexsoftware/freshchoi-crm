<template>
  <div>
    <div class="flex flex-wrap items-center justify-between gap-3 no-print mb-4">
      <NuxtLink to="/orders" class="btn btn-ghost btn-sm"><AppIcon name="back" :size="18" />Orders</NuxtLink>
      <button class="btn btn-primary" @click="print"><AppIcon name="print" :size="20" />Afdrukken</button>
    </div>
    <div class="no-print mb-4"><DayChips /></div>
    <h1 class="text-2xl font-bold">Picklijst – {{ dagLang(dag) }}</h1>
    <p class="text-sm text-mute mb-4">Freshchoi · {{ data?.orders.length }} orders · gesorteerd op locatie</p>
    <section v-if="data" class="mb-6 print-break">
      <h2 class="font-heading font-semibold text-lg mb-1">Totaal per product</h2>
      <table class="tbl"><thead><tr><th>Loc.</th><th>Product · herkomst</th><th class="text-right">Aantal</th></tr></thead>
        <tbody><tr v-for="t in data.totals" :key="t.name"><td class="num">{{ t.location }}</td><td class="font-medium">{{ t.name }} <span class="text-mute text-sm">({{ t.unit }})</span><span class="block text-sm font-normal" :class="t.origin === 'IMPORT' ? 'text-brand-dark' : 'text-leaf-700'">{{ originLabel(t.origin, t.country) }}</span></td><td class="text-right font-bold num">{{ t.qty }}</td></tr></tbody></table>
    </section>
    <section v-for="o in full" :key="o.id" class="card p-4 mb-4 print-break">
      <h2 class="font-heading font-semibold">VO-{{ o.number }} · {{ o.customer?.name }}</h2>
      <table class="tbl mt-1"><thead><tr><th>Loc.</th><th>Product · herkomst</th><th class="text-right">Aantal</th><th class="text-center">✓</th></tr></thead>
        <tbody><tr v-for="l in o.lines" :key="l.id"><td class="num">{{ l.product.location }}</td><td class="font-medium">{{ l.product.name }}<span class="block text-sm font-normal" :class="l.product.origin === 'IMPORT' ? 'text-brand-dark' : 'text-leaf-700'">{{ originLabel(l.product.origin, l.product.country) }}</span></td><td class="text-right font-bold num">{{ l.qty }}</td><td class="text-center">☐</td></tr></tbody></table>
    </section>
  </div>
</template>
<script setup lang="ts">
const dag = useDag()
const { data } = await useFetch<any>('/api/orders', { key: 'pl', query: { dag }, watch: [dag] })
const full = ref<any[]>([])
watchEffect(async () => { if (data.value) full.value = await Promise.all(data.value.orders.filter((o: any) => o.status !== 'NOG_BEVESTIGEN').map((o: any) => $fetch<any>(`/api/orders/${o.id}`))) })
const print = () => window.print()
</script>
