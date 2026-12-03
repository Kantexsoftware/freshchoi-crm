<template>
  <div class="space-y-5">
    <div class="flex flex-wrap items-end justify-between gap-3"><div><h1 class="text-2xl sm:text-3xl font-bold">Klanten</h1><p class="text-mute">{{ list?.length ?? '…' }} klanten (fictief)</p></div>
      <button class="btn btn-primary" @click="open = !open"><AppIcon name="plus" :size="20" />Nieuwe klant</button></div>
    <form v-if="open" class="card p-4 grid sm:grid-cols-2 gap-3" @submit.prevent="save">
      <div><label class="label" for="n">Naam</label><input id="n" v-model="f.name" class="input" required></div>
      <div><label class="label" for="c">Contactpersoon</label><input id="c" v-model="f.contact" class="input"></div>
      <div><label class="label" for="p">Telefoon</label><input id="p" v-model="f.phone" class="input" inputmode="tel" placeholder="+31612345678"></div>
      <div><label class="label" for="e">E-mail</label><input id="e" v-model="f.email" class="input" type="email"></div>
      <div><label class="label" for="s">Plaats</label><input id="s" v-model="f.city" class="input"></div>
      <div><label class="label" for="k">Kanaal</label><select id="k" v-model="f.channel" class="input"><option value="WHATSAPP">WhatsApp</option><option value="EMAIL">E-mail</option><option value="TELEFOON">Telefoon</option></select></div>
      <p v-if="err" class="text-bad sm:col-span-2" role="alert">{{ err }}</p>
      <div class="sm:col-span-2"><button class="btn btn-secondary">Opslaan</button></div>
    </form>
    <Skel v-if="!list" />
    <div v-else>
      <label class="sr-only" for="q">Zoek klant</label><input id="q" v-model="q" class="input mb-3" type="search" placeholder="Zoek op naam of plaats…">
      <div class="card hidden md:block overflow-hidden"><table class="tbl"><thead><tr><th>Klant</th><th>Plaats</th><th>Kanaal</th><th>Telefoon</th><th class="text-right">Orders</th><th>Laatste leverdag</th></tr></thead>
        <tbody><tr v-for="c in filtered" :key="c.id"><td><NuxtLink :to="`/klanten/${c.id}`" class="font-semibold text-leaf-700 hover:underline">{{ c.name }}</NuxtLink></td><td>{{ c.city }}</td><td>{{ CHANNEL_LABEL[c.channel] }}</td><td class="num">{{ c.phone }}</td><td class="text-right num">{{ c._count.orders }}</td><td>{{ c.lastOrder ? dagLabel(c.lastOrder) : '—' }}</td></tr></tbody></table></div>
      <ul class="md:hidden space-y-3"><li v-for="c in filtered" :key="c.id"><NuxtLink :to="`/klanten/${c.id}`" class="card p-4 block"><div class="font-semibold">{{ c.name }}</div><div class="text-sm text-mute">{{ c.city }} · {{ CHANNEL_LABEL[c.channel] }} · {{ c._count.orders }} orders</div><div class="text-sm num text-mute">{{ c.phone }}</div></NuxtLink></li></ul>
    </div>
  </div>
</template>
<script setup lang="ts">
const { data: list, refresh } = await useFetch<any[]>('/api/customers', { key: 'custs' })
const q = ref(''), open = ref(false), err = ref(''), f = reactive({ name: '', contact: '', phone: '', email: '', city: '', channel: 'WHATSAPP' })
const filtered = computed(() => list.value!.filter(c => (c.name + c.city).toLowerCase().includes(q.value.toLowerCase())))
const { show } = useToast()
async function save() { err.value = ''; try { await api('/api/customers', f); show('Klant toegevoegd'); open.value = false; Object.assign(f, { name: '', contact: '', phone: '', email: '', city: '' }); await refresh() } catch (e: any) { err.value = e.message } }
</script>
