<template><span class="font-heading font-bold tracking-tight leading-none" :style="{ fontSize: size + 'px' }"><span class="text-white">fresh</span><span class="text-brand">choi</span></span></template>
<script setup lang="ts">
withDefaults(defineProps<{ size?: number }>(), { size: 26 })
</script>
