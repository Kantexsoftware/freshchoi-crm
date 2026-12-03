<template>
  <div v-if="data" class="max-w-4xl space-y-4">
    <NuxtLink to="/service" class="btn btn-ghost btn-sm"><AppIcon name="back" :size="18" />Gesprekken</NuxtLink>
    <div><h1 class="text-2xl font-bold">{{ data.customer.name }}</h1><p class="text-mute text-sm">{{ data.customer.phone }} · {{ data.customer.email }}</p></div>
    <ol class="space-y-3">
      <li v-for="m in data.messages" :key="m.id" class="flex" :class="m.direction === 'OUT' ? 'justify-end' : ''">
        <div class="max-w-[85%] rounded-2xl px-3.5 py-2.5 border" :class="m.direction === 'OUT' ? 'bg-leaf-50 border-leaf-300' : 'bg-white border-line shadow-sm'">
          <div class="text-xs text-mute mb-0.5">{{ m.direction === 'OUT' ? 'Freshchoi' : data.customer.name }} · {{ CHANNEL_LABEL[m.channel] }} · {{ fmtTime(m.receivedAt) }}</div>
          <div class="whitespace-pre-line">{{ m.body }}</div>
          <NuxtLink v-if="m.order" :to="`/orders/${m.order.id}`" class="badge !bg-brand-50 !text-brand-dark mt-1.5 !min-h-11 inline-flex items-center px-3">VO-{{ m.order.number }}</NuxtLink>
          <p v-if="m.direction === 'OUT' && m.sendNote" class="text-xs mt-1" :class="m.sendStatus === 'VERZONDEN' ? 'text-leaf-700' : 'text-bad font-medium'">{{ m.sendStatus === 'VERZONDEN' ? '✓ ' : '⚠ ' }}{{ m.sendNote }}</p>
        </div>
      </li>
    </ol>
    <form class="card p-3 flex gap-2 items-end" @submit.prevent="send"><div class="flex-1"><label class="sr-only" for="r">Antwoord</label><textarea id="r" v-model="body" rows="2" class="input" placeholder="Typ een antwoord…" /></div><button class="btn btn-primary" :disabled="!body.trim()">Verstuur</button></form>
    <p class="text-xs text-mute">Berichten gaan via WhatsApp (als gekoppeld) of e-mail. Per bericht zie je of het echt is verzonden.</p>
  </div>
  <Skel v-else />
</template>
<script setup lang="ts">
const id = useRoute().params.id
const { data, refresh } = await useFetch<any>(`/api/service/${id}`, { key: `svc-${id}` })
usePolling(refresh)
const body = ref(''); const { show } = useToast()
async function send() { try { await api(`/api/service/${id}`, { body: body.value }); body.value = ''; await refresh() } catch (e: any) { show(e.message, 'err') } }
</script>
