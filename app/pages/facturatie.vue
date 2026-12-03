<template>
  <div class="space-y-5">
    <div><h1 class="text-2xl sm:text-3xl font-bold">Facturatie</h1><p class="text-mute">De bon volgt de pallet: gepickte aantallen × prijs. WeFact-koppeling is gesimuleerd in de demo.</p></div>
    <Skel v-if="!data" />
    <template v-else>
      <section aria-labelledby="rd">
        <h2 id="rd" class="font-heading font-semibold text-lg mb-2">Klaar voor bon <span class="badge !bg-brand-50 !text-brand-dark">{{ data.ready.length }}</span></h2>
        <p v-if="!data.ready.length" class="card p-5 text-mute">Geen gecontroleerde orders zonder bon.</p>
        <div class="grid gap-4 xl:grid-cols-2">
          <article v-for="r in data.ready" :key="r.id" class="card p-4 space-y-3">
            <header class="flex flex-wrap justify-between gap-2"><div><NuxtLink :to="`/orders/${r.id}`" class="font-heading font-semibold text-lg text-leaf-700 inline-flex items-center min-h-11">VO-{{ r.number }}</NuxtLink><div class="text-sm text-mute">{{ r.customer }} · {{ dagLang(r.deliveryDate) }}</div></div><span v-if="r.short" class="badge !bg-red-50 !text-bad border border-red-200 self-start">met tekort</span></header>
            <table class="w-full text-sm"><thead><tr class="text-left text-mute"><th class="font-medium pb-1">Product</th><th class="text-right font-medium">Besteld</th><th class="text-right font-medium">Gepickt</th><th class="text-right font-medium">Bedrag</th></tr></thead>
              <tbody><tr v-for="l in r.lines" :key="l.name" class="border-t border-line"><td class="py-1.5 pr-2">{{ l.name }}</td><td class="text-right num">{{ l.ordered }}</td><td class="text-right num font-semibold" :class="l.picked < l.ordered ? 'text-bad' : ''">{{ l.picked }}</td><td class="text-right num">{{ eur(l.picked * l.price) }}</td></tr></tbody></table>
            <dl class="text-sm grid grid-cols-[1fr_auto] gap-x-4 gap-y-0.5 border-t border-line pt-2 num"><dt>Subtotaal excl. btw</dt><dd class="text-right">{{ eur(r.excl) }}</dd><dt>Btw 9%</dt><dd class="text-right">{{ eur(r.btw) }}</dd><dt class="font-bold">Totaal incl. btw</dt><dd class="text-right font-bold">{{ eur(r.incl) }}</dd></dl>
            <button class="btn btn-primary w-full" :disabled="busy === r.id" @click="make(r.id)">Maak bon in WeFact</button>
          </article>
        </div>
      </section>
      <section aria-labelledby="bn">
        <h2 id="bn" class="font-heading font-semibold text-lg mb-2">Bonnen</h2>
        <div class="card hidden md:block overflow-hidden"><table class="tbl"><thead><tr><th>Bon</th><th>Order</th><th>Klant</th><th>Leverdag</th><th class="text-right">Excl.</th><th class="text-right">Incl. 9%</th><th>WeFact</th></tr></thead>
          <tbody><tr v-for="i in data.invoices" :key="i.id"><td class="font-semibold">{{ i.number }}</td><td><NuxtLink :to="`/orders/${i.orderId}`" class="text-leaf-700 hover:underline">VO-{{ i.orderNumber }}</NuxtLink></td><td>{{ i.customer }}</td><td>{{ dagLabel(i.deliveryDate) }}</td><td class="text-right num">{{ eur(i.excl) }}</td><td class="text-right num">{{ eur(i.incl) }}</td><td class="text-sm">{{ i.wefactId }} <span class="badge !bg-brand-50 !text-brand-dark">{{ i.syncStatus }}</span></td></tr></tbody></table></div>
        <ul class="md:hidden space-y-3"><li v-for="i in data.invoices" :key="i.id" class="card p-4">
          <div class="flex justify-between"><b>{{ i.number }}</b><span class="badge !bg-brand-50 !text-brand-dark">{{ i.syncStatus }}</span></div>
          <div class="text-sm">{{ i.customer }} · VO-{{ i.orderNumber }}</div><div class="text-sm text-mute">{{ i.wefactId }} · {{ dagLabel(i.deliveryDate) }}</div>
          <div class="mt-1 num text-sm">{{ eur(i.excl) }} excl. · <b>{{ eur(i.incl) }}</b> incl. btw</div></li></ul>
      </section>
    </template>
  </div>
</template>
<script setup lang="ts">
const { data, refresh } = await useFetch<any>('/api/invoices', { key: 'inv' })
usePolling(refresh)
const { show } = useToast(); const busy = ref(0)
async function make(id: number) { busy.value = id; try { await api('/api/invoices', { orderId: id }); show('Bon aangemaakt (gesimuleerd WeFact)'); await refresh() } catch (e: any) { show(e.message, 'err') } finally { busy.value = 0 } }
</script>
