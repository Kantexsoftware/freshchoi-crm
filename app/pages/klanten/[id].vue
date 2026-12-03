<template>
  <div v-if="c" class="grid gap-5 xl:grid-cols-2 items-start [&>*:first-child]:xl:col-span-2">
    <NuxtLink to="/klanten" class="btn btn-ghost btn-sm"><AppIcon name="back" :size="18" />Klanten</NuxtLink>
    <div class="flex flex-wrap items-center justify-between gap-3"><h1 class="text-2xl sm:text-3xl font-bold">{{ c.name }}</h1><NuxtLink :to="`/service/${c.id}`" class="btn btn-ghost btn-sm"><AppIcon name="chat" :size="18" />Berichten</NuxtLink></div>
    <section class="card p-4 space-y-3" aria-labelledby="pt"><h2 id="pt" class="font-heading font-semibold text-lg">Portaaltoegang</h2>
      <ul class="space-y-2"><li v-for="u in portal" :key="u.id" class="flex flex-wrap items-center gap-2"><span class="mr-auto">{{ u.name }} · {{ u.email }}</span><span class="badge" :class="u.active ? 'bg-leaf-50 text-leaf-700' : 'bg-gray-100 text-ink'">{{ u.active ? 'actief' : 'ingetrokken' }}</span><button v-if="u.active" type="button" class="btn btn-danger btn-sm" @click="revoke(u.id)">Intrekken</button></li><li v-if="!portal?.length" class="text-mute text-sm">Nog geen contacten met portaaltoegang.</li></ul>
      <form class="grid sm:grid-cols-[1fr_1fr_auto] gap-2 items-end" @submit.prevent="invite"><div><label class="label" for="pi-n">Naam</label><input id="pi-n" v-model="pn" class="input"></div><div><label class="label" for="pi-e">E-mail</label><input id="pi-e" v-model="pe" type="email" class="input" required></div><button class="btn btn-secondary">Uitnodigen</button></form>
    </section>
    <form class="card p-4 grid sm:grid-cols-2 gap-3" @submit.prevent="save">
      <div><label class="label" for="n">Naam</label><input id="n" v-model="f.name" class="input" required></div>
      <div><label class="label" for="c">Contactpersoon</label><input id="c" v-model="f.contact" class="input"></div>
      <div><label class="label" for="p">Telefoon</label><input id="p" v-model="f.phone" class="input" inputmode="tel"></div>
      <div><label class="label" for="e">E-mail</label><input id="e" v-model="f.email" class="input" type="email"></div>
      <div><label class="label" for="s">Plaats</label><input id="s" v-model="f.city" class="input"><button type="button" class="btn btn-ghost btn-sm mt-1" :disabled="!f.city" @click="geo">📍 {{ c?.lat != null ? 'Locatie opnieuw bepalen' : 'Locatie bepalen (voor routetijd)' }}</button><p v-if="geoMsg" class="text-xs text-mute">{{ geoMsg }}</p></div>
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
const geoMsg = ref('')
async function geo() { try { await $fetch(`/api/customers/${id}`, { method: 'PUT', body: { ...f } }); const r: any = await $fetch(`/api/customers/${id}/geocode`, { method: 'POST' }); geoMsg.value = `Locatie opgeslagen (${r.precisie})` } catch (e: any) { geoMsg.value = e?.statusMessage || 'Mislukt' } }
const f = reactive({ name: c.value?.name, contact: c.value?.contact, phone: c.value?.phone, email: c.value?.email, city: c.value?.city, channel: c.value?.channel })
const { show } = useToast()
async function save() { try { await api(`/api/customers/${id}`, f, 'PUT'); show('Klant opgeslagen') } catch (e: any) { show(e.message, 'err') } }
const { data: portal, refresh: rp } = await useAsyncData<any[]>(`portal${useRoute().params.id}`, () => $fetch(`/api/customers/${useRoute().params.id}/portal`)), pn = ref(''), pe = ref('')
async function invite() { try { const r = await api(`/api/customers/${useRoute().params.id}/portal`, { email: pe.value, name: pn.value }); useToast().show(r.mailSent ? 'Uitnodiging verstuurd' : 'Toegang aangemaakt (mail niet verstuurd: SMTP niet beschikbaar)'); pe.value = pn.value = ''; await rp() } catch (e: any) { useToast().show(e.message, 'err') } }
async function revoke(userId: number) { if (!confirm('Toegang intrekken?')) return; await api(`/api/customers/${useRoute().params.id}/portal-revoke`, { userId }); await rp() }
</script>
