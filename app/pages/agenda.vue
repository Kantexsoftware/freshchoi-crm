<template>
  <div class="space-y-5">
    <div class="flex flex-wrap items-end justify-between gap-3">
      <div><h1 class="text-2xl sm:text-3xl font-bold">Agenda</h1><p class="text-mute">Leverdagen, cut-off, picksessies, routes en eigen afspraken.</p></div>
      <div class="flex flex-wrap gap-2">
        <button type="button" class="btn btn-secondary" :aria-expanded="showLink" @click="toggleLink">Koppel agenda</button>
        <button type="button" class="btn btn-primary" @click="newEvent">Nieuw event</button>
      </div>
    </div>

    <section v-if="showLink" class="card p-4 space-y-3" aria-labelledby="kh">
      <h2 id="kh" class="font-heading font-semibold text-lg">Koppel je agenda (abonnement)</h2>
      <p class="text-sm text-mute">Dit is een persoonlijke, geheime link. Wie de link heeft, kan je agenda lezen. Eenrichtingsverkeer: systeem → agenda. Google ververst geabonneerde agenda's elke paar uur, Outlook ongeveer elke 1–3 uur.</p>
      <div class="flex gap-2"><input class="input num text-sm" readonly :value="link.url" aria-label="Agenda-link" @focus="(ev: Event) => (ev.target as HTMLInputElement).select()"><button type="button" class="btn btn-ghost shrink-0" @click="copy">Kopieer link</button></div>
      <div class="grid sm:grid-cols-2 gap-2">
        <a class="btn btn-ghost" :href="outlookLive" target="_blank" rel="noopener">Open in Outlook (persoonlijk)</a>
        <a class="btn btn-ghost" :href="outlookWork" target="_blank" rel="noopener">Open in Outlook (werk/school)</a>
        <a class="btn btn-ghost" :href="google" target="_blank" rel="noopener">Toevoegen aan Google Agenda</a>
        <a class="btn btn-ghost" :href="link.webcal">Apple Agenda (webcal://)</a>
      </div>
      <details class="text-sm"><summary class="cursor-pointer min-h-11 flex items-center font-medium">Hoe werkt het?</summary>
        <ul class="list-disc pl-5 space-y-1 text-mute"><li>Google: Agenda → Andere agenda's → Via URL → plak de link.</li><li>Outlook: Agenda toevoegen → Abonneren via internet → plak de link.</li><li>Apple: tik op de webcal-knop; de agenda wordt geabonneerd.</li><li>Alleen jouw leverdagen? Voeg <code>?scope=leverdagen</code> achter de link toe; alleen jouw eigen events: <code>?scope=mine</code>.</li></ul></details>
      <button type="button" class="btn btn-danger" @click="regen">Nieuwe link genereren (oude link stopt)</button>
    </section>

    <section class="card p-4 space-y-3" aria-labelledby="th">
      <h2 id="th" class="font-heading font-semibold text-lg">Tweerichtingskoppeling (Google / Microsoft 365)</h2>
      <p class="text-sm text-mute">Zet systeem-events in een eigen agenda "Freshchoi OS" en importeert afspraken uit de gekozen agenda. Nieuwe wijzigingen komen binnen via push; elke 5 minuten volgt een controle.</p>
      <div v-for="p in sync?.providers" :key="p.provider" class="border border-line rounded-xl p-3 space-y-2">
        <div class="flex flex-wrap items-center gap-2"><b class="mr-auto">{{ p.provider === 'google' ? 'Google Agenda' : 'Microsoft 365 / Outlook' }}</b>
          <span v-if="p.connected" class="badge bg-leaf-50 text-leaf-700">gekoppeld{{ p.account ? ' · ' + p.account : '' }}</span>
          <span v-else-if="!p.configured" class="badge bg-gray-100 text-ink">nog niet geconfigureerd</span></div>
        <a v-if="p.configured && !p.connected" class="btn btn-primary" :href="`/api/oauth/${p.provider}/start`">{{ p.provider === 'google' ? 'Koppel Google' : 'Koppel Microsoft 365' }}</a>
        <button v-else-if="!p.configured" type="button" class="btn btn-ghost" disabled>{{ p.provider === 'google' ? 'Koppel Google' : 'Koppel Microsoft 365' }} (nog niet geconfigureerd)</button>
        <div v-if="p.connected" class="space-y-2">
          <p class="text-sm text-mute">Laatste sync: {{ p.lastSync ? new Date(p.lastSync).toLocaleString('nl-NL') : 'nog niet' }}{{ p.push ? ' · push actief' : ' · alleen polling' }}</p>
          <p v-if="p.lastError" role="alert" class="text-sm text-red-700">{{ p.lastError }}</p>
          <div v-if="cals[p.provider]" class="flex gap-2 items-end"><div class="flex-1"><label class="label" :for="`ic${p.provider}`">Importeer uit agenda</label><select :id="`ic${p.provider}`" class="input" :value="p.importCalendarId" @change="(ev: any) => syncAct(p.provider, 'import', ev.target.value)"><option v-for="c in cals[p.provider]" :key="c.id" :value="c.id">{{ c.name }}</option></select></div></div>
          <div class="flex flex-wrap gap-2"><button type="button" class="btn btn-primary" :disabled="busy" @click="syncAct(p.provider, 'sync')">Nu synchroniseren</button><button type="button" class="btn btn-ghost" @click="loadCals(p.provider)">Agenda kiezen</button><button type="button" class="btn btn-danger" @click="syncAct(p.provider, 'disconnect')">Ontkoppelen</button></div>
        </div>
      </div>
    </section>

    <form v-if="form" class="card p-4 grid sm:grid-cols-2 gap-3" aria-labelledby="fh" @submit.prevent="saveEvent">
      <h2 id="fh" class="font-heading font-semibold text-lg sm:col-span-2">{{ form.id ? 'Event bewerken' : 'Nieuw event' }}</h2>
      <div class="sm:col-span-2"><label class="label" for="et">Titel</label><input id="et" v-model="form.title" class="input" required maxlength="120"></div>
      <label class="flex items-center gap-2 min-h-11 sm:col-span-2"><input v-model="form.allDay" type="checkbox" class="w-5 h-5"> Hele dag</label>
      <div><label class="label" for="es">Start</label><input id="es" v-model="form.start" :type="form.allDay ? 'date' : 'datetime-local'" class="input" required></div>
      <div><label class="label" for="ee">Einde</label><input id="ee" v-model="form.end" :type="form.allDay ? 'date' : 'datetime-local'" class="input"></div>
      <div><label class="label" for="ey">Type</label><select id="ey" v-model="form.type" class="input"><option v-for="t in types" :key="t[0]" :value="t[0]">{{ t[1] }}</option></select></div>
      <div><label class="label" for="eu">Toegewezen aan</label><select id="eu" v-model="form.userId" class="input"><option :value="null">Iedereen</option><option v-for="u in data?.users" :key="u.id" :value="u.id">{{ u.name }}</option></select></div>
      <div class="sm:col-span-2"><label class="label" for="el">Locatie</label><input id="el" v-model="form.location" class="input"></div>
      <div class="sm:col-span-2"><label class="label" for="en">Notities</label><textarea id="en" v-model="form.notes" class="input" rows="3" /></div>
      <p v-if="err" role="alert" class="text-sm text-red-700 sm:col-span-2">{{ err }}</p>
      <div class="flex gap-2 sm:col-span-2"><button class="btn btn-primary">Opslaan</button><button type="button" class="btn btn-ghost" @click="form = null">Annuleren</button></div>
    </form>

    <div class="flex flex-wrap items-center gap-2">
      <div class="inline-flex rounded-xl border border-line overflow-hidden" role="tablist" aria-label="Weergave">
        <button v-for="v in views" :key="v[0]" type="button" role="tab" :aria-selected="view === v[0]" class="min-h-12 px-4 font-medium" :class="view === v[0] ? 'bg-leaf text-white' : 'bg-white'" @click="view = v[0]">{{ v[1] }}</button>
      </div>
      <button type="button" class="btn btn-ghost" aria-label="Vorige" @click="move(-1)">‹</button>
      <button type="button" class="btn btn-ghost" @click="sel = todayStr()">Vandaag</button>
      <button type="button" class="btn btn-ghost" aria-label="Volgende" @click="move(1)">›</button>
      <span class="font-heading font-semibold">{{ title }}</span>
      <label class="sr-only" for="sc">Filter</label>
      <select id="sc" v-model="scope" class="input !w-auto ml-auto"><option value="all">Alles</option><option value="mine">Mijn events</option><option value="leverdagen">Alleen leverdagen</option></select>
    </div>

    <Skel v-if="!data" />
    <template v-else>
      <div v-if="view === 'maand'" class="grid grid-cols-7 gap-1" role="grid" aria-label="Maandoverzicht">
        <div v-for="w in ['ma', 'di', 'wo', 'do', 'vr', 'za', 'zo']" :key="w" class="text-center text-xs text-mute font-medium">{{ w }}</div>
        <button v-for="d in days" :key="d" type="button" class="min-h-14 rounded-lg border p-1 text-left align-top flex flex-col" :class="[d === todayStr() ? 'border-brand' : 'border-line', d.slice(0, 7) !== sel.slice(0, 7) ? 'opacity-50' : '', 'bg-white']" :aria-label="`${d}: ${byDay(d).length} events`" @click="sel = d; view = 'dag'">
          <span class="text-xs font-semibold num">{{ +d.slice(8) }}</span>
          <span v-for="ev in byDay(d).slice(0, 2)" :key="ev.uid" class="hidden md:block truncate text-[11px] rounded px-1 mt-0.5" :class="typeCls(ev.type)">{{ ev.title }}</span>
          <span v-if="byDay(d).length" class="md:hidden mt-auto text-[11px] font-bold text-leaf-700">{{ byDay(d).length }}</span>
        </button>
      </div>
      <div v-else class="grid gap-3" :class="view === 'week' ? 'md:grid-cols-7' : ''">
        <section v-for="d in days" :key="d" class="space-y-2" :aria-label="dagLabel(d)">
          <h2 class="font-heading font-semibold text-sm" :class="d === todayStr() ? 'text-brand-dark' : ''">{{ dagLang(d) }}</h2>
          <p v-if="!byDay(d).length" class="text-sm text-mute">Geen events</p>
          <article v-for="ev in byDay(d)" :key="ev.uid" class="card p-3 text-sm space-y-1">
            <div class="flex items-center gap-2 flex-wrap"><span class="badge" :class="typeCls(ev.type)">{{ typeLabel(ev.type) }}</span><span class="num text-mute">{{ ev.allDay ? 'hele dag' : ev.start.slice(11, 16) + (ev.end ? '–' + ev.end.slice(11, 16) : '') }}</span></div>
            <p class="font-semibold">{{ ev.title }}</p>
            <p v-if="ev.location" class="text-mute">📍 {{ ev.location }}</p><p v-if="ev.userName" class="text-mute">👤 {{ ev.userName }}</p><p v-if="ev.notes" class="text-mute whitespace-pre-line">{{ ev.notes }}</p>
            <div class="flex flex-wrap gap-2 pt-1">
              <a class="btn btn-ghost btn-sm" :href="`/api/agenda/ics?uid=${encodeURIComponent(ev.uid)}`" download>Download .ics</a>
              <template v-if="ev.source === 'handmatig'"><button type="button" class="btn btn-ghost btn-sm" @click="edit(ev)">Bewerken</button><button type="button" class="btn btn-danger btn-sm" @click="remove(ev)">Verwijderen</button></template>
              <NuxtLink v-else-if="ev.type === 'LEVERDAG'" class="btn btn-ghost btn-sm" :to="`/orders?dag=${ev.start.slice(0, 10)}`" @click="useDag().value = ev.start.slice(0, 10)">Bekijk orders</NuxtLink>
            </div>
          </article>
        </section>
      </div>
    </template>
  </div>
</template>
<script setup lang="ts">
import { addDays, dagLabel, dagLang, todayStr, parseYmd, ymd } from '~~/shared/utils/dates'
const { show } = useToast()
const types: [string, string][] = [['AFSPRAAK', 'Afspraak'], ['LEVERDAG', 'Leverdag'], ['PICK', 'Picksessie'], ['LEVERING', 'Levering / route'], ['SERVICE', 'Klantenservice'], ['CUTOFF', 'Cut-off']]
const typeLabel = (t: string) => types.find(x => x[0] === t)?.[1] ?? t
const typeCls = (t: string) => ({ LEVERDAG: 'bg-leaf-50 text-leaf-700', PICK: 'bg-amber-100 text-amber-900', LEVERING: 'bg-sky-100 text-sky-900', SERVICE: 'bg-red-50 text-red-800', CUTOFF: 'bg-brand-50 text-brand-dark', AFSPRAAK: 'bg-gray-100 text-ink' } as Record<string, string>)[t] ?? 'bg-gray-100 text-ink'
const views = [['dag', 'Dag'], ['week', 'Week'], ['maand', 'Maand']] as const
const sel = ref(todayStr()), view = ref<'dag' | 'week' | 'maand'>('dag'), scope = ref('all')
onMounted(() => { if (window.innerWidth >= 768) view.value = 'week' })
const monday = (s: string) => { const d = parseYmd(s); return addDays(s, -((d.getDay() + 6) % 7)) }
const range = computed(() => {
  if (view.value === 'dag') return [sel.value, sel.value]
  if (view.value === 'week') return [monday(sel.value), addDays(monday(sel.value), 6)]
  const first = sel.value.slice(0, 8) + '01', last = ymd(new Date(+sel.value.slice(0, 4), +sel.value.slice(5, 7), 0)); return [monday(first), addDays(monday(last), 6)]
})
const days = computed(() => { const o: string[] = []; for (let d = range.value[0]!; d <= range.value[1]!; d = addDays(d, 1)) o.push(d); return o })
const title = computed(() => view.value === 'maand' ? ['januari', 'februari', 'maart', 'april', 'mei', 'juni', 'juli', 'augustus', 'september', 'oktober', 'november', 'december'][+sel.value.slice(5, 7) - 1] + ' ' + sel.value.slice(0, 4) : view.value === 'dag' ? dagLang(sel.value) : `${dagLabel(range.value[0]!)} – ${dagLabel(range.value[1]!)}`)
function move(n: number) { if (view.value === 'maand') { const d = parseYmd(sel.value); d.setDate(1); d.setMonth(d.getMonth() + n); sel.value = ymd(d) } else sel.value = addDays(sel.value, n * (view.value === 'week' ? 7 : 1)) }
const { data, refresh } = await useAsyncData('agenda', () => $fetch<any>(`/api/agenda?from=${range.value[0]}&to=${range.value[1]}&scope=${scope.value}`), { watch: [range, scope] })
usePolling(() => refresh(), 30000)
const byDay = (d: string) => (data.value?.items ?? []).filter((e: any) => e.start.slice(0, 10) <= d && (e.allDay ? (e.end || e.start).slice(0, 10) : e.start.slice(0, 10)) >= d)
// formulier
const form = ref<any>(null), err = ref('')
const newEvent = () => { err.value = ''; form.value = { title: '', allDay: false, start: `${sel.value}T09:00`, end: `${sel.value}T10:00`, type: 'AFSPRAAK', userId: null, location: '', notes: '' } }
const edit = (e: any) => { err.value = ''; form.value = { id: e.id, title: e.title, allDay: e.allDay, start: e.start, end: e.end, type: e.type, userId: e.userId, location: e.location || '', notes: e.notes || '' } }
watch(() => form.value?.allDay, (v, o) => { if (form.value && o !== undefined && v !== o) { form.value.start = form.value.start.slice(0, 10) + (v ? '' : 'T09:00'); form.value.end = form.value.end ? form.value.end.slice(0, 10) + (v ? '' : 'T10:00') : '' } })
async function saveEvent() { err.value = ''; try { const f = form.value; await api(f.id ? `/api/agenda/events/${f.id}` : '/api/agenda/events', f, f.id ? 'PUT' : 'POST'); show('Event opgeslagen'); form.value = null; await refresh() } catch (e: any) { err.value = e.message } }
async function remove(e: any) { if (!confirm(`"${e.title}" verwijderen?`)) return; try { await api(`/api/agenda/events/${e.id}`, undefined, 'DELETE'); show('Event verwijderd'); await refresh() } catch (x: any) { show(x.message, 'err') } }
// tweerichtingskoppeling
const { data: sync, refresh: refreshSync } = await useAsyncData<any>('calsync', () => $fetch('/api/agenda/sync'))
const cals = reactive<Record<string, any[]>>({}), busy = ref(false)
async function loadCals(p: string) { try { cals[p] = (await api('/api/agenda/sync', { provider: p, action: 'calendars' })).calendars } catch (e: any) { show(e.message, 'err') } }
async function syncAct(p: string, action: string, calendarId?: string) { if (action === 'disconnect' && !confirm('Koppeling verwijderen? Events in de externe agenda blijven staan.')) return; busy.value = true; try { const r = await api('/api/agenda/sync', { provider: p, action, calendarId }); show(action === 'disconnect' ? 'Ontkoppeld' : `Gesynchroniseerd: ${r.pushed ?? 0} verstuurd, ${r.imported ?? 0} geïmporteerd`); await Promise.all([refreshSync(), refresh()]) } catch (e: any) { show(e.message, 'err') } finally { busy.value = false } }
onMounted(() => { const k = useRoute().query.koppeling; if (k) show(k === 'ok' ? 'Agenda gekoppeld' : 'Koppelen mislukt', k === 'ok' ? 'ok' : 'err') })
// koppelen
const showLink = ref(false), link = reactive({ url: '', webcal: '' })
async function loadLink(regenerate = false) { Object.assign(link, await api('/api/agenda/link', { regenerate })) }
async function toggleLink() { showLink.value = !showLink.value; if (showLink.value && !link.url) await loadLink() }
async function regen() { if (!confirm('Oude link stopt met werken. Doorgaan?')) return; await loadLink(true); show('Nieuwe link gemaakt') }
async function copy() { try { await navigator.clipboard.writeText(link.url); show('Link gekopieerd') } catch { show('Kopiëren mislukt – selecteer de link handmatig', 'err') } }
const enc = (s: string) => encodeURIComponent(s)
const outlookLive = computed(() => `https://outlook.live.com/calendar/0/addfromweb?url=${enc(link.url)}&name=Freshchoi%20OS`)
const outlookWork = computed(() => `https://outlook.office.com/calendar/0/addfromweb?url=${enc(link.url)}&name=Freshchoi%20OS`)
const google = computed(() => `https://calendar.google.com/calendar/render?cid=${enc(link.webcal)}`)
</script>
