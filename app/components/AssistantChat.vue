<script setup lang="ts">
import { renderMd } from '~/utils/markdown'
const me = useMe()
interface Msg { id?: number; role: 'user' | 'assistant'; content: string; tools?: { name: string; ok: boolean }[] }
interface Act { id: number; kind: string; summary: string; state: string; result?: string }
const convs = ref<{ id: number; title: string }[]>([]), convId = ref<number | null>(null), msgs = ref<Msg[]>([]), acts = ref<Act[]>([])
const input = ref(''), busy = ref(false), err = ref(''), tools = ref<string[]>([]), showList = ref(false), scroller = ref<HTMLElement>(), ctrl = ref<AbortController | null>(null)
const prompts = computed(() => me.value?.role === 'MAGAZIJN' ? ['Wat moet er vandaag gepickt worden?', 'Tekorten voor zaterdag', 'Wat is de voorraad paksoi?'] : ['Wat moet er vandaag gepickt worden?', 'Welke klanten bestelden deze week nog niet?', 'Tekorten voor zaterdag', 'Maak een order voor Saigon Kitchen: 5 choisam'])
const loadList = async () => { try { convs.value = (await $fetch<any>('/api/assistant')).conversations } catch { /* */ } }
const open = async (id: number) => { const c: any = await $fetch(`/api/assistant/${id}`); convId.value = id; msgs.value = c.messages; acts.value = c.actions; showList.value = false; scrollDown() }
const fresh = () => { convId.value = null; msgs.value = []; acts.value = []; err.value = ''; showList.value = false }
const scrollDown = () => nextTick(() => { if (scroller.value) scroller.value.scrollTop = scroller.value.scrollHeight })
async function send(text?: string, regenerate = false) {
  const t = (text ?? input.value).trim(); if ((!t && !regenerate) || busy.value) return
  err.value = ''; busy.value = true; tools.value = []; if (!regenerate) { msgs.value.push({ role: 'user', content: t }); input.value = '' } else if (msgs.value.at(-1)?.role === 'assistant') msgs.value.pop()
  msgs.value.push({ role: 'assistant', content: '' }); const cur = msgs.value.length - 1; scrollDown()
  ctrl.value = new AbortController()
  try {
    const res = await fetch('/api/assistant/chat', { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ convId: convId.value, text: t, regenerate }), signal: ctrl.value.signal })
    if (!res.ok || !res.body) throw new Error((await res.json().catch(() => ({}))).statusMessage || `Fout ${res.status}`)
    const rd = res.body.getReader(), dec = new TextDecoder(); let buf = ''
    for (;;) {
      const { value, done } = await rd.read(); if (done) break
      buf += dec.decode(value, { stream: true }); let i: number
      while ((i = buf.indexOf('\n\n')) >= 0) {
        const blk = buf.slice(0, i); buf = buf.slice(i + 2); const ev = /^event: (.*)$/m.exec(blk)?.[1], data = /^data: (.*)$/m.exec(blk)?.[1]; if (!ev || !data) continue
        const d = JSON.parse(data)
        if (ev === 'hello') convId.value = d.convId
        else if (ev === 'delta') { msgs.value[cur]!.content += d.t; scrollDown() }
        else if (ev === 'tool') tools.value.push(d.name)
        else if (ev === 'action') acts.value.push({ id: d.id, kind: d.kind, summary: d.summary, state: d.state })
        else if (ev === 'error') err.value = d.message
      }
    }
  } catch (e: any) { if (e?.name !== 'AbortError') err.value = e?.message || 'Er ging iets mis' }
  busy.value = false; ctrl.value = null; if (!msgs.value[cur]?.content && !err.value) msgs.value.pop(); loadList(); scrollDown()
}
const stop = () => ctrl.value?.abort()
const regenerate = () => send('', true)
const copy = (t: string) => navigator.clipboard?.writeText(t)
async function act(a: Act, ok: boolean) { try { const r: any = await $fetch(`/api/assistant/actions/${a.id}/${ok ? 'confirm' : 'cancel'}`, { method: 'POST' }); a.state = ok ? 'DONE' : 'CANCELLED'; a.result = r.result || '' } catch (e: any) { err.value = e?.statusMessage || 'Actie mislukt' } }
const rename = async (c: { id: number; title: string }) => { const t = prompt('Nieuwe naam', c.title); if (t) { await $fetch(`/api/assistant/${c.id}`, { method: 'PUT', body: { title: t } }); loadList() } }
const remove = async (c: { id: number }) => { if (confirm('Gesprek verwijderen?')) { await $fetch(`/api/assistant/${c.id}`, { method: 'DELETE' }); if (convId.value === c.id) fresh(); loadList() } }
onMounted(loadList)
const pendingFor = (i: number) => (i === msgs.value.length - 1 ? acts.value.filter(a => a.state === 'PENDING' || a.state === 'DONE' || a.state === 'CANCELLED') : [])
</script>
<template>
  <div class="flex flex-col h-full min-h-0" data-testid="assistant">
    <div class="flex items-center gap-2 p-2 border-b border-line">
      <button type="button" class="btn btn-ghost btn-sm" @click="showList = !showList">☰ Gesprekken</button>
      <button type="button" class="btn btn-ghost btn-sm" @click="fresh">+ Nieuw</button>
    </div>
    <ul v-if="showList" class="max-h-56 overflow-auto border-b border-line divide-y divide-line">
      <li v-for="c in convs" :key="c.id" class="flex items-center gap-1 px-2 py-1"><button type="button" class="flex-1 text-left truncate min-h-11" @click="open(c.id)">{{ c.title }}</button><button type="button" class="btn btn-ghost btn-sm" aria-label="Hernoemen" @click="rename(c)">✎</button><button type="button" class="btn btn-ghost btn-sm" aria-label="Verwijderen" @click="remove(c)">🗑</button></li>
      <li v-if="!convs.length" class="p-3 text-mute text-sm">Nog geen gesprekken.</li>
    </ul>
    <div ref="scroller" class="flex-1 min-h-0 overflow-auto p-3 space-y-3">
      <div v-if="!msgs.length" class="text-center py-6 space-y-3"><AiOrb :size="56" /><p class="font-heading font-semibold">Waarmee kan ik helpen?</p><p class="text-sm text-mute">Ik zoek in jullie eigen orders, klanten en voorraad. Aanpassingen doe ik alleen na jouw klik op Bevestig.</p>
        <div class="flex flex-wrap gap-2 justify-center"><button v-for="p in prompts" :key="p" type="button" class="rounded-full border border-line bg-white px-3 min-h-11 text-sm hover:bg-brand-50" @click="send(p)">{{ p }}</button></div></div>
      <template v-for="(m, i) in msgs" :key="i">
        <div v-if="m.role === 'user'" class="flex justify-end"><div class="max-w-[85%] rounded-2xl rounded-br-sm bg-leaf text-white px-3 py-2 whitespace-pre-wrap">{{ m.content }}</div></div>
        <div v-else class="flex gap-2"><div class="shrink-0 mt-1"><AiOrb :size="24" /></div>
          <div class="max-w-[90%]"><div class="rounded-2xl rounded-tl-sm bg-white border border-line px-3 py-2 md-body" v-html="renderMd(m.content)" />
            <p v-if="busy && i === msgs.length - 1 && !m.content" class="text-sm text-mute flex items-center gap-2 mt-1">AI denkt mee… <span v-if="tools.length">({{ tools.at(-1) }})</span></p>
            <div v-for="a in pendingFor(i)" :key="a.id" class="mt-2 rounded-xl border border-brand/40 bg-brand-50 p-2 text-sm" role="group" aria-label="Bevestig actie">
              <p class="font-semibold">⚡ Voorgestelde actie</p><p>{{ a.summary }}</p>
              <div v-if="a.state === 'PENDING'" class="flex gap-2 mt-2"><button type="button" class="btn btn-primary btn-sm" @click="act(a, true)">Bevestig</button><button type="button" class="btn btn-ghost btn-sm" @click="act(a, false)">Annuleer</button></div>
              <p v-else class="text-xs mt-1">{{ a.state === 'DONE' ? '✓ ' + (a.result || 'Uitgevoerd') : 'Geannuleerd' }}</p></div>
            <div v-if="m.content && !busy" class="flex gap-1 mt-1"><button type="button" class="btn btn-ghost btn-sm" @click="copy(m.content)">Kopieer</button><button v-if="i === msgs.length - 1" type="button" class="btn btn-ghost btn-sm" @click="regenerate">Opnieuw</button></div></div></div>
      </template>
      <p v-if="err" class="text-red-700 text-sm" role="alert">{{ err }}</p>
    </div>
    <form class="p-2 border-t border-line flex gap-2 items-end bg-white" @submit.prevent="send()">
      <textarea v-model="input" rows="1" class="input flex-1 min-h-12 max-h-32" placeholder="Stel een vraag…" aria-label="Vraag aan de assistent" @keydown.enter.exact.prevent="send()" />
      <button v-if="busy" type="button" class="btn btn-ghost min-h-12" @click="stop">■ Stop</button>
      <button v-else type="submit" class="btn btn-primary min-h-12" :disabled="!input.trim()">Verstuur</button>
    </form>
  </div>
</template>
<style scoped>
.md-body :deep(p) { margin: 0 0 .4rem } .md-body :deep(ul), .md-body :deep(ol) { margin: .2rem 0 .4rem 1.2rem; list-style: revert } .md-body :deep(code) { background: #f3f3ee; padding: 0 .25rem; border-radius: 4px }
</style>
