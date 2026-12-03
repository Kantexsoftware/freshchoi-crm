<template>
  <div class="space-y-5">
    <div class="flex flex-wrap items-end justify-between gap-3"><div><h1 class="text-2xl sm:text-3xl font-bold">Producten</h1><p class="text-mute">Herkomst staat overal zichtbaar – ook in de pick-app.</p></div>
      <button class="btn btn-primary" @click="edit(null)"><AppIcon name="plus" :size="20" />Nieuw product</button></div>
    <form v-if="f" class="card p-4 grid sm:grid-cols-2 lg:grid-cols-3 gap-3" @submit.prevent="save">
      <h2 class="font-heading font-semibold sm:col-span-2 lg:col-span-3">{{ f.id ? 'Product wijzigen' : 'Nieuw product' }}</h2>
      <div><label class="label" for="n">Naam</label><input id="n" v-model="f.name" class="input" required></div>
      <div class="lg:col-span-2"><label class="label" for="sy">Synoniemen (komma-gescheiden)</label><input id="sy" v-model="f.synonyms" class="input" placeholder="choisam, choi sam"></div>
      <div><label class="label" for="o">Herkomst</label><select id="o" v-model="f.origin" class="input"><option value="EIGEN">Eigen productie</option><option value="IMPORT">Import</option></select></div>
      <div><label class="label" for="co">Land {{ f.origin === 'EIGEN' ? '(Nederland)' : '' }}</label><input id="co" v-model="f.country" class="input" :disabled="f.origin === 'EIGEN'"></div>
      <div><label class="label" for="u">Eenheid</label><input id="u" v-model="f.unit" class="input"></div>
      <div><label class="label" for="pr">Prijs per eenheid (€ excl.)</label><input id="pr" v-model.number="f.price" type="number" step="0.01" min="0" inputmode="decimal" class="input"></div>
      <div><label class="label" for="bc">Barcode</label><input id="bc" v-model="f.barcode" class="input num" :disabled="!!f.id" required></div>
      <div><label class="label" for="lo">Locatie</label><input id="lo" v-model="f.location" class="input" placeholder="K-02-04"></div>
      <div><label class="label" for="ms">Minimale voorraad</label><input id="ms" v-model.number="f.minStock" type="number" min="0" class="input"></div>
      <p v-if="err" class="text-bad sm:col-span-2 lg:col-span-3" role="alert">{{ err }}</p>
      <div class="sm:col-span-2 lg:col-span-3 flex gap-2"><button class="btn btn-secondary">Opslaan</button><button type="button" class="btn btn-ghost" @click="f = null">Annuleren</button></div>
    </form>
    <Skel v-if="!list" />
    <template v-else>
      <div class="card hidden md:block overflow-hidden"><table class="tbl"><thead><tr><th>Product</th><th>Herkomst</th><th>Eenheid</th><th class="text-right">Prijs</th><th>Locatie</th><th>Barcode</th><th class="text-right">Voorraad</th><th /></tr></thead>
        <tbody><tr v-for="p in list" :key="p.id"><td class="font-semibold">{{ p.name }}<div class="text-xs text-mute font-normal max-w-xs truncate">{{ p.synonyms }}</div></td><td><OriginBadge :origin="p.origin" :country="p.country" /></td><td>{{ p.unit }}</td><td class="text-right num">{{ eur(p.price) }}</td><td class="num">{{ p.location }}</td><td class="num text-sm">{{ p.barcode }}</td><td class="text-right num">{{ p.stock }}</td><td><button class="btn btn-ghost btn-sm" @click="edit(p)">Wijzig</button></td></tr></tbody></table></div>
      <ul class="md:hidden space-y-3"><li v-for="p in list" :key="p.id" class="card p-4 space-y-1.5">
        <div class="flex justify-between gap-2"><b>{{ p.name }}</b><span class="num font-semibold">{{ eur(p.price) }}</span></div>
        <OriginBadge :origin="p.origin" :country="p.country" />
        <div class="text-sm text-mute">{{ p.unit }} · {{ p.location }} · voorraad {{ p.stock }}</div><div class="text-xs text-mute num">{{ p.barcode }}</div>
        <button class="btn btn-ghost btn-sm" @click="edit(p)">Wijzig</button></li></ul>
    </template>
  </div>
</template>
<script setup lang="ts">
const { data: list, refresh } = await useFetch<any[]>('/api/products', { key: 'prods' })
const f = ref<any>(null), err = ref(''); const { show } = useToast()
function edit(p: any) { err.value = ''; f.value = p ? { ...p } : { name: '', synonyms: '', origin: 'EIGEN', country: 'Nederland', unit: 'doos (5 kg)', price: 0, barcode: '', location: '', minStock: 10 }; window.scrollTo({ top: 0, behavior: 'smooth' }) }
async function save() { err.value = ''; try { await api(f.value.id ? `/api/products/${f.value.id}` : '/api/products', f.value, f.value.id ? 'PUT' : 'POST'); show('Product opgeslagen'); f.value = null; await refresh() } catch (e: any) { err.value = e.message } }
</script>
