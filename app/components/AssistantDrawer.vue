<script setup lang="ts">
const open = ref(false), route = useRoute(), me = useMe()
const hidden = computed(() => route.path === '/assistent' || route.path.startsWith('/pick') || !me.value)
onMounted(() => window.addEventListener('keydown', (e) => { if (e.key === 'Escape') open.value = false }))
</script>
<template>
  <div v-if="!hidden" class="no-print">
    <button type="button" class="fixed z-40 right-4 bottom-24 md:bottom-6 min-h-14 min-w-14 rounded-full bg-leaf text-white shadow-lg flex items-center justify-center" aria-label="AI-assistent openen" :aria-expanded="open" @click="open = !open"><AiOrb :size="32" /></button>
    <div v-if="open" class="fixed z-50 inset-0 md:inset-auto md:right-4 md:bottom-24 md:w-[420px] md:h-[600px] md:max-h-[80dvh] bg-[#fafaf7] md:rounded-[14px] shadow-2xl border border-line flex flex-col" role="dialog" aria-label="AI-assistent">
      <div class="flex items-center justify-between px-3 py-2 bg-leaf text-white md:rounded-t-[14px]"><span class="font-heading font-semibold">AI-assistent</span><button type="button" class="min-h-11 min-w-11" aria-label="Sluiten" @click="open = false">✕</button></div>
      <AssistantChat class="flex-1 min-h-0" />
    </div>
  </div>
</template>
