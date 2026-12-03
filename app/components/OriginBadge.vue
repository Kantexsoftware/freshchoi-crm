<template>
  <span class="badge" :class="[big ? '!text-base !px-3 !py-1.5' : '', strong ? 'pick-badge' : '']" :style="strong ? (origin === 'EIGEN' ? 'background:#386B3A;color:#fff;border:2px solid #386B3A' : 'background:#F57B20;color:#fff;font-weight:700;border:2px solid #D9640F') : origin === 'EIGEN' ? 'background:#EEF5EA;color:#2F5A31;border:1px solid #70A068' : 'background:#FEF1E6;color:#9A4308;border:1px solid #F5A869'">
    <AppIcon :name="origin === 'EIGEN' ? 'leaf' : 'globe'" :size="big ? 20 : 14" />{{ originLabel(origin, country) }}
  </span>
</template>
<script setup lang="ts">
const props = defineProps<{ origin: string; country: string; big?: boolean; strong?: boolean }>()
</script>
