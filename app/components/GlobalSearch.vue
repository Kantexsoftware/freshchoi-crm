<template>
  <div class="no-print md:absolute md:left-1/2 md:-translate-x-1/2 md:w-[30vw] xl:w-[560px] md:top-1.5">
    <button class="btn !bg-white/15 !text-white border border-white/30 !min-h-11 !min-w-11 md:w-full md:!justify-start" aria-label="Zoeken (Ctrl/⌘ K)" @click="open = true"><AppIcon name="search" :size="20" /><span class="hidden md:inline text-sm text-white/80 font-normal">Zoek klant, product of order…</span><kbd class="hidden md:inline ml-auto text-xs opacity-70">⌘K</kbd></button>
    <Teleport to="body"><div v-if="open" class="fixed inset-0 z-50 bg-black/50 p-3 sm:pt-20" role="dialog" aria-modal="true" aria-label="Zoeken" @click.self="open = false">
      <div class="bg-white rounded-2xl max-w-xl mx-auto p-3 shadow-xl max-h-[85dvh] overflow-y-auto">
        <input ref="inp" v-model="q" class="input" type="search" placeholder="Zoek klant, product, order (VO-1042), bericht…" aria-label="Zoeken" @keydown.esc="open = false">
        <p v-if="q.length > 1 && busy" class="p-3 text-mute">Zoeken…</p>
        <p v-else-if="q.length > 1 && !total" class="p-3 text-mute">Niets gevonden.</p>
        <div v-for="g in groups" :key="g.t" v-show="g.rows.length" class="mt-2"><h3 class="text-xs uppercase tracking-wide text-mute px-2">{{ g.t }}</h3>
          <NuxtLink v-for="r in g.rows" :key="g.t + r.id" :to="g.href(r)" class="flex flex-col px-3 min-h-12 justify-center rounded-xl hover:bg-leaf-50" @click="open = false"><span class="font-medium">{{ r.name }}</span><span class="text-sm text-mute truncate">{{ r.sub }}</span></NuxtLink></div>
      </div></div></Teleport>
  </div>
</template>
<script setup lang="ts">
const open = ref(false), q = ref(''), res = ref<any>(null), busy = ref(false), inp = ref<HTMLInputElement>()
const role = useRole(); const k = (e: KeyboardEvent) => { if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 'k') { e.preventDefault(); open.value = true } }
onMounted(() => window.addEventListener('keydown', k)); onBeforeUnmount(() => window.removeEventListener('keydown', k))
watch(open, v => { if (v) nextTick(() => inp.value?.focus()); else { q.value = ''; res.value = null } })
let t: any; watch(q, v => { clearTimeout(t); if (v.trim().length < 2) { res.value = null; return } busy.value = true; t = setTimeout(async () => { try { res.value = await $fetch('/api/search', { query: { q: v } }) } catch { res.value = null } finally { busy.value = false } }, 250) })
const mag = computed(() => role.value === 'MAGAZIJN')
const groups = computed(() => res.value ? [{ t: 'Orders', rows: res.value.orders, href: (r: any) => `/orders/${r.id}` }, ...(mag.value ? [] : [{ t: 'Klanten', rows: res.value.customers, href: (r: any) => `/klanten/${r.id}` }]), { t: 'Producten', rows: res.value.products, href: (r: any) => (mag.value ? '/voorraad' : `/producten/${r.id}`) }, ...(mag.value ? [] : [{ t: 'Berichten', rows: res.value.messages, href: (r: any) => (r.customerId ? `/service/${r.customerId}` : '/inbox') }])] : [])
const total = computed(() => groups.value.reduce((s, g) => s + g.rows.length, 0))
</script>
