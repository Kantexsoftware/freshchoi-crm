<template>
  <span class="badge" :style="s">{{ label }}<template v-if="progress && status === 'WORDT_GEPICKT'"> ({{ progress.done }}/{{ progress.total }})</template></span>
</template>
<script setup lang="ts">
const props = defineProps<{ status: string; progress?: { done: number; total: number } }>()
const label = computed(() => STATUS_LABEL[props.status] ?? props.status)
const S: Record<string, string> = {
  NOG_BEVESTIGEN: 'background:#FEF1E6;color:#9A4308;border:1px solid #F8C9A1',
  BEVESTIGD: 'background:#fff;color:#386B3A;border:1px solid #9FC78D',
  WORDT_GEPICKT: 'background:#FFF4D6;color:#7A5200;border:1px solid #F5D27A',
  GECONTROLEERD: 'background:#EEF5EA;color:#2F5A31;border:1px solid #70A068',
  BON_AANGEMAAKT: 'background:#386B3A;color:#fff;border:1px solid #386B3A'
}
const s = computed(() => S[props.status] || '')
</script>
