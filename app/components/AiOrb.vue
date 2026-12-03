<script setup lang="ts">
// Orb-loader: eigen CSS-implementatie (geen externe code), geïnspireerd op de bekende "AI orb"-animaties. Respecteert prefers-reduced-motion.
defineProps<{ size?: number }>()
</script>
<template>
  <span class="orb" :style="{ '--s': (size || 28) + 'px' }" role="status" aria-label="AI denkt mee…"><i /><i /><i /></span>
</template>
<style scoped>
.orb { position: relative; display: inline-block; width: var(--s); height: var(--s); border-radius: 50%; overflow: hidden; background: radial-gradient(circle at 30% 30%, #fff3e6, #F57B20 55%, #386B3A); box-shadow: 0 0 12px rgba(245,123,32,.45) }
.orb i { position: absolute; inset: -30%; border-radius: 45%; background: radial-gradient(circle at 50% 40%, rgba(255,255,255,.55), transparent 55%); animation: orb-spin 3.2s linear infinite }
.orb i:nth-child(2) { background: radial-gradient(circle at 60% 60%, rgba(56,107,58,.7), transparent 55%); animation-duration: 4.6s; animation-direction: reverse }
.orb i:nth-child(3) { background: radial-gradient(circle at 40% 70%, rgba(245,176,32,.7), transparent 50%); animation-duration: 6s }
@keyframes orb-spin { to { transform: rotate(360deg) } }
@media (prefers-reduced-motion: reduce) { .orb i { animation: none } .orb { animation: none } }
</style>
