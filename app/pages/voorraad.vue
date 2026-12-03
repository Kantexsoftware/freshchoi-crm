<template>
  <div class="space-y-5">
    <div><h1 class="text-2xl sm:text-3xl font-bold">Voorraad</h1><p class="text-mute">Niveaus, waarschuwingen en ontvangst van imports boeken.</p></div>
    <div><button type="button" class="btn btn-primary" :aria-expanded="open" aria-controls="ontv" @click="open = !open">{{ open ? 'Sluiten' : 'Ontvangst boeken' }}</button></div>
    <form v-if="open" id="ontv" class="card p-4 grid sm:grid-cols-2 gap-3 items-end" @submit.prevent="book">
      <h2 class="font-heading font-semibold sm:col-span-2">Ontvangst boeken</h2>
      <div class="sm:col-span-2"><label class="label" for="rp">Product</label><select id="rp" v-model="r.productId" class="input" required @change="pick"><option value="">Kies product…</option><option v-for="p in data?.products" :key="p.id" :value="p.id">{{ p.name }}</option></select></div>
      <div><label class="label" for="rq">Aantal</label><input id="rq" v-model.number="r.qty" type="number" min="1" inputmode="numeric" class="input" required></div>
      <div><label class="label" for="rl">Land van herkomst</label><input id="rl" v-model="r.country" class="input" placeholder="bijv. Nederland, Thailand"></div>
      <div><label class="label" for="rs">Leverancier</label><input id="rs" v-model="r.supplier" class="input"></div>
      <div><label class="label" for="rb">Partijnummer</label><input id="rb" v-model="r.batch" class="input num"></div>
      <div><label class="label" for="rt">Houdbaar tot (THT)</label><input id="rt" v-model="r.bestBefore" type="date" class="input"></div>
      <div><button class="btn btn-secondary w-full" :disabled="busy">{{ busy ? 'Boeken…' : 'Boek ontvangst' }}</button></div>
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
      <section v-if="data.moves.length" class="card p-4"><h2 class="font-heading font-semibold mb-1">Voorraadhistorie</h2><ul class="text-sm divide-y divide-line"><li v-for="m in data.moves" :key="m.id" class="py-2"><div class="flex justify-between gap-2"><span><b>{{ m.name }}</b> <span class="text-mute">{{ m.type.toLowerCase() }}</span></span><span class="num" :class="m.qty < 0 ? 'text-bad' : 'text-leaf-700'">{{ m.qty > 0 ? '+' : '' }}{{ m.qty }} → {{ m.stockAfter }}</span></div><div class="text-xs text-mute">{{ fmtTime(m.at) }}<span v-if="m.user"> · {{ m.user }}</span><span v-if="m.country"> · {{ m.country }}</span><span v-if="m.supplier"> · {{ m.supplier }}</span><span v-if="m.batch"> · partij {{ m.batch }}</span><span v-if="m.bestBefore"> · THT {{ m.bestBefore }}</span><span v-if="m.note"> · {{ m.note }}</span></div></li></ul></section>
    </template>
  </div>
</template>
<script setup lang="ts">
const { data, refresh } = await useFetch<any>('/api/stock', { key: 'stock' })
usePolling(refresh, 8000)
const open = ref(false), busy = ref(false), r = reactive({ productId: '' as number | '', qty: 10, country: '', supplier: '', batch: '', bestBefore: '' }); const { show } = useToast()
function pick() { const p = data.value?.products.find((x: any) => x.id === r.productId); if (p) { r.country = p.origin === 'IMPORT' ? p.country : 'Nederland'; r.supplier = p.supplier || '' } }
async function book() { busy.value = true; try { await api('/api/stock/receipt', { ...r, note: 'Ontvangst geboekt' }); show('Ontvangst geboekt'); Object.assign(r, { productId: '', qty: 10, country: '', supplier: '', batch: '', bestBefore: '' }); open.value = false; await refresh() } catch (e: any) { show(e.message, 'err') } finally { busy.value = false } }
</script>
