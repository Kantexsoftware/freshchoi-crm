<template>
  <div v-if="c" class="grid gap-5 xl:grid-cols-2 items-start [&>*:first-child]:xl:col-span-2">
    <NuxtLink to="/klanten" class="btn btn-ghost btn-sm"><AppIcon name="back" :size="18" />Klanten</NuxtLink>
    <div class="flex flex-wrap items-center justify-between gap-3"><h1 class="text-2xl sm:text-3xl font-bold">{{ c.name }}</h1><NuxtLink :to="`/service/${c.id}`" class="btn btn-ghost btn-sm"><AppIcon name="chat" :size="18" />Berichten</NuxtLink></div>
    <form class="card p-4 grid sm:grid-cols-2 gap-3" @submit.prevent="save">
      <div><label class="label" for="n">Naam</label><input id="n" v-model="f.name" class="input" required></div>
      <div><label class="label" for="c">Contactpersoon</label><input id="c" v-model="f.contact" class="input"></div>
      <div><label class="label" for="p">Telefoon</label><input id="p" v-model="f.phone" class="input" inputmode="tel"></div>
      <div><label class="label" for="e">E-mail</label><input id="e" v-model="f.email" class="input" type="email"></div>
      <div><label class="label" for="s">Plaats</label><input id="s" v-model="f.city" class="input"></div>
      <div><label class="label" for="k">Kanaal</label><select id="k" v-model="f.channel" class="input"><option value="WHATSAPP">WhatsApp</option><option value="EMAIL">E-mail</option><option value="TELEFOON">Telefoon</option></select></div>
      <div class="sm:col-span-2"><button class="btn btn-secondary">Opslaan</button></div>
    </form>
    <section class="card p-4"><h2 class="font-heading font-semibold text-lg mb-1">Orderhistorie</h2>
      <ul class="divide-y divide-line"><li v-for="o in c.orders" :key="o.id"><NuxtLink :to="`/orders/${o.id}`" class="flex flex-wrap items-center gap-x-3 gap-y-1 py-3 min-h-12"><b>VO-{{ o.number }}</b><span class="text-mute text-sm">{{ dagLabel(o.deliveryDate) }} · {{ o.lines.length }} regels</span><span class="ml-auto"><StatusBadge :status="o.status" /></span></NuxtLink></li></ul></section>
  </div>
  <Skel v-else />
</template>
<script setup lang="ts">
const id = useRoute().params.id
const { data: c } = await useFetch<any>(`/api/customers/${id}`)
const f = reactive({ name: c.value?.name, contact: c.value?.contact, phone: c.value?.phone, email: c.value?.email, city: c.value?.city, channel: c.value?.channel })
const { show } = useToast()
async function save() { try { await api(`/api/customers/${id}`, f, 'PUT'); show('Klant opgeslagen') } catch (e: any) { show(e.message, 'err') } }
</script>
