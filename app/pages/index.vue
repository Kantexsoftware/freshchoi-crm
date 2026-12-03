<template>
  <div class="space-y-5">
    <div class="flex flex-wrap items-end justify-between gap-2">
      <div><h1 class="text-2xl sm:text-3xl font-bold">Overzicht</h1><p class="text-mute">Leverdag {{ dagLang(dag) }}</p></div>
      <NuxtLink to="/orders/new" class="btn btn-primary"><AppIcon name="plus" :size="20" />Nieuwe order</NuxtLink>
    </div>
    <DayChips />
    <Skel v-if="!data" :rows="3" />
    <template v-else>
      <div class="grid grid-cols-2 gap-3 md:[grid-template-columns:repeat(auto-fit,minmax(220px,1fr))]">
        <Kpi label="Orders" :value="data.kpi.orders" :sub="`${data.kpi.colli} colli`" />
        <Kpi label="Nog bevestigen" :value="data.kpi.nogBevestigen" :tone="data.kpi.nogBevestigen ? 'text-brand-dark' : 'text-mute'" />
        <Kpi label="Wordt gepickt" :value="data.kpi.wordtGepickt" :tone="data.kpi.wordtGepickt ? 'text-[#9A6A00]' : 'text-mute'" />
        <Kpi label="Gereed" :value="data.kpi.gereed" :sub="`${data.kpi.bonTeMaken} nog zonder bon`" tone="text-leaf-700" />
      </div>
      <div class="grid lg:grid-cols-3 gap-5 items-start">
        <section class="card p-4 lg:col-span-2" aria-labelledby="att">
          <h2 id="att" class="font-heading font-semibold text-lg flex items-center gap-2"><AppIcon name="alert" :size="20" class="text-brand" />Vraag aandacht <span class="badge !bg-brand-50 !text-brand-dark">{{ data.attention.length }}</span></h2>
          <p v-if="!data.attention.length" class="text-mute mt-3">Niets om op te letten. Fijne dag!</p>
          <ul class="mt-3 divide-y divide-line">
            <li v-for="(a, i) in data.attention" :key="i">
              <NuxtLink :to="a.link" class="flex items-start gap-3 py-3 min-h-14 hover:bg-leaf-50 -mx-2 px-2 rounded-lg">
                <span class="mt-1 w-2.5 h-2.5 rounded-full shrink-0" :class="a.kind === 'voorraad' || a.kind === 'tekort' ? 'bg-bad' : 'bg-brand'" />
                <span class="min-w-0"><span class="block font-semibold">{{ a.title }}</span><span class="block text-sm text-mute">{{ a.detail }}</span></span>
                <AppIcon name="back" :size="18" class="ml-auto rotate-180 text-mute shrink-0 mt-1" />
              </NuxtLink>
            </li>
          </ul>
        </section>
        <section class="card p-4" aria-labelledby="st">
          <h2 id="st" class="font-heading font-semibold text-lg">Orders per status</h2>
          <ul class="mt-3 space-y-2">
            <li v-for="s in STATUSES" :key="s" class="flex items-center justify-between min-h-9"><StatusBadge :status="s" /><span class="font-heading font-bold text-xl num">{{ data.byStatus[s] || 0 }}</span></li>
          </ul>
        </section>
      </div>
      <section aria-label="Snelkoppelingen" class="grid grid-cols-1 min-[480px]:grid-cols-2 lg:grid-cols-4 gap-3">
        <NuxtLink v-for="q in quick" :key="q.to" :to="q.to" class="card p-4 flex items-center gap-3 min-h-16 font-medium hover:border-brand">
          <span class="grid place-items-center w-10 h-10 rounded-xl bg-leaf-50 text-leaf shrink-0"><AppIcon :name="q.icon" :size="20" /></span>
          <span>{{ q.label }}</span>
        </NuxtLink>
      </section>
    </template>
  </div>
</template>
<script setup lang="ts">
const dag = useDag()
const { data, refresh } = await useFetch<any>('/api/dashboard', { key: 'dash', query: { dag }, watch: [dag] })
usePolling(refresh)
const quick = [
  { to: '/inbox', label: 'Inbox', icon: 'inbox' }, { to: '/orders', label: 'Orders', icon: 'orders' },
  { to: '/pick', label: 'Pick-app', icon: 'pick' }, { to: '/facturatie', label: 'Facturatie', icon: 'bon' }
]
</script>
