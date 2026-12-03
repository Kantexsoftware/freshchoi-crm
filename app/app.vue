<template>
  <NuxtLayout><NuxtPage /></NuxtLayout>
  <div aria-live="polite" class="fixed left-0 right-0 bottom-24 md:bottom-6 z-[60] flex justify-center px-4 pointer-events-none no-print">
    <div v-if="toast" class="pointer-events-auto max-w-md rounded-xl px-4 py-3 text-white font-medium shadow-lg" :class="toast.kind === 'ok' ? 'bg-leaf' : 'bg-bad'" role="status">{{ toast.msg }}</div>
  </div>
</template>
<script setup lang="ts">
const { toast } = useToast()
</script>
