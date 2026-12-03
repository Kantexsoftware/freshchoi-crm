<template>
  <div v-if="o" class="grid gap-5 xl:grid-cols-2 items-start [&>*:first-child]:xl:col-span-2">
    <NuxtLink to="/orders" class="btn btn-ghost btn-sm"><AppIcon name="back" :size="18" />Orders</NuxtLink>
    <div class="flex flex-wrap items-start justify-between gap-3">
      <div><h1 class="text-2xl sm:text-3xl font-bold">VO-{{ o.number }}</h1>
        <p class="text-mute">{{ o.customer?.name || 'Onbekende klant' }} · {{ CHANNEL_LABEL[o.channel] }} · leverdag {{ dagLang(o.deliveryDate) }}</p></div>
      <StatusBadge :status="o.status" :progress="o.progress" />
    </div>
    <form v-if="editable" class="card p-3 flex flex-wrap items-end gap-2" @submit.prevent="act({ op: 'date', deliveryDate: newDate })"><div><label class="label" for="nd">Leverdag wijzigen</label><input id="nd" v-model="newDate" type="date" class="input" required></div><button class="btn btn-ghost">Opslaan</button></form>
    <div class="flex flex-wrap gap-2" v-if="o.status === 'NOG_BEVESTIGEN'">
      <button class="btn btn-primary" :disabled="busy" @click="confirm"><AppIcon name="check" :size="20" />Bevestig order</button>
      <button class="btn btn-ghost" :disabled="busy" @click="ask">Vraag na bij klant</button>
    </div>
    <div v-if="o.status === 'NOG_BEVESTIGEN' && !o.customerId" class="card p-4 flex gap-2 items-end"><div class="flex-1"><label class="label" for="cc">Klant koppelen</label><select id="cc" v-model="cust" class="input"><option value="">Kies klant…</option><option v-for="c in customers" :key="c.id" :value="c.id">{{ c.name }}</option></select></div><button class="btn btn-ghost" @click="act({ op: 'customer', customerId: cust })">Koppel</button></div>
    <section class="card p-4">
      <h2 class="font-heading font-semibold text-lg mb-1">Regels – besteld vs gepickt</h2>
      <ul class="divide-y divide-line">
        <li v-for="l in o.lines" :key="l.id" class="py-3 space-y-2">
          <div class="flex flex-wrap items-center gap-x-3 gap-y-1">
            <span class="font-medium flex-1 min-w-[10rem]">{{ l.product.name }}<span class="block text-sm text-mute font-normal">{{ l.product.unit }} · {{ l.product.location }}</span></span>
            <OriginBadge :origin="l.product.origin" :country="l.product.country" />
          </div>
          <div class="flex flex-wrap items-center gap-3">
            <div class="num text-lg"><span class="text-mute text-sm">besteld</span> <b>{{ l.qty }}</b></div>
            <div class="num text-lg"><span class="text-mute text-sm">gepickt</span> <b :class="l.state === 'TEKORT' ? 'text-bad' : l.state === 'GEPAKT' ? 'text-leaf-700' : 'text-mute'">{{ l.state === 'OPEN' || l.state === 'GESCAND' ? '–' : l.picked }}</b></div>
            <span v-if="l.state === 'TEKORT'" class="badge !bg-red-50 !text-bad border border-red-200">Tekort {{ l.qty - l.picked }}</span>
            <span v-if="l.uncertain" class="badge !bg-brand-50 !text-brand-dark">Controleer aantal</span>
            <div v-if="editable" class="flex gap-2 ml-auto items-center">
              <select class="input !w-40 !min-h-11" :aria-label="'Product wijzigen ' + l.product.name" :value="l.productId" @change="(ev: Event) => act({ op: 'product', lineId: l.id, productId: +(ev.target as HTMLSelectElement).value })"><option v-for="p in products" :key="p.id" :value="p.id">{{ p.name }}</option></select>
              <input v-model.number="edit[l.id]" type="number" min="1" inputmode="numeric" class="input !w-20 !min-h-11" :placeholder="String(l.qty)" :aria-label="'Nieuw aantal ' + l.product.name">
              <button class="btn btn-ghost btn-sm" @click="act({ op: 'update', lineId: l.id, qty: edit[l.id] || l.qty })">Opslaan</button>
              <button class="btn btn-danger btn-sm" :aria-label="'Verwijder ' + l.product.name" @click="act({ op: 'delete', lineId: l.id })"><AppIcon name="x" :size="18" /></button>
            </div>
          </div>
          <p v-if="l.hint" class="text-xs text-brand-dark font-medium">⚠ {{ l.hint }}</p>
        </li>
      </ul>
      <form v-if="editable" class="mt-3 flex flex-wrap gap-2 items-end" @submit.prevent="act({ op: 'add', productId: add.productId, qty: add.qty }).then(() => (add.productId = ''))">
        <div class="flex-1 min-w-[10rem]"><label class="label" for="ap">Regel toevoegen</label><select id="ap" v-model="add.productId" class="input"><option value="">Kies product…</option><option v-for="p in products" :key="p.id" :value="p.id">{{ p.name }}</option></select></div>
        <div class="w-24"><label class="label" for="aq">Aantal</label><input id="aq" v-model.number="add.qty" type="number" min="1" class="input"></div>
        <button class="btn btn-secondary">Toevoegen</button>
      </form>
      <p v-if="!editable && !['GEANNULEERD'].includes(o.status)" class="text-sm text-mute mt-2">Regels zijn vergrendeld zodra het picken is gestart.</p>
      <p class="text-right mt-3 text-mute text-sm">Waarde {{ o.status === 'GECONTROLEERD' || o.status === 'BON_AANGEMAAKT' ? 'gepickt' : 'besteld' }} excl. btw: <b class="text-ink num">{{ eur(o.total) }}</b></p>
    </section>
    <section class="card p-4" v-if="o.invoice || o.status === 'GECONTROLEERD'">
      <h2 class="font-heading font-semibold text-lg">Bon / WeFact</h2>
      <p v-if="o.invoice" class="mt-1">Bon <b>{{ o.invoice.number }}</b> · WeFact-id <b>{{ o.invoice.wefactId }}</b> · <span class="badge !bg-brand-50 !text-brand-dark">{{ o.invoice.syncStatus }}</span></p>
      <button v-else class="btn btn-primary mt-2" :disabled="busy" @click="bon">Maak bon in WeFact</button>
    </section>
    <section class="card p-4" aria-labelledby="tl">
      <h2 id="tl" class="font-heading font-semibold text-lg mb-2">Logboek <span class="text-sm text-mute font-normal">(alle gebeurtenissen)</span></h2>
      <ol class="relative border-l-2 border-leaf-300 ml-2 space-y-3">
        <li v-for="e in o.events" :key="e.id" class="pl-4 relative">
          <span class="absolute -left-[7px] top-1.5 w-3 h-3 rounded-full" :class="e.kind === 'FOUT' ? 'bg-bad' : 'bg-leaf-500'" />
          <div class="text-sm" :class="e.kind === 'FOUT' ? 'text-bad font-medium' : ''">{{ e.text }}</div><div class="text-xs text-mute">{{ fmtTime(e.at) }}<span v-if="e.actor"> · {{ e.actor }}</span><span v-else> · systeem</span></div>
        </li>
      </ol>
    </section>
    <section v-if="o.messages.length" class="card p-4"><h2 class="font-heading font-semibold text-lg mb-2">Oorspronkelijk bericht</h2>
      <blockquote class="rounded-xl bg-leaf-50 px-3 py-2 whitespace-pre-line text-[15px]">{{ o.messages[0].body }}</blockquote></section>
  </div>
  <Skel v-else />
</template>
<script setup lang="ts">
const id = useRoute().params.id
const { data: o, refresh } = await useFetch<any>(`/api/orders/${id}`, { key: `order-${id}` })
const { data: customers } = await useFetch<any[]>('/api/customers', { key: 'custs' })
const { data: products } = await useFetch<any[]>('/api/products', { key: 'prods' })
const { show } = useToast()
const newDate = ref(o.value?.deliveryDate || ''), busy = ref(false), cust = ref(''), edit = reactive<Record<number, number>>({}), add = reactive({ productId: '', qty: 1 })
const editable = computed(() => o.value && ['NOG_BEVESTIGEN', 'BEVESTIGD'].includes(o.value.status))
usePolling(refresh)
async function go(fn: () => Promise<any>, msg?: string) { busy.value = true; try { await fn(); if (msg) show(msg); await refresh() } catch (e: any) { show(e.message, 'err') } finally { busy.value = false } }
const act = (b: any) => go(() => api(`/api/orders/${id}/lines`, b), 'Order bijgewerkt')
const confirm = () => go(() => api(`/api/orders/${id}/confirm`), 'Order bevestigd')
const ask = () => go(() => api(`/api/orders/${id}/ask`), 'Vraag aan klant klaargezet (gesimuleerd verzonden)')
const bon = () => go(() => api('/api/invoices', { orderId: +id }), 'Bon aangemaakt (gesimuleerd WeFact)')
</script>
