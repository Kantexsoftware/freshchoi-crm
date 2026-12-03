<template>
  <div class="space-y-5">
    <div class="flex flex-wrap items-end justify-between gap-3">
      <div><h1 class="text-2xl sm:text-3xl font-bold">Inbox</h1><p class="text-mute">WhatsApp en e-mail → conceptorder via AI-herkenning <span class="text-xs">({{ data?.parser }})</span></p></div>
      <div class="flex gap-2 flex-wrap">
        <button class="btn btn-ghost" :disabled="busy" @click="simulate"><AppIcon name="chat" :size="20" />Simuleer nieuw bericht</button>
        <button class="btn btn-primary" @click="showForm = !showForm"><AppIcon name="plus" :size="20" />Bericht plakken</button>
      </div>
    </div>
    <form v-if="showForm" class="card p-4 space-y-3" @submit.prevent="paste">
      <h2 class="font-heading font-semibold">Plak een bericht (vrije tekst)</h2>
      <div class="grid sm:grid-cols-3 gap-3">
        <div><label class="label" for="ch">Kanaal</label><select id="ch" v-model="form.channel" class="input"><option value="WHATSAPP">WhatsApp</option><option value="EMAIL">E-mail</option></select></div>
        <div><label class="label" for="fa">Telefoon of e-mail afzender</label><input id="fa" v-model="form.fromAddr" class="input" placeholder="+31612340001" inputmode="text"></div>
        <div><label class="label" for="fn">Naam afzender</label><input id="fn" v-model="form.fromName" class="input" placeholder="Toko Zuidplein"></div>
      </div>
      <div><label class="label" for="tx">Bericht</label><textarea id="tx" v-model="form.text" rows="4" class="input" placeholder="Hoi, voor vrijdag graag 10 doos paksoi en 5 kailan" /></div>
      <p v-if="err" class="text-bad text-sm" role="alert">{{ err }}</p>
      <button class="btn btn-secondary" :disabled="busy">Herken bestelling</button>
    </form>
    <div v-if="lightbox" class="fixed inset-0 z-50 bg-black/80 grid place-items-center p-4" role="dialog" aria-modal="true" aria-label="Bijlage" @click="lightbox = ''" @keydown.esc="lightbox = ''"><img :src="`/api/files/${lightbox}`" alt="Bijlage groot" class="max-h-full max-w-full rounded-xl"><button class="btn btn-secondary absolute top-4 right-4" @click="lightbox = ''">Sluiten</button></div>
    <Skel v-if="!data" />
    <p v-else-if="!data.messages.length" class="card p-6 text-mute">Geen berichten.</p>
    <div class="grid gap-4 grid-cols-1 xl:grid-cols-2">
      <article v-for="m in data?.messages" :key="m.id" class="card p-4 space-y-3 min-w-0" :class="m.status === 'NIEUW' ? '' : 'opacity-80'">
        <header class="flex items-start gap-3">
          <span class="grid place-items-center w-10 h-10 rounded-full shrink-0 text-white" :class="m.channel === 'WHATSAPP' ? 'bg-leaf-500' : 'bg-leaf'"><AppIcon :name="m.channel === 'WHATSAPP' ? 'chat' : 'inbox'" :size="20" /></span>
          <div class="min-w-0 flex-1">
            <div class="font-semibold truncate">{{ m.customer?.name || m.fromName || 'Onbekende afzender' }}</div>
            <div class="text-sm text-mute truncate">{{ CHANNEL_LABEL[m.channel] }} · {{ m.fromAddr }} · {{ fmtTime(m.receivedAt) }}</div>
          </div>
          <span v-if="m.status !== 'NIEUW'" class="badge !bg-leaf-50 !text-leaf">Verwerkt</span>
          <span v-else-if="m.unclear" class="badge !bg-red-50 !text-bad border border-red-200">Onduidelijk</span>
          <span v-else-if="m.check" class="badge !bg-brand-50 !text-brand-dark">Controleer aantal</span>
        </header>
        <p v-if="m.subject" class="text-sm font-semibold">{{ m.subject }}</p>
        <blockquote class="rounded-xl bg-leaf-50 px-3 py-2 whitespace-pre-line text-[15px]">{{ m.body }}</blockquote>
        <div v-if="m.order" class="rounded-xl border border-line p-3 space-y-2">
          <div class="flex flex-wrap items-center gap-2 justify-between">
            <div class="font-heading font-semibold">Conceptorder VO-{{ m.order.number }} <span class="text-mute font-normal text-sm">· {{ dagLang(m.order.deliveryDate) }}</span></div>
            <StatusBadge :status="m.order.status" />
          </div>
          <p class="text-xs text-mute">AI-herkenning: {{ m.parseNote }}</p>
          <div v-if="m.status === 'NIEUW' && !m.customer" class="flex gap-2">
            <select v-model="pick[m.order.id]" class="input" :aria-label="'Klant kiezen voor VO-' + m.order.number"><option :value="undefined">Kies klant…</option><option v-for="c in customers" :key="c.id" :value="c.id">{{ c.name }}</option></select>
            <button class="btn btn-ghost btn-sm" @click="assign(m.order.id)">Koppel</button>
          </div>
          <button v-if="m.attachment" type="button" class="block" @click="lightbox = m.attachment"><img :src="`/api/files/${m.attachment}`" alt="Bijlage bij bericht" class="max-h-40 rounded-xl border border-line" loading="lazy"></button>
          <p v-if="!m.order.lines.length" class="text-bad text-sm font-medium">Geen producten herkend – vraag na bij de klant of voeg regels toe.</p>
          <ul class="divide-y divide-line">
            <li v-for="l in m.order.lines" :key="l.id" class="py-2 flex items-center gap-3">
              <span class="font-heading font-bold text-lg num w-10 text-right">{{ l.qty }}</span>
              <span class="min-w-0 flex-1"><span class="block font-medium">{{ l.product.name }} <span class="text-mute text-sm font-normal">· {{ l.product.unit }}</span></span>
                <span v-if="l.hint" class="block text-xs text-brand-dark font-medium">⚠ {{ l.hint }}</span></span>
              <OriginBadge class="hidden sm:inline-flex" :origin="l.product.origin" :country="l.product.country" />
            </li>
          </ul>
          <details v-if="m.status === 'NIEUW'" class="text-sm"><summary class="cursor-pointer min-h-11 flex items-center text-leaf-700 font-medium">Voorbereid antwoord aan klant</summary>
            <pre class="whitespace-pre-wrap font-sans bg-leaf-50 rounded-xl p-3 mt-1">{{ m.order.reply }}</pre></details>
        </div>
        <footer v-if="m.order && m.status === 'NIEUW'" class="flex flex-wrap gap-2">
          <button class="btn btn-primary flex-1 min-w-[10rem]" :disabled="busy || !m.customer || !m.order.lines.length" @click="confirm(m.order.id)"><AppIcon name="check" :size="20" />Bevestig order</button>
          <NuxtLink :to="`/orders/${m.order.id}`" class="btn btn-ghost">Regel aanpassen</NuxtLink>
          <button class="btn btn-ghost" :disabled="busy" @click="ask(m.order.id)">Vraag na bij klant</button>
        </footer>
        <p v-if="replies[m.order?.id]" class="text-sm bg-brand-50 rounded-xl p-3 whitespace-pre-line"><b>Bericht aan klant</b> <span class="text-xs" :class="/^niet/.test(sendNote[m.order.id] || '') ? 'text-bad' : 'text-leaf-700'">({{ sendNote[m.order.id] }})</span><br>{{ replies[m.order.id] }}</p>
      </article>
    </div>
  </div>
</template>
<script setup lang="ts">
const lightbox = ref('')
const { data, refresh } = await useFetch<any>('/api/inbox', { key: 'inbox' })
const { data: customers } = await useFetch<any[]>('/api/customers', { key: 'custs' })
usePolling(() => { if (!document.querySelector('details[open]') && !showForm.value) refresh() })
const { show } = useToast()
const busy = ref(false), showForm = ref(false), err = ref('')
const form = reactive({ channel: 'WHATSAPP', fromAddr: '', fromName: '', text: '' })
const pick = reactive<Record<number, number | undefined>>({})
const replies = reactive<Record<number, string>>({})
async function run(fn: () => Promise<any>, ok?: string) { busy.value = true; err.value = ''; try { const r = await fn(); if (ok) show(ok); await refresh(); await refreshNuxtData('navcount'); return r } catch (e: any) { err.value = e.message; show(e.message, 'err') } finally { busy.value = false } }
const simulate = () => run(async () => { const r = await api('/api/inbox/simulate'); return r }, 'Nieuw bericht ontvangen en herkend')
const paste = () => run(async () => { await api('/api/inbox', form); form.text = ''; showForm.value = false }, 'Bericht herkend als conceptorder')
const confirm = (id: number) => run(() => api(`/api/orders/${id}/confirm`), 'Order bevestigd')
const assign = (id: number) => run(() => api(`/api/orders/${id}/lines`, { op: 'customer', customerId: pick[id] }), 'Klant gekoppeld')
const sendNote = reactive<Record<number, string>>({})
const ask = (id: number) => run(async () => { const r = await api(`/api/orders/${id}/ask`); replies[id] = r.body; sendNote[id] = r.sendNote; if (r.sendStatus !== 'VERZONDEN') throw new Error(`Bericht opgeslagen in de thread, maar ${r.sendNote}`) }, 'Vraag verstuurd')
</script>
