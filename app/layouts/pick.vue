<template>
  <div class="min-h-dvh bg-white">
    <header class="sticky top-0 z-40 bg-leaf text-white" style="padding-top:env(safe-area-inset-top)">
      <div class="flex items-center gap-3 px-4 min-h-14 max-w-xl mx-auto">
        <Logo :size="24" /><span class="text-sm text-white/80 font-medium">Pick-app</span>
        <div class="flex-1" />
        <span class="badge !bg-white/15 !text-white">Demo</span>
      </div>
    </header>
    <main class="max-w-xl mx-auto px-4 py-4 pb-28"><slot /></main>
    <nav class="fixed bottom-0 inset-x-0 z-40 bg-white border-t border-line safe-b" aria-label="Pick-app menu">
      <div class="max-w-xl mx-auto grid grid-cols-3">
        <NuxtLink to="/pick" class="flex flex-col items-center justify-center gap-0.5 min-h-16 text-xs font-medium" :class="route.path.startsWith('/pick') ? 'text-brand-dark' : 'text-mute'"><AppIcon name="pick" :size="26" />Orders</NuxtLink>
        <NuxtLink to="/voorraad" class="flex flex-col items-center justify-center gap-0.5 min-h-16 text-xs font-medium text-mute"><AppIcon name="stock" :size="26" />Voorraad</NuxtLink>
        <button type="button" class="flex flex-col items-center justify-center gap-0.5 min-h-16 text-xs font-medium text-mute" @click="logout()"><AppIcon name="users" :size="26" />Uitloggen</button>
      </div>
    </nav>
  </div>
</template>
<script setup lang="ts">
const route = useRoute()
</script>
