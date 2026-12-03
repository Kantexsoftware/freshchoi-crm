<template>
  <div>
    <h1 class="text-2xl font-bold mb-4">Meer</h1>
    <div class="grid gap-3 sm:grid-cols-2">
      <NuxtLink v-for="i in items.filter(i => !['/', '/inbox', '/orders', '/pick'].includes(i.to))" :key="i.to" :to="i.to" class="card p-4 flex items-center gap-3 min-h-16 font-medium"><AppIcon :name="i.icon" />{{ i.label }}</NuxtLink>
    </div>
  </div>
</template>
<script setup lang="ts">
const { items } = useNav()
</script>
