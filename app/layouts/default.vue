<template>
  <div class="min-h-dvh bg-white">
    <header class="sticky top-0 z-40 bg-leaf text-white no-print" style="padding-top:env(safe-area-inset-top)">
      <div class="flex items-center gap-3 px-4 sm:px-6 lg:px-8 min-h-14 max-w-[1500px] mx-auto">
        <NuxtLink to="/" aria-label="Freshchoi OS start" class="flex items-baseline gap-2 min-h-11 items-center"><Logo :size="26" /><span class="hidden sm:inline text-xs uppercase tracking-widest text-white/70">OS</span></NuxtLink>
        <span class="hidden md:inline badge !bg-white/15 !text-white">Demo · fictieve data</span>
        <div class="flex-1" />
        <label class="sr-only" for="roleSel">Rol</label>
        <select id="roleSel" :value="role" class="rounded-lg bg-white/15 text-white border border-white/30 px-3 min-h-11 text-sm font-medium max-w-[11rem]" @change="switchRole(($event.target as HTMLSelectElement).value)">
          <option v-for="(l, k) in ROLE_LABEL" :key="k" :value="k" class="text-ink">{{ l }}</option>
        </select>
      </div>
    </header>
    <div class="flex max-w-[1500px] mx-auto">
      <nav class="hidden md:block w-60 shrink-0 sticky top-14 self-start h-[calc(100dvh-3.5rem)] border-r border-line p-3 overflow-y-auto no-print" aria-label="Hoofdmenu">
        <NuxtLink v-for="i in items" :key="i.to" :to="i.to" class="flex items-center gap-3 px-3 min-h-11 rounded-xl font-medium text-ink hover:bg-leaf-50" active-class="" :class="isActive(i.to) ? '!bg-brand-50 !text-brand-dark' : ''">
          <AppIcon :name="i.icon" :size="20" />{{ i.label }}
          <span v-if="i.to === '/inbox' && inboxCount" class="ml-auto badge !bg-brand !text-ink">{{ inboxCount }}</span>
        </NuxtLink>
        <p class="text-xs text-mute px-3 mt-6">Alle data in deze demo is fictief.</p>
      </nav>
      <main class="flex-1 min-w-0 px-4 sm:px-6 lg:px-8 py-5 pb-28 md:pb-10"><slot /></main>
    </div>
    <nav class="md:hidden fixed bottom-0 inset-x-0 z-40 bg-white border-t border-line grid no-print safe-b" :style="{ gridTemplateColumns: `repeat(${bottom.length}, 1fr)` }" aria-label="Hoofdmenu mobiel">
      <NuxtLink v-for="i in bottom" :key="i.to" :to="i.to" class="relative flex flex-col items-center justify-center gap-0.5 min-h-16 text-xs font-medium" :class="isActive(i.to) ? 'text-brand-dark' : 'text-mute'">
        <AppIcon :name="i.icon" :size="24" />{{ i.label }}
        <span v-if="i.to === '/inbox' && inboxCount" class="absolute top-1.5 left-1/2 ml-2 min-w-5 h-5 px-1 rounded-full bg-brand text-ink font-bold text-[11px] grid place-items-center">{{ inboxCount }}</span>
      </NuxtLink>
    </nav>
  </div>
</template>
<script setup lang="ts">
const role = useRole(); const route = useRoute()
const { items, bottom } = useNav()
const { data, refresh } = await useFetch<any>('/api/dashboard', { key: 'navcount' })
const inboxCount = computed(() => data.value?.inbox || 0)
usePolling(refresh, 8000)
const isActive = (to: string) => to === '/' ? route.path === '/' : route.path === to || route.path.startsWith(to + '/')
function switchRole(r: string) { role.value = r as any; navigateTo(roleHome(r)) }
</script>
