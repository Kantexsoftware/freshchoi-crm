<template>
  <div class="fixed z-[60] inset-x-3 top-16 sm:inset-x-auto sm:right-4 sm:w-[24rem] space-y-2 no-print" aria-live="polite">
    <div v-for="it in shown" :key="it.id" class="card p-3 border-l-4 border-brand shadow-lg" role="alert">
      <p class="font-semibold">{{ it.title }}</p>
      <p class="text-xs text-mute">{{ icon(it.channel) }} {{ it.channel === 'PORTAAL' ? 'Klantportaal' : it.channel === 'EMAIL' ? 'E-mail' : 'WhatsApp' }}</p>
      <div class="flex gap-2 mt-2"><button type="button" class="btn btn-primary btn-sm" @click="view(it)">Bekijk</button><button type="button" class="btn btn-ghost btn-sm" @click="later(it)">Later</button></div>
    </div>
    <div v-if="shown.length || prompt" class="flex gap-2 justify-end flex-wrap">
      <button v-if="extra" type="button" class="btn btn-ghost btn-sm bg-white shadow" @click="laterAll">+{{ extra }} meer · Alles later</button>
      <button type="button" class="btn btn-ghost btn-sm bg-white shadow" :aria-pressed="sound" @click="toggleSound">{{ sound ? '🔔 Geluid aan' : '🔕 Geluid uit' }}</button>
      <button v-if="prompt" type="button" class="btn btn-ghost btn-sm bg-white shadow" @click="enable">Meldingen aanzetten</button>
    </div>
  </div>
</template>
<script setup lang="ts">
const queue = ref<any[]>([]), seenLocal = new Set<number>(), sound = ref(false), prompt = ref(false), me = useMe()
const shown = computed(() => queue.value.slice(0, 1)), extra = computed(() => Math.max(0, queue.value.length - 1))
const laterAll = () => { const m = Math.max(...queue.value.map(x => x.id)); queue.value = []; $fetch("/api/notify/seen", { method: "POST", body: { id: m } }).catch(() => {}) }
const icon = (c: string) => c === 'EMAIL' ? '✉️' : c === 'PORTAAL' ? '🌐' : '🟢'
let es: EventSource | null = null, timer: any = null, audio: AudioContext | null = null
function beep() { if (!sound.value) return; try { audio ||= new AudioContext(); if (audio.state === 'suspended') audio.resume(); const o = audio.createOscillator(), g = audio.createGain(); o.type = 'sine'; o.frequency.value = 660; g.gain.value = 0.04; o.connect(g); g.connect(audio.destination); o.start(); o.frequency.setValueAtTime(880, audio.currentTime + 0.12); o.stop(audio.currentTime + 0.3) } catch {} }
function toggleSound() { sound.value = !sound.value; localStorage.setItem(`fc_sound_${me.value?.id}`, sound.value ? '1' : '0'); if (sound.value) beep() }
async function load() {
  try { const r = await $fetch<any>('/api/notify/feed'); const fresh = r.items.filter((i: any) => !seenLocal.has(i.id)); if (!fresh.length) return
    for (const i of fresh) { seenLocal.add(i.id); queue.value.push(i); if ('Notification' in window && Notification.permission === 'granted' && document.hidden) new Notification('Freshchoi OS', { body: i.title, icon: '/icon-192.png', tag: 'fc-' + i.id }) }
    beep(); refreshNuxtData('navcount') } catch {}
}
async function markSeen(id: number) { queue.value = queue.value.filter(x => x.id > id ? true : x.id !== id); await $fetch('/api/notify/seen', { method: 'POST', body: { id: Math.max(id, ...[...seenLocal].filter(n => !queue.value.some(q => q.id === n))) } }).catch(() => {}) }
const view = async (it: any) => { await markSeen(it.id); navigateTo(`/inbox?c=${it.key}`) }
const later = (it: any) => markSeen(it.id)
function b64(s: string) { const p = '='.repeat((4 - s.length % 4) % 4), b = (s + p).replace(/-/g, '+').replace(/_/g, '/'), r = atob(b); return Uint8Array.from([...r].map(c => c.charCodeAt(0))) }
async function subscribePush() { try { const reg = await navigator.serviceWorker.register('/push-sw.js', { scope: '/push-sw/' }), { key } = await $fetch<any>('/api/notify/vapid'); await navigator.serviceWorker.ready; const sub = await reg.pushManager.getSubscription() || await reg.pushManager.subscribe({ userVisibleOnly: true, applicationServerKey: b64(key) }); await $fetch('/api/notify/subscribe', { method: 'POST', body: { subscription: sub.toJSON() } }) } catch {} }
async function enable() { const p = await Notification.requestPermission(); prompt.value = false; if (p === 'granted') subscribePush() }
function poll() { if (!timer) timer = setInterval(() => { if (!document.hidden) load() }, 5000) }
onMounted(() => {
  if (!['BEHEER', 'KANTOOR'].includes(me.value?.role || '')) return
  sound.value = localStorage.getItem(`fc_sound_${me.value?.id}`) === '1'
  if ('Notification' in window) { if (Notification.permission === 'default') prompt.value = true; else if (Notification.permission === 'granted') subscribePush() }
  load()
  if ('EventSource' in window) { es = new EventSource('/api/notify/stream'); es.addEventListener('new', () => load()); es.onerror = () => poll() ; es.addEventListener('hello', () => { if (timer) { clearInterval(timer); timer = null } }) } else poll()
})
onBeforeUnmount(() => { es?.close(); if (timer) clearInterval(timer) })
</script>
