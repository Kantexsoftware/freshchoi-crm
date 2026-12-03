<template>
  <form class="max-w-[720px] space-y-5" @submit.prevent="save">
    <NuxtLink to="/orders" class="btn btn-ghost btn-sm no-print"><AppIcon name="back" :size="18" />Orders</NuxtLink>
    <h1 class="text-2xl sm:text-3xl font-bold">Nieuwe order</h1>
    <div class="card p-4 grid sm:grid-cols-3 gap-4">
      <div class="sm:col-span-2"><label class="label" for="c">Klant</label>
        <select id="c" v-model="f.customerId" class="input" required><option value="">Kies klant…</option><option v-for="c in customers" :key="c.id" :value="c.id">{{ c.name }}</option></select></div>
      <div><label class="label" for="d">Leverdag</label><input id="d" v-model="f.deliveryDate" type="date" class="input" required></div>
      <div><label class="label" for="k">Kanaal</label><select id="k" v-model="f.channel" class="input"><option value="TELEFOON">Telefoon</option><option value="WHATSAPP">WhatsApp</option><option value="EMAIL">E-mail</option><option value="HANDMATIG">Handmatig</option></select></div>
    </div>
    <div class="card p-4 space-y-3">
      <h2 class="font-heading font-semibold">Regels</h2>
      <div v-for="(l, i) in f.lines" :key="i" class="flex gap-2 items-end">
        <div class="flex-1 min-w-0"><label v-if="i === 0" class="label" for="p0">Product</label><select :id="i === 0 ? 'p0' : undefined" v-model="l.productId" class="input" :aria-label="'Product regel ' + (Number(i) + 1)"><option value="">Kies product…</option><option v-for="p in products" :key="p.id" :value="p.id">{{ p.name }} · {{ p.origin === 'EIGEN' ? 'eigen' : p.country }}</option></select></div>
        <div class="w-24 shrink-0"><label v-if="i === 0" class="label" for="q0">Aantal</label><input :id="i === 0 ? 'q0' : undefined" v-model.number="l.qty" type="number" min="1" inputmode="numeric" class="input" :aria-label="'Aantal regel ' + (Number(i) + 1)"></div>
        <button type="button" class="btn btn-ghost !px-3" :aria-label="'Verwijder regel ' + (Number(i) + 1)" @click="f.lines.splice(i, 1)"><AppIcon name="x" :size="20" /></button>
      </div>
      <button type="button" class="btn btn-ghost btn-sm" @click="f.lines.push({ productId: '', qty: 1 })"><AppIcon name="plus" :size="18" />Regel toevoegen</button>
    </div>
    <p v-if="err" class="text-bad" role="alert">{{ err }}</p>
    <div class="flex gap-3"><button class="btn btn-primary" :disabled="busy">Order opslaan</button><NuxtLink to="/orders" class="btn btn-ghost">Annuleren</NuxtLink></div>
  </form>
</template>
<script setup lang="ts">
const dag = useDag()
const { data: customers } = await useFetch<any[]>('/api/customers', { key: 'custs' })
const { data: products } = await useFetch<any[]>('/api/products', { key: 'prods' })
const f = reactive<any>({ customerId: '', deliveryDate: dag.value, channel: 'TELEFOON', lines: [{ productId: '', qty: 1 }, { productId: '', qty: 1 }] })
const busy = ref(false), err = ref('')
async function save() { busy.value = true; err.value = ''
  try { const r = await api('/api/orders', f); await navigateTo(`/orders/${r.id}`) } catch (e: any) { err.value = e.message } finally { busy.value = false } }
</script>
