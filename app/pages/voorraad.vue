<template>
  <div class="space-y-5">
    <div><h1 class="text-2xl sm:text-3xl font-bold">Voorraad</h1><p class="text-mute">Niveaus, waarschuwingen en ontvangst van imports boeken.</p></div>
    <form class="card p-4 grid sm:grid-cols-4 gap-3 items-end" @submit.prevent="book">
      <h2 class="font-heading font-semibold sm:col-span-4">Ontvangst boeken</h2>
      <div class="sm:col-span-2"><label class="label" for="rp">Product</label><select id="rp" v-model="r.productId" class="input" required><option value="">Kies product…</option><option v-for="p in data?.products" :key="p.id" :value="p.id">{{ p.name }} ({{ p.origin === 'IMPORT' ? 'import ' + p.country : 'eigen' }})</option></select></div>
      <div><label class="label" for="rq">Aantal</label><input id="rq" v-model.number="r.qty" type="number" min="1" inputmode="numeric" class="input" required></div>
      <div><button class="btn btn-secondary w-full">Boek ontvangst</button></div>
    </form>
    <Skel v-if="!data" />
    <template v-else>
      <div class="card hidden md:block overflow-hidden"><table class="tbl"><thead><tr><th>Product</th><th>Herkomst</th><th>Loc.</th><th class="text-right">Voorraad</th><th class="text-right">Minimum</th><th class="text-right">Nodig (open orders)</th><th>Status</th></tr></thead>
        <tbody><tr v-for="p in data.products" :key="p.id"><td class="font-semibold">{{ p.name }}</td><td><OriginBadge :origin="p.origin" :country="p.country" /></td><td class="num">{{ p.location }}</td><td class="text-right num font-bold">{{ p.stock }}</td><td class="text-right num">{{ p.minStock }}</td><td class="text-right num">{{ p.demand }}</td>
          <td><span v-if="p.shortage" class="badge !bg-red-50 !text-bad border border-red-200">Tekort {{ p.shortage }}</span><span v-else-if="p.low" class="badge !bg-brand-50 !text-brand-dark">Laag</span><span v-else class="badge !bg-leaf-50 !text-leaf">OK</span></td></tr></tbody></table></div>
      <ul class="md:hidden space-y-3"><li v-for="p in data.products" :key="p.id" class="card p-4 space-y-1.5" :class="p.shortage ? '!border-red-300' : ''">
        <div class="flex justify-between items-start gap-2"><b>{{ p.name }}</b><span class="font-heading font-bold text-2xl num leading-none">{{ p.stock }}</span></div>
        <OriginBadge :origin="p.origin" :country="p.country" />
        <div class="text-sm text-mute">{{ p.location }} · min. {{ p.minStock }} · nodig {{ p.demand }}</div>
        <span v-if="p.shortage" class="badge !bg-red-50 !text-bad border border-red-200">Tekort {{ p.shortage }}</span><span v-else-if="p.low" class="badge !bg-brand-50 !text-brand-dark">Lage voorraad</span></li></ul>
      <section v-if="data.moves.length" class="card p-4"><h2 class="font-heading font-semibold mb-1">Laatste ontvangsten</h2><ul class="text-sm divide-y divide-line"><li v-for="m in data.moves" :key="m.id" class="py-2 flex justify-between"><span>{{ m.name }}</span><span class="num">+{{ m.qty }} · {{ fmtTime(m.at) }}</span></li></ul></section>
    </template>
  </div>
</template>
<script setup lang="ts">
const { data, refresh } = await useFetch<any>('/api/stock', { key: 'stock' })
usePolling(refresh, 8000)
const r = reactive({ productId: '', qty: 10 }); const { show } = useToast()
async function book() { try { await api('/api/stock/receipt', { ...r, note: 'Ontvangst geboekt' }); show('Ontvangst geboekt'); r.productId = ''; await refresh() } catch (e: any) { show(e.message, 'err') } }
</script>
