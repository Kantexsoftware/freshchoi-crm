<template>
  <div class="space-y-5">
    <div class="flex flex-wrap items-end justify-between gap-3">
      <div><h1 class="text-2xl sm:text-3xl font-bold">Orders</h1><p class="text-mute">Leverdag {{ dagLang(dag) }}</p></div>
      <div class="flex flex-wrap gap-2">
        <NuxtLink to="/orders/picklijst" class="btn btn-ghost btn-sm"><AppIcon name="print" :size="18" />Picklijst afdrukken</NuxtLink>
        <a :href="`/api/export?dag=${dag}&format=xlsx`" class="btn btn-ghost btn-sm"><AppIcon name="download" :size="18" />Excel</a>
        <a :href="`/api/export?dag=${dag}&format=csv`" class="btn btn-ghost btn-sm"><AppIcon name="download" :size="18" />CSV</a>
        <button class="btn btn-ghost btn-sm" @click="imp = !imp"><AppIcon name="upload" :size="18" />Importeer</button>
        <NuxtLink to="/orders/new" class="btn btn-primary btn-sm"><AppIcon name="plus" :size="18" />Nieuwe order</NuxtLink>
      </div>
    </div>
    <DayChips />
    <form v-if="imp" class="card p-4 space-y-3" @submit.prevent="doImport">
      <h2 class="font-heading font-semibold">Importeer een leverdag uit Excel/CSV</h2>
      <p class="text-sm text-mute">Kolommen: <b>Klant</b>, <b>Product</b>, <b>Aantal</b> (optioneel <b>Leverdag</b> als JJJJ-MM-DD). Orders komen op {{ dagLang(dag) }} en staan direct op bevestigd.</p>
      <div><label class="label" for="f">Bestand (.xlsx of .csv)</label><input id="f" ref="file" type="file" accept=".xlsx,.csv" class="input !py-2.5"></div>
      <p v-if="impMsg" class="text-sm" :class="impErr ? 'text-bad' : 'text-leaf-700'" role="status">{{ impMsg }}</p>
      <button class="btn btn-secondary" :disabled="busy">Importeren</button>
    </form>
    <div v-if="data?.shortages?.length" class="card p-4 border-red-200 bg-red-50/40" role="alert">
      <h2 class="font-heading font-semibold flex items-center gap-2 text-bad"><AppIcon name="alert" :size="20" />Voorraadtekort</h2>
      <p v-for="s in data.shortages" :key="s.productId" class="text-sm mt-1"><b>{{ s.name }}</b>: {{ s.demand }} nodig vanaf deze leverdag, {{ s.stock }} op voorraad → tekort {{ s.short }}</p>
    </div>
    <Skel v-if="!data" />
    <template v-else>
      <div class="grid grid-cols-2 lg:grid-cols-4 gap-3">
        <Kpi label="Orders" :value="data.orders.length" />
        <Kpi label="Nog bevestigen" :value="cnt('NOG_BEVESTIGEN')" :tone="cnt('NOG_BEVESTIGEN') ? 'text-brand-dark' : 'text-mute'" />
        <Kpi label="Wordt gepickt" :value="cnt('WORDT_GEPICKT')" :tone="cnt('WORDT_GEPICKT') ? 'text-[#9A6A00]' : 'text-mute'" />
        <Kpi label="Gereed" :value="cnt('GECONTROLEERD') + cnt('BON_AANGEMAAKT')" tone="text-leaf-700" />
      </div>
      <p v-if="!data.orders.length" class="card p-6 text-mute">Geen orders voor deze leverdag. Maak een nieuwe order of importeer een bestand.</p>
      <div v-else class="card hidden md:block overflow-hidden">
        <table class="tbl"><thead><tr><th>Order</th><th>Klant</th><th>Kanaal</th><th class="text-right">Regels</th><th class="text-right">Colli</th><th>Status</th><th>Bon WeFact</th></tr></thead>
          <tbody><tr v-for="o in data.orders" :key="o.id">
            <td><NuxtLink :to="`/orders/${o.id}`" class="font-semibold text-leaf-700 underline-offset-2 hover:underline">VO-{{ o.number }}</NuxtLink></td>
            <td>{{ o.customer }} <span v-if="o.unclear" class="badge !bg-red-50 !text-bad">onduidelijk</span><span v-else-if="o.check" class="badge !bg-brand-50 !text-brand-dark">controleer</span></td>
            <td>{{ CHANNEL_LABEL[o.channel] }}</td><td class="text-right num">{{ o.lines }}</td><td class="text-right num">{{ o.colli }}</td>
            <td><StatusBadge :status="o.status" :progress="o.progress" /></td><td class="text-sm">{{ o.invoice ? o.invoice.wefactId : '—' }}</td></tr></tbody></table>
      </div>
      <ul v-if="data.orders.length" class="md:hidden space-y-3">
        <li v-for="o in data.orders" :key="o.id"><NuxtLink :to="`/orders/${o.id}`" class="card p-4 block">
          <div class="flex items-center justify-between gap-2"><span class="font-heading font-semibold">VO-{{ o.number }}</span><StatusBadge :status="o.status" :progress="o.progress" /></div>
          <div class="font-medium mt-1">{{ o.customer }}</div>
          <div class="text-sm text-mute mt-0.5">{{ CHANNEL_LABEL[o.channel] }} · {{ o.lines }} regels · {{ o.colli }} colli<span v-if="o.invoice"> · {{ o.invoice.wefactId }}</span></div>
        </NuxtLink></li>
      </ul>
      <section v-if="data.totals.length" class="card p-4" aria-labelledby="tp">
        <h2 id="tp" class="font-heading font-semibold text-lg">Totaal per product</h2>
        <ul class="mt-2 divide-y divide-line">
          <li v-for="t in data.totals" :key="t.name" class="py-2.5 flex flex-wrap items-center gap-x-3 gap-y-1">
            <span class="font-heading font-bold text-lg num w-12 text-right">{{ t.qty }}</span>
            <span class="font-medium flex-1 min-w-[8rem]">{{ t.name }} <span class="text-mute text-sm font-normal">· {{ t.unit }} · {{ t.location }}</span></span>
            <OriginBadge :origin="t.origin" :country="t.country" />
          </li>
        </ul>
      </section>
    </template>
  </div>
</template>
<script setup lang="ts">
const dag = useDag()
const { data, refresh } = await useFetch<any>('/api/orders', { key: 'orders', query: { dag }, watch: [dag] })
usePolling(refresh)
const cnt = (s: string) => data.value.orders.filter((o: any) => o.status === s).length
const imp = ref(false), busy = ref(false), impMsg = ref(''), impErr = ref(false), file = ref<HTMLInputElement>()
async function doImport() {
  const f = file.value?.files?.[0]
  if (!f) { impMsg.value = 'Kies eerst een bestand'; impErr.value = true; return }
  busy.value = true; impErr.value = false
  try { const fd = new FormData(); fd.append('file', f); fd.append('dag', dag.value)
    const r: any = await $fetch('/api/import', { method: 'POST', body: fd })
    impMsg.value = `${r.created} order(s) geïmporteerd${r.skipped.length ? `, ${r.skipped.length} regel(s) overgeslagen (onbekende klant/product)` : ''}`; await refresh() }
  catch (e: any) { impErr.value = true; impMsg.value = e?.data?.statusMessage || 'Import mislukt' } finally { busy.value = false }
}
</script>
