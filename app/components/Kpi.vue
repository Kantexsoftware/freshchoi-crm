<template>
  <div class="card p-4 min-w-0">
    <div class="text-sm text-mute font-medium truncate">{{ label }}</div>
    <div class="font-heading text-3xl font-bold mt-1 num" :class="tone">{{ value }}</div>
    <div v-if="sub" class="text-xs text-mute mt-0.5">{{ sub }}</div>
  </div>
</template>
<script setup lang="ts">
defineProps<{ label: string; value: string | number; sub?: string; tone?: string }>()
</script>
