<template>
  <div class="-mx-4 sm:-mx-6 lg:-mx-8 -my-5 flex h-[calc(100dvh-8.5rem)] md:h-[calc(100dvh-3.5rem)] bg-white border-t border-line" aria-label="Berichten">
    <aside class="w-full md:w-[340px] lg:w-[380px] shrink-0 border-r border-line flex-col min-h-0" :class="key ? 'hidden md:flex' : 'flex'">
      <div class="p-3 space-y-2 border-b border-line">
        <div class="flex items-center gap-2"><h1 class="text-xl font-bold mr-auto">Inbox</h1><button type="button" class="btn btn-ghost btn-sm" :aria-expanded="showForm" @click="showForm = !showForm">+ Bericht</button></div>
        <label class="sr-only" for="cq">Zoek chat</label><input id="cq" v-model="q" class="input" type="search" placeholder="Zoek klant of bericht">
        <div class="flex gap-1 overflow-x-auto" role="tablist" aria-label="Filter"><button v-for="f in filters" :key="f.k" role="tab" :aria-selected="filter === f.k" type="button" class="btn btn-sm shrink-0" :class="filter === f.k ? 'btn-primary' : 'btn-ghost'" @click="filter = f.k">{{ f.l }}</button></div>
        <form v-if="showForm" class="space-y-2 bg-gray-50 rounded-xl p-3" @submit.prevent="paste">
          <div class="grid grid-cols-2 gap-2"><div><label class="label" for="fc">Kanaal</label><select id="fc" v-model="form.channel" class="input"><option value="WHATSAPP">WhatsApp</option><option value="EMAIL">E-mail</option></select></div><div><label class="label" for="fa">Telefoon/e-mail</label><input id="fa" v-model="form.fromAddr" class="input"></div></div>
          <div><label class="label" for="ft">Vrije tekst</label><textarea id="ft" v-model="form.text" class="input" rows="3" required /></div>
          <div class="flex gap-2"><button class="btn btn-primary flex-1" :disabled="busy">Herken</button><button type="button" class="btn btn-ghost" :disabled="busy" @click="simulate">Simuleer nieuw bericht</button></div>
        </form>
      </div>
      <ul class="flex-1 overflow-y-auto" role="list">
        <li v-for="c in list?.chats" :key="c.key"><button type="button" class="w-full text-left flex gap-3 px-3 py-3 min-h-16 border-b border-line/60 hover:bg-gray-50" :class="key === c.key ? 'bg-brand-50' : ''" @click="open(c.key)">
          <span class="w-11 h-11 rounded-full bg-leaf text-white grid place-items-center font-bold shrink-0" aria-hidden="true">{{ initials(c.name) }}</span>
          <span class="min-w-0 flex-1"><span class="flex items-center gap-2"><b class="truncate">{{ c.name }}</b><span class="ml-auto text-xs text-mute shrink-0">{{ short(c.last.at) }}</span></span>
            <span class="flex items-center gap-1 text-sm text-mute"><span class="truncate flex-1"><span v-if="c.last.direction === 'OUT' && ticks(c.last.state) !== '·'">{{ ticks(c.last.state) }} </span>{{ c.last.byAi ? '🤖 ' : '' }}{{ c.last.body }}</span>
              <span class="text-xs shrink-0" :title="c.channels.join(', ')">{{ icon(c.last.channel) }}</span><span v-if="c.needsHuman" class="badge bg-red-50 text-red-700 shrink-0">Mens nodig</span><span v-if="c.unread" class="min-w-6 h-6 px-1.5 rounded-full bg-brand text-white text-xs font-bold grid place-items-center shrink-0" :aria-label="`${c.unread} ongelezen`">{{ c.unread }}</span></span></span></button></li>
        <li v-if="list && !list.chats.length" class="p-6 text-center text-mute">Geen gesprekken.</li>
      </ul>
    </aside>
    <section class="flex-1 min-w-0 flex-col min-h-0 bg-[#EFEAE2]" :class="key ? 'flex' : 'hidden md:flex'" aria-label="Gesprek">
      <div v-if="!key" class="m-auto text-center text-mute p-6"><p class="text-lg font-semibold">Kies een gesprek</p><p class="text-sm">Berichten van klanten via WhatsApp, e-mail en portaal staan hier.</p></div>
      <template v-else-if="chat">
        <header class="bg-white border-b border-line px-3 py-2 flex flex-wrap items-center gap-2 min-h-14">
          <button type="button" class="btn btn-ghost w-12 h-12 md:hidden" aria-label="Terug naar chats" @click="open('')">←</button>
          <span class="w-10 h-10 rounded-full bg-leaf text-white grid place-items-center font-bold" aria-hidden="true">{{ initials(chat.customer.name) }}</span>
          <div class="mr-auto min-w-0"><NuxtLink v-if="chat.customer.id" :to="`/klanten/${chat.customer.id}`" class="font-semibold truncate block">{{ chat.customer.name }}</NuxtLink><b v-else class="truncate block">{{ chat.customer.name }}</b><span class="text-xs text-ink/70">{{ chat.customer.phone }}<span v-if="chat.customer.demo"> · demo-klant: niet verzonden</span></span></div>
          <label v-if="chat.customer.id" class="flex items-center gap-1 text-sm"><span class="sr-only">AI-modus voor deze chat</span><select v-model="mode" class="input !min-h-10 !py-1 !w-auto" @change="setMode"><option value="">Standaard ({{ gm }})</option><option value="MANUAL">Handmatig</option><option value="CONCEPT">AI antwoordt: concept</option><option value="AUTO">AI antwoordt: automatisch</option></select></label>
        </header>
        <div v-if="chat.customer.needsHuman" class="bg-red-50 text-red-800 px-3 py-2 text-sm flex items-center gap-2" role="alert"><b>Mens nodig:</b> {{ chat.customer.humanReason }}<button type="button" class="btn btn-ghost btn-sm ml-auto" @click="resolve">Afgehandeld</button></div>
        <div ref="scroller" class="flex-1 overflow-y-auto px-3 py-3 space-y-1.5">
          <template v-for="(m, i) in chat.messages" :key="m.id">
            <p v-if="i === 0 || day(m.at) !== day(chat.messages[+i - 1].at)" class="text-center my-2"><span class="badge bg-white/80 text-mute">{{ dayLabel(m.at) }}</span></p>
            <div class="flex" :class="m.direction === 'OUT' ? 'justify-end' : 'justify-start'">
              <div class="max-w-[85%] md:max-w-[70%] rounded-2xl px-3 py-2 shadow-sm" :class="m.direction === 'OUT' ? 'bg-[#DCF8C6] rounded-br-sm' : 'bg-white rounded-bl-sm'">
                <p v-if="m.subject" class="text-xs font-semibold text-mute">{{ m.subject }}</p>
                <img v-if="m.attachment" :src="m.attachment" alt="Bijlage" class="rounded-lg max-h-64 mb-1" loading="lazy">
                <p class="whitespace-pre-line break-words">{{ m.body }}</p>
                <NuxtLink v-if="m.order && m.order.lines" :to="`/orders/${m.order.id}`" class="mt-2 flex items-center gap-2 rounded-xl bg-gray-50 border border-line px-2 py-2 text-sm min-h-12"><b>VO-{{ m.order.number }}</b><span class="text-mute">{{ m.order.deliveryDate }} · {{ m.order.lines }} regels</span><span class="badge ml-auto bg-gray-100 text-ink">{{ stLabel(m.order.status) }}</span></NuxtLink>
                <button v-if="m.order && m.order.status === 'NOG_BEVESTIGEN' && m.direction === 'IN' && m.order.lines" type="button" class="btn btn-secondary btn-sm mt-1" :disabled="busy" @click="confirmOrder(m.order.id)">Bevestig order</button>
                <div v-if="m.proposal && m.proposal.state === 'OPEN'" class="mt-2 rounded-xl border border-brand/40 bg-brand-50 p-2 text-sm" role="group" aria-label="Voorgestelde wijziging">
                  <p class="font-semibold">✏️ Voorgestelde wijziging VO-{{ m.proposal.number }}</p>
                  <ul class="mt-1"><li v-for="c in m.proposal.changes" :key="c.productId">{{ c.name }}: {{ c.from }} → <b>{{ c.to === 0 ? 'verwijderen' : c.to }}</b></li><li v-if="m.proposal.deliveryDate">Leverdag: {{ m.proposal.fromDate }} → <b>{{ m.proposal.deliveryDate }}</b></li></ul>
                  <p v-if="!m.proposal.editable" class="text-red-700 text-xs mt-1">Niet meer mogelijk: order is al in pick.</p>
                  <div class="flex gap-2 mt-2"><button type="button" class="btn btn-primary btn-sm" :disabled="busy || !m.proposal.editable" @click="applyProposal(m.id)">Pas toe</button><button type="button" class="btn btn-ghost btn-sm" :disabled="busy" @click="dismissProposal(m.id)">Negeren</button></div></div>
                <p v-else-if="m.proposal" class="mt-1 text-xs text-mute">Voorstel {{ m.proposal.state === 'APPLIED' ? 'toegepast' : 'genegeerd' }} (VO-{{ m.proposal.number }})</p>
                <p class="text-[11px] text-mute text-right mt-0.5 num">{{ m.byAi ? '🤖 AI · ' : '' }}{{ hm(m.at) }}<span v-if="m.direction === 'OUT'" :class="m.state === 'READ' ? 'text-sky-600' : ''" :aria-label="m.state || m.sendStatus"> {{ ticks(m.state, m.sendStatus) }}</span></p>
                <p v-if="m.direction === 'OUT' && m.sendStatus === 'NIET_VERZONDEN'" class="text-xs text-red-700">{{ m.note }}</p>
              </div></div>
          </template>
        </div>
        <form class="bg-white border-t border-line p-2 space-y-2 safe-b" @submit.prevent="send">
          <div v-if="draft" class="rounded-xl bg-brand-50 border border-brand/30 p-2 text-sm"><p class="font-semibold text-xs mb-1">🤖 AI-concept — controleer en verstuur</p><p class="whitespace-pre-line">{{ draft }}</p><div class="flex gap-2 mt-2"><button type="button" class="btn btn-primary btn-sm" :disabled="busy" @click="sendDraft">Verstuur</button><button type="button" class="btn btn-ghost btn-sm" @click="editDraft">Bewerk</button><button type="button" class="btn btn-ghost btn-sm" @click="discard">Weg</button></div></div>
          <div class="flex gap-1 overflow-x-auto"><button v-for="r in quick" :key="r" type="button" class="btn btn-ghost btn-sm shrink-0" @click="text = text ? text + ' ' + r : r">{{ r.slice(0, 28) }}{{ r.length > 28 ? '…' : '' }}</button><button type="button" class="btn btn-ghost btn-sm shrink-0" :disabled="busy || !chat.customer.id" @click="aiDraft">🤖 AI-concept</button></div>
          <div v-if="emoji" class="flex flex-wrap gap-1" role="group" aria-label="Emoji"><button v-for="e in emojis" :key="e" type="button" class="w-11 h-11 text-xl" @click="text += e">{{ e }}</button></div>
          <div class="flex items-end gap-2"><button type="button" class="btn btn-ghost w-12 h-12" aria-label="Emoji" :aria-expanded="emoji" @click="emoji = !emoji">😊</button>
            <label class="sr-only" for="msg">Bericht</label><textarea id="msg" v-model="text" class="input flex-1 !min-h-12" rows="1" placeholder="Typ een bericht" @keydown.enter.exact.prevent="send" />
            <button class="btn btn-primary w-14 h-12" :disabled="busy || !text.trim()" aria-label="Verstuur">➤</button></div>
          <p v-if="err" role="alert" class="text-red-700 text-sm">{{ err }}</p>
        </form>
      </template>
      <p v-else class="m-auto text-mute">Laden…</p>
    </section>
  </div>
</template>
<script setup lang="ts">
const route = useRoute(), router = useRouter(), { show } = useToast()
const key = computed(() => String(route.query.c || ''))
const filters = [{ k: 'ALLE', l: 'Alle' }, { k: 'ONGELEZEN', l: 'Ongelezen' }, { k: 'ORDERS', l: 'Orders' }, { k: 'VRAGEN', l: 'Vragen' }]
const filter = ref('ALLE'), q = ref(''), busy = ref(false), err = ref(''), showForm = ref(false), text = ref(''), emoji = ref(false), mode = ref('')
const form = reactive({ channel: 'WHATSAPP', fromAddr: '', fromName: '', text: '' })
const { data: list, refresh } = await useAsyncData<any>('chats', () => $fetch('/api/chats', { query: { filter: filter.value, q: q.value } }), { watch: [filter, q] })
const { data: chat, refresh: refreshChat } = await useAsyncData<any>('chat', () => key.value ? $fetch(`/api/chats/${key.value}`) : Promise.resolve(null), { watch: [key] })
const scroller = ref<HTMLElement>(), gm = computed(() => ({ MANUAL: 'handmatig', AUTO: 'automatisch', CONCEPT: 'concept' } as any)[chat.value?.globalMode] || 'concept')
const draft = computed(() => chat.value?.customer?.draft || '')
watch(chat, c => { mode.value = c?.customer?.aiMode || ''; nextTick(() => { if (scroller.value) scroller.value.scrollTop = scroller.value.scrollHeight }); refreshNuxtData('navcount') }, { immediate: true })
usePolling(async () => { if (!document.hidden) { await refresh(); if (key.value) await refreshChat() } })
const open = (k: string) => router.push({ query: k ? { c: k } : {} })
const quick = ['Dank voor je bericht!', 'Ik kijk het even na en kom zo bij je terug.', 'Is bevestigd, bedankt!', 'Welke leverdag wil je?']
const emojis = ['👍', '🙏', '😊', '✅', '🥬', '🚚', '📦', '👌', '❤️', '😅', '🙌', '⏰']
const initials = (n: string) => String(n || '?').split(/\s+/).slice(0, 2).map(w => w[0]).join('').toUpperCase()
const ticks = (s: string, send?: string) => send === 'NIET_VERZONDEN' ? '⚠' : s === 'DELIVERED' || s === 'READ' ? '✓✓' : s === 'SENT' ? '✓' : send === 'VERZONDEN' ? '✓' : '·'
const icon = (c: string) => c === 'EMAIL' ? '✉️' : c === 'PORTAAL' ? '🌐' : '🟢'
const hm = (d: string) => new Date(d).toLocaleTimeString('nl-NL', { hour: '2-digit', minute: '2-digit' }), day = (d: string) => new Date(d).toDateString()
const short = (d: string) => new Date(d).toDateString() === new Date().toDateString() ? hm(d) : new Date(d).toLocaleDateString('nl-NL', { day: 'numeric', month: 'short' })
const dayLabel = (d: string) => day(d) === new Date().toDateString() ? 'Vandaag' : new Date(d).toLocaleDateString('nl-NL', { weekday: 'long', day: 'numeric', month: 'long' })
const stLabel = (s: string) => ({ NOG_BEVESTIGEN: 'Nog bevestigen', BEVESTIGD: 'Bevestigd', WORDT_GEPICKT: 'Wordt gepickt', GECONTROLEERD: 'Gecontroleerd', BON_AANGEMAAKT: 'Bon aangemaakt', GEANNULEERD: 'Geannuleerd' } as any)[s] || s
async function run(fn: () => Promise<any>, ok?: string) { busy.value = true; err.value = ''; try { const r = await fn(); if (ok) show(ok); await Promise.all([refresh(), key.value ? refreshChat() : null]); return r } catch (e: any) { err.value = e.message; show(e.message, 'err') } finally { busy.value = false } }
const send = () => { const t = text.value.trim(); if (!t) return; return run(async () => { const r = await api(`/api/chats/${key.value}/send`, { text: t }); text.value = ''; if (r.sendStatus === 'NIET_VERZONDEN') throw new Error(`Opgeslagen, maar ${r.sendNote}`) }) }
const sendDraft = () => run(async () => { const r = await api(`/api/chats/${key.value}/send`, { text: draft.value }); if (r.sendStatus === 'NIET_VERZONDEN') throw new Error(`Opgeslagen, maar ${r.sendNote}`) })
const discard = () => run(() => api(`/api/chats/${key.value}`, { aiDraft: '' }, 'PUT'))
const editDraft = () => { text.value = draft.value; discard() }
const aiDraft = () => run(() => api(`/api/chats/${key.value}/draft`, {}), 'AI-concept klaar')
const resolve = () => run(() => api(`/api/chats/${key.value}`, { needsHuman: false }, 'PUT'))
const setMode = () => run(() => api(`/api/chats/${key.value}`, { aiMode: mode.value }, 'PUT'), 'AI-modus aangepast')
const confirmOrder = (id: number) => run(() => api(`/api/orders/${id}/confirm`), 'Order bevestigd')
const applyProposal = (id: number) => run(() => api(`/api/chats/${key.value}/apply`, { messageId: id }), 'Wijziging toegepast')
const dismissProposal = (id: number) => run(() => api(`/api/chats/${key.value}/apply`, { messageId: id, dismiss: true }))
const simulate = () => run(async () => { await api('/api/inbox/simulate') }, 'Nieuw bericht ontvangen en herkend')
const paste = () => run(async () => { await api('/api/inbox', form); form.text = ''; showForm.value = false }, 'Bericht herkend als conceptorder')
useHead({ title: 'Inbox – Freshchoi OS' })
</script>
