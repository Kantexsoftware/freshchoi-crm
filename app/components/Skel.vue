<template><div class="space-y-3" aria-busy="true" aria-label="Laden…"><div v-for="i in rows" :key="i" class="skeleton h-16" /></div></template>
<script setup lang="ts">
withDefaults(defineProps<{ rows?: number }>(), { rows: 4 })
</script>
