<template>
  <div class="min-h-dvh bg-[#FAFAF7]">
    <header class="sticky top-0 z-40 bg-leaf text-white" style="padding-top:env(safe-area-inset-top)">
      <div class="flex items-center gap-3 px-4 sm:px-6 lg:px-8 min-h-14"><Logo :size="24" /><span class="text-sm text-white/80 font-medium">Klantportaal</span><div class="flex-1" /><span v-if="me" class="hidden sm:inline text-sm text-white/80">{{ me.name }}</span><button type="button" class="btn btn-sm !bg-white/15 !text-white" @click="logout()">Uitloggen</button></div>
    </header>
    <main class="px-4 sm:px-6 lg:px-8 py-5 pb-28 sm:pb-10"><slot /></main>
    <nav class="sm:hidden fixed bottom-0 inset-x-0 z-40 bg-white border-t border-line safe-b grid grid-cols-2" aria-label="Portaalmenu">
      <NuxtLink to="/portaal" class="flex flex-col items-center justify-center min-h-16 text-sm font-medium" :class="route.path === '/portaal' && !route.query.t ? 'text-brand-dark' : 'text-mute'">Bestellen</NuxtLink>
      <NuxtLink to="/portaal?t=orders" class="flex flex-col items-center justify-center min-h-16 text-sm font-medium" :class="route.query.t === 'orders' || route.path !== '/portaal' ? 'text-brand-dark' : 'text-mute'">Mijn bestellingen</NuxtLink>
    </nav>
  </div>
</template>
<script setup lang="ts">
const route = useRoute(), me = useMe()
</script>
