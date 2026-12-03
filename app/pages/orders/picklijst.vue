<template>
  <div>
    <div class="flex flex-wrap items-center justify-between gap-2 no-print mb-4">
      <NuxtLink to="/orders" class="btn btn-ghost btn-sm"><AppIcon name="back" :size="18" />Orders</NuxtLink>
      <div class="flex flex-wrap gap-2">
        <PdfPreview kind="picklijst" :dag="dag" label="Picklijst (PDF)" small />
        <PdfPreview kind="uitdraai" :dag="dag" label="Volledige uitdraai (PDF)" small />
        <button class="btn btn-primary btn-sm" @click="print"><AppIcon name="print" :size="20" />Afdrukken</button>
      </div>
    </div>
    <div class="no-print mb-4"><DayChips /></div>
    <h1 class="text-2xl font-bold">Picklijst – {{ dagLang(dag) }}</h1>
    <p class="text-sm text-mute mb-4">Freshchoi · {{ data?.orders.length }} orders · {{ data?.lineCount }} regels · gesorteerd op locatie · alleen bevestigde orders</p>
    <p v-if="data && !data.orders.length" class="card p-6 text-mute">Geen bevestigde orders voor deze leverdag.</p>
    <section v-if="data?.orders.length" class="mb-6 print-break">
      <h2 class="font-heading font-semibold text-lg mb-1">Totaal per product</h2>
      <table class="tbl"><thead><tr><th>Loc.</th><th>Product · herkomst</th><th class="text-right">Aantal</th></tr></thead>
        <tbody><tr v-for="t in data.totals" :key="t.name"><td class="num">{{ t.location }}</td><td class="font-medium">{{ t.name }} <span class="text-mute text-sm">({{ t.unit }})</span><span class="block text-sm font-normal" :class="t.origin === 'IMPORT' ? 'text-brand-dark' : 'text-leaf-700'">{{ originLabel(t.origin, t.country) }}</span></td><td class="text-right font-bold num">{{ t.qty }}</td></tr></tbody></table>
    </section>
    <section v-for="o in data?.orders" :key="o.id" class="card p-4 mb-4 print-break">
      <h2 class="font-heading font-semibold">VO-{{ o.number }} · {{ o.customer }}</h2>
      <p v-if="o.note" class="text-sm text-mute">Opmerking: {{ o.note }}</p>
      <table class="tbl mt-1"><thead><tr><th class="w-10"><span class="sr-only">Gepakt</span></th><th>Loc.</th><th>Product · herkomst</th><th class="text-right">Aantal</th></tr></thead>
        <tbody><tr v-for="l in o.lines" :key="l.id"><td><span class="inline-block w-5 h-5 border-2 border-ink rounded-sm align-middle" aria-label="Nog niet gepakt" /></td><td class="num">{{ l.product.location }}</td><td class="font-medium">{{ l.product.name }}<span class="block text-sm font-normal" :class="l.product.origin === 'IMPORT' ? 'text-brand-dark' : 'text-leaf-700'">{{ originLabel(l.product.origin, l.product.country) }}</span></td><td class="text-right font-bold num">{{ l.qty }} <span class="text-xs font-normal text-mute">{{ l.product.unit }}</span></td></tr></tbody></table>
      <p class="mt-4 text-sm flex flex-wrap gap-x-6 gap-y-2"><span>Gecontroleerd door: ______________________</span><span>Paraaf: __________</span><span>Datum: __________</span></p>
    </section>
  </div>
</template>
<script setup lang="ts">
const dag = useDag()
const { data } = await useFetch<any>('/api/picklist', { key: 'pl', query: { dag }, watch: [dag] })
const print = () => window.print()
</script>
