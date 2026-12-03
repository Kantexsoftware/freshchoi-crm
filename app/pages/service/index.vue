<template>
  <div class="space-y-5">
    <div><h1 class="text-2xl sm:text-3xl font-bold">Klantenservice</h1><p class="text-mute">Per klant alle WhatsApp- en e-mailberichten in één gesprek – basis voor latere automatisering.</p></div>
    <Skel v-if="!data" />
    <ul class="grid gap-3 grid-cols-1 lg:grid-cols-2">
      <li v-for="t in data" :key="t.id" class="min-w-0"><NuxtLink :to="`/service/${t.id}`" class="card p-4 flex items-start gap-3 min-h-20">
        <span class="grid place-items-center w-11 h-11 rounded-full shrink-0 bg-leaf text-white font-heading font-bold">{{ t.name[0] }}</span>
        <span class="min-w-0 flex-1"><span class="flex items-center gap-2"><b class="truncate">{{ t.name }}</b><span v-if="t.pending" class="badge !bg-brand !text-white">nieuw</span></span>
          <span class="block text-sm text-mute truncate">{{ t.last }}</span><span class="block text-xs text-mute mt-0.5">{{ CHANNEL_LABEL[t.channel] }} · {{ t.count }} berichten · {{ fmtTime(t.lastAt) }}</span></span></NuxtLink></li>
    </ul>
  </div>
</template>
<script setup lang="ts">
const { data, refresh } = await useFetch<any[]>('/api/service', { key: 'svc' })
usePolling(refresh)
</script>
