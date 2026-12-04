<template>
  <div class="grid gap-5 xl:grid-cols-2 2xl:grid-cols-3 items-start [&>*:first-child]:xl:col-span-full">
    <h1 class="text-2xl sm:text-3xl font-bold">Beheer</h1>
    <Skel v-if="!s" />
    <template v-else>
    <section class="card p-4 space-y-3"><h2 class="font-heading font-semibold text-lg">Gebruikers</h2>
      <ul class="divide-y divide-line"><li v-for="u in users" :key="u.id" class="py-2 flex flex-wrap items-center gap-2"><span class="flex-1 min-w-48"><b>{{ u.name }}</b><span class="block text-sm text-mute">{{ u.email }}</span></span>
        <select :value="u.role" class="input !w-auto" :aria-label="`Rol ${u.name}`" @change="e => upd(u, { role: (e.target as HTMLSelectElement).value })"><option value="BEHEER">Beheer</option><option value="KANTOOR">Kantoor</option><option value="CHAUFFEUR">Chauffeur</option><option value="MAGAZIJN">Magazijn</option></select>
        <span class="text-xs" :class="u.locked ? 'text-bad' : 'text-mute'">{{ u.locked ? 'PIN geblokkeerd' : u.hasPin ? 'PIN ingesteld' : 'geen PIN' }}</span><button class="btn btn-ghost btn-sm" @click="resetPin(u)">{{ u.hasPin ? 'PIN resetten' : 'PIN instellen' }}</button><button class="btn btn-ghost btn-sm" @click="upd(u, { active: !u.active })">{{ u.active ? 'Deactiveren' : 'Activeren' }}</button></li></ul>
      <form class="grid sm:grid-cols-4 gap-2 items-end" @submit.prevent="addUser"><div class="sm:col-span-1"><label class="label" for="un">Naam</label><input id="un" v-model="nu.name" class="input" required></div><div class="sm:col-span-1"><label class="label" for="ue">E-mail</label><input id="ue" v-model="nu.email" type="email" class="input" required></div><div><label class="label" for="ur">Rol</label><select id="ur" v-model="nu.role" class="input"><option value="CHAUFFEUR">Chauffeur</option><option value="MAGAZIJN">Magazijn</option><option value="KANTOOR">Kantoor</option><option value="BEHEER">Beheer</option></select></div><button class="btn btn-primary">Toevoegen</button></form></section>

    <div v-if="newPin" class="card p-4 border-2 border-brand" role="alert"><p class="font-semibold">Nieuwe PIN voor {{ newPin.name }}: <span class="num text-2xl tracking-widest">{{ newPin.pin }}</span></p><p class="text-sm text-mute">Wordt maar één keer getoond. Geef hem veilig door aan de gebruiker.</p><button class="btn btn-ghost btn-sm" @click="newPin = null">Verberg</button></div>
    <form class="card p-4 space-y-3" @submit.prevent="save(['ai.autoReply','ai.hours','ai.maxPerHour','ai.orderHours'])"><h2 class="font-heading font-semibold text-lg">AI-antwoorden in de inbox</h2>
      <div><label class="label" for="aar">Modus (per chat te overschrijven)</label><select id="aar" v-model="f['ai.autoReply']" class="input"><option value="MANUAL">Handmatig</option><option value="CONCEPT">Concept (handmatig versturen)</option><option value="AUTO">Automatisch versturen (alleen bekende klanten, hoge zekerheid)</option></select></div>
      <div class="grid grid-cols-2 gap-3"><div><label class="label" for="aah">Werktijden (uu:mm-uu:mm)</label><input id="aah" v-model="f['ai.hours']" class="input"></div><div><label class="label" for="aam">Max. AI-berichten per chat per uur</label><input id="aam" v-model="f['ai.maxPerHour']" class="input" inputmode="numeric"></div></div>
      <div><label class="label" for="aao">Besteltijden (tekst voor klanten)</label><input id="aao" v-model="f['ai.orderHours']" class="input"></div>
      <p class="text-sm text-mute">Demo-klanten krijgen nooit automatisch een bericht. Bij klachten of onzekerheid staat de chat op “Mens nodig”.</p><button class="btn btn-primary">Opslaan</button></form>
    <form class="card p-4 space-y-3" @submit.prevent="save(['portal.editMinutes','portal.autoConfirm'])"><h2 class="font-heading font-semibold text-lg">Klantportaal</h2>
      <div><label class="label" for="pem">Wijzigtermijn (minuten)</label><input id="pem" v-model="f['portal.editMinutes']" class="input" inputmode="numeric"></div>
      <div><label class="label" for="pac">Nieuwe portaalbestelling</label><select id="pac" v-model="f['portal.autoConfirm']" class="input"><option value="0">Kantoor bevestigt handmatig</option><option value="1">Automatisch bevestigen</option></select></div>
      <button class="btn btn-primary">Opslaan</button></form>
    <form class="card p-4 space-y-3" @submit.prevent="save(['wa.mode','wa.allowlist'])"><h2 class="font-heading font-semibold text-lg">WhatsApp: welke berichten verwerken</h2>
      <p class="text-sm text-mute">Privacy: berichten van groepen, status, eigen berichten en onbekende nummers worden nooit opgeslagen of naar AI gestuurd (tenzij u "Alle berichten" kiest).</p>
      <div><label class="label" for="wam">Verwerken</label><select id="wam" v-model="f['wa.mode']" class="input"><option value="KLANTEN">Alleen bekende klanten + toegestane testnummers</option><option value="ALLES">Alle berichten (niet aanbevolen bij persoonlijk nummer)</option></select></div>
      <div><label class="label" for="wal">Extra toegestane nummers (komma-gescheiden)</label><textarea id="wal" v-model="f['wa.allowlist']" class="input" rows="2" /></div>
      <p class="text-sm text-mute">Genegeerd: <b>{{ s?.['wa.ignored'] || 0 }}</b> · Laatste webhook ontvangen: <b>{{ s?.['wa.lastWebhook'] ? new Date(s['wa.lastWebhook']).toLocaleString('nl-NL') : 'nog niet' }}</b></p>
      <button class="btn btn-primary">Opslaan</button></form>
    <form class="card p-4 space-y-3" @submit.prevent="save(tplKeys.map(t => t[0]))"><h2 class="font-heading font-semibold text-lg">Berichtsjablonen bezorging</h2>
      <p class="text-sm text-mute">Variabelen: {klant} {order} {dag} {van} {tot} {link} {pakbon}</p>
      <div v-for="t in tplKeys" :key="t[0]"><label class="label" :for="t[0]">{{ t[1] }}</label><textarea :id="t[0]" v-model="f[t[0]]" class="input" rows="2" /></div>
      <button class="btn btn-primary">Sjablonen opslaan</button></form>
    <form class="card p-4 space-y-3" @submit.prevent="save(['company.name','company.address','company.kvk','company.btw','company.email','company.phone','delivery.cutoff','vat.default','numbering.order','numbering.invoice'])"><h2 class="font-heading font-semibold text-lg">Bedrijf & nummering</h2>
      <div class="grid sm:grid-cols-2 gap-3"><div v-for="[k, l] in company" :key="k"><label class="label" :for="k">{{ l }}</label><input :id="k" v-model="f[k]" class="input"></div></div>
      <div class="flex flex-wrap items-center gap-3"><label class="label !mb-0" for="logo">Logo</label><input id="logo" type="file" accept="image/*" class="min-h-12 py-3" @change="logo"><img v-if="s['company.logo']" :src="`/api/files/${s['company.logo']}`" alt="Logo" class="h-10"></div>
      <button class="btn btn-primary">Opslaan</button></form>

    <form class="card p-4 space-y-3" @submit.prevent="save(['ai.baseUrl','ai.model','ai.apiKey','ai.intake','ai.product','ai.reply','ai.summary'])"><h2 class="font-heading font-semibold text-lg">AI (Hermes)</h2>
      <p class="text-sm" :class="s['ai.configured'] ? 'text-leaf' : 'text-mute'">{{ s['ai.configured'] ? 'Geconfigureerd · model ' + s['ai.model'] : 'Niet geconfigureerd – regelparser blijft actief.' }}</p>
      <div class="grid sm:grid-cols-2 gap-3"><div><label class="label" for="ab">Base-URL (OpenAI-compatibel)</label><input id="ab" v-model="f['ai.baseUrl']" class="input" placeholder="https://…/v1"></div><div><label class="label" for="am">Model</label><input id="am" v-model="f['ai.model']" class="input"></div>
        <div><label class="label" for="ak">API-key</label><input id="ak" v-model="f['ai.apiKey']" type="password" autocomplete="off" class="input" :placeholder="s['ai.apiKey'].set ? s['ai.apiKey'].masked : 'niet ingesteld'"></div></div>
      <label v-for="[k, l] in aiToggles" :key="k" class="flex items-center gap-3 min-h-12"><input v-model="f[k]" type="checkbox" true-value="1" false-value="0" class="w-6 h-6">{{ l }}</label>
      <div class="flex flex-wrap gap-2 items-center"><button class="btn btn-primary">Opslaan</button><button type="button" class="btn btn-secondary" :disabled="aiBusy" @click="aiTest">{{ aiBusy ? 'AI denkt mee…' : 'Test verbinding' }}</button><span v-if="aiRes" role="status" :class="aiRes.ok ? 'text-leaf' : 'text-bad'">{{ aiRes.ok ? `Verbonden (${aiRes.ms} ms)` : aiRes.error }}</span></div></form>

    <section class="card p-4 space-y-3" aria-labelledby="wah">
      <h2 id="wah" class="font-heading font-semibold text-lg">WhatsApp koppelen</h2>
      <div v-if="wa.state === 'open'" class="text-center space-y-3 py-4" role="status"><p class="text-xl font-heading font-semibold text-leaf-700">✅ Gekoppeld{{ wa.number ? ' met ' + wa.number : '' }}</p><p v-if="wa.profileName" class="text-mute">{{ wa.profileName }}</p>
        <div class="flex flex-wrap gap-2 justify-center"><button type="button" class="btn btn-secondary" :disabled="waBusy" @click="waLogout">Ontkoppelen</button></div></div>
      <div v-else class="text-center space-y-3">
        <p class="text-mute">Open WhatsApp op je telefoon → Instellingen → Gekoppelde apparaten → Apparaat koppelen en scan deze QR-code.</p>
        <div class="mx-auto w-[min(80vw,320px)] aspect-square rounded-2xl border border-line bg-white p-2 flex items-center justify-center">
          <img v-if="wa.base64" :src="wa.base64.startsWith('data:') ? wa.base64 : `data:image/png;base64,${wa.base64}`" alt="WhatsApp koppel-QR" class="w-full h-full">
          <span v-else-if="waErr" class="text-bad text-sm px-4">{{ waErr }}</span><span v-else class="text-mute">QR-code laden…</span></div>
        <div class="flex flex-wrap gap-2 justify-center"><button type="button" class="btn btn-primary" :disabled="waBusy" @click="waAuto">Nieuwe QR</button></div>
        <p class="text-xs text-mute">De QR ververst automatisch elke 20 seconden.</p></div>
    </section>
    <details class="card p-4"><summary class="font-heading font-semibold cursor-pointer min-h-11 flex items-center">Geavanceerd (WhatsApp-server)</summary>
    <form class="space-y-3 mt-3" @submit.prevent="save(['evolution.baseUrl','evolution.instance','evolution.apiKey'])">
      <div class="grid sm:grid-cols-2 gap-3"><div><label class="label" for="eu">Base-URL</label><input id="eu" v-model="f['evolution.baseUrl']" class="input"></div><div><label class="label" for="ei">Instance-naam</label><input id="ei" v-model="f['evolution.instance']" class="input"></div><div><label class="label" for="ek">Global API-key</label><input id="ek" v-model="f['evolution.apiKey']" type="password" autocomplete="off" class="input" :placeholder="s['evolution.apiKey'].set ? s['evolution.apiKey'].masked : 'niet ingesteld'"></div></div>
      <div class="flex flex-wrap gap-2"><button class="btn btn-primary">Opslaan</button><button type="button" class="btn btn-secondary" @click="evo('status')">Status</button><button type="button" class="btn btn-secondary" @click="evo('create')">Instance aanmaken</button><button type="button" class="btn btn-secondary" @click="evo('qr')">Koppel-QR tonen</button><button type="button" class="btn btn-secondary" @click="evo('webhook')">Webhook registreren</button></div>
      <p v-if="evoMsg" role="status" class="text-sm">{{ evoMsg }}</p>
      <div class="flex gap-2 items-end"><div class="flex-1"><label class="label" for="tn">Testbericht naar nummer</label><input id="tn" v-model="testNr" class="input" placeholder="+31612345678"></div><button type="button" class="btn btn-ghost" @click="evo('test')">Verstuur</button></div></form>
    </details>

    <form class="card p-4 space-y-3" @submit.prevent="save(['wefact.url','wefact.apiKey'])"><h2 class="font-heading font-semibold text-lg">WeFact</h2><p class="text-sm text-mute">Zonder API-key blijft de bon gesimuleerd.</p>
      <div class="grid sm:grid-cols-2 gap-3"><div><label class="label" for="wu">API-URL</label><input id="wu" v-model="f['wefact.url']" class="input"></div><div><label class="label" for="wk">API-key</label><input id="wk" v-model="f['wefact.apiKey']" type="password" autocomplete="off" class="input" :placeholder="s['wefact.apiKey'].set ? s['wefact.apiKey'].masked : 'niet ingesteld'"></div></div>
      <div class="flex flex-wrap gap-2"><button class="btn btn-primary">Opslaan</button><button type="button" class="btn btn-secondary" :disabled="wfBusy" @click="wfTest">{{ wfBusy ? 'Testen…' : 'Test verbinding' }}</button><button type="button" class="btn btn-secondary" @click="wfImp('debtors')">Klanten importeren</button><button type="button" class="btn btn-secondary" @click="wfImp('products')">Producten/prijzen importeren</button></div><p v-if="wfMsg" role="status" class="text-sm font-medium" :class="wfOk ? 'text-leaf-700' : 'text-bad'">{{ wfMsg }}</p></form>

    <section class="card p-4 space-y-2"><h2 class="font-heading font-semibold text-lg">Mail</h2><p class="text-sm text-mute">SMTP: {{ s.smtp.configured ? 'ingesteld (' + s.smtp.host + ')' : 'niet ingesteld' }} · site-URL {{ s.siteUrl }}</p></section>
    <section class="card p-4 space-y-3" aria-labelledby="tvh"><h2 id="tvh" class="font-heading font-semibold text-lg">TV-scherm (magazijn)</h2>
      <p class="text-mute text-sm">Kiosk-weergave voor een wandscherm op <code>/tv</code>. Het token geeft alleen leestoegang tot totalen (geen prijzen of contactgegevens) en is altijd in te trekken. Het token wordt één keer getoond.</p>
      <p class="text-sm">Status: <b>{{ tv.active ? 'actief' : 'niet actief' }}</b><span v-if="tv.createdAt"> · aangemaakt {{ new Date(tv.createdAt).toLocaleString('nl-NL') }}</span></p>
      <div v-if="tvUrl" class="rounded-xl bg-brand-50 border border-brand/40 p-2 text-sm break-all"><p class="font-semibold">TV-link (kopieer nu, wordt niet opnieuw getoond):</p><code data-testid="tv-url">{{ tvUrl }}</code><p class="mt-1 text-mute">Tip: voeg <code>&amp;rotate=20</code> toe om elke 20 s te wisselen tussen twee schermen.</p></div>
      <div class="flex gap-2 flex-wrap"><button class="btn btn-primary" type="button" @click="tvMake">{{ tv.active ? 'Nieuw token (oude vervalt)' : 'Token genereren' }}</button><button v-if="tv.active" class="btn btn-ghost" type="button" @click="tvRevokeNow">Intrekken</button></div></section>
    <section class="card p-4 space-y-3"><h2 class="font-heading font-semibold text-lg">Demo-data verwijderen</h2><p class="text-mute">Verwijdert alle demo-klanten met hun orders, berichten en facturen. Producten, gebruikers, instellingen en alle echte (live) berichten en orders blijven staan. Daarna wordt er nooit meer demo-data geladen.</p><button class="btn btn-danger" :disabled="busy" @click="purge">Demo-data verwijderen…</button></section>
    </template>
  </div>
</template>
<script setup lang="ts">
const { show } = useToast(); const busy = ref(false)
const { data: s, refresh } = await useFetch<any>('/api/settings'); const { data: users, refresh: ru } = await useFetch<any[]>('/api/users')
const f = reactive<Record<string, any>>({}); watchEffect(() => { if (s.value) for (const [k, v] of Object.entries(s.value)) if (typeof v === 'string' && !(k in f)) f[k] = v })
const tplKeys = [['msg.moment', 'Bezorgmoment'], ['msg.onderweg', 'Onderweg'], ['msg.bijna', 'Bijna er'], ['msg.afgeleverd', 'Afgeleverd']]
const company = [['company.name', 'Bedrijfsnaam'], ['company.address', 'Adres'], ['company.kvk', 'KvK'], ['company.btw', 'BTW-nummer'], ['company.email', 'E-mail'], ['company.phone', 'Telefoon'], ['delivery.cutoff', 'Cut-off bestellen'], ['vat.default', 'Standaard btw %'], ['numbering.order', 'Order-prefix'], ['numbering.invoice', 'Bon-prefix']]
const aiToggles = [['ai.intake', 'Orders uit berichten herkennen met AI'], ['ai.product', 'Product toevoegen met AI'], ['ai.reply', 'AI-antwoordsuggesties in inbox'], ['ai.summary', 'AI-samenvatting op dashboard']]
async function save(keys: string[]) { const b: any = {}; for (const k of keys) if (k in f) b[k] = f[k] ?? ''; try { await api('/api/settings', b, 'PUT'); for (const k of keys) if (k.endsWith('apiKey')) f[k] = ''; show('Instellingen opgeslagen'); await refresh() } catch (e: any) { show(e.message, 'err') } }
const newPin = ref<{ name: string; pin: string } | null>(null)
async function resetPin(u: any) { if (!confirm(`PIN van ${u.name} nieuw genereren?`)) return; try { const r = await api(`/api/users/${u.id}/pin`, {}); newPin.value = { name: u.name, pin: r.pin }; await ru() } catch (e: any) { show(e.message, 'err') } }
const nu = reactive({ name: '', email: '', role: 'MAGAZIJN' })
async function addUser() { try { await api('/api/users', nu); nu.name = nu.email = ''; show('Gebruiker toegevoegd'); await ru() } catch (e: any) { show(e.message, 'err') } }
async function upd(u: any, d: any) { try { await api(`/api/users/${u.id}`, d, 'PUT'); await ru() } catch (e: any) { show(e.message, 'err') } }
const aiBusy = ref(false), aiRes = ref<any>(null)
async function aiTest() { aiBusy.value = true; try { aiRes.value = await api('/api/ai/test', {}) } finally { aiBusy.value = false } }
const wa = reactive<any>({ state: '', base64: '', number: '', profileName: '' }), waBusy = ref(false), waErr = ref('')
let waTimer: any
async function waAuto() { waBusy.value = true; try { const r = await api('/api/settings/evolution', { action: 'auto' }); waErr.value = r.error || (r.configured === false ? 'WhatsApp-server is nog niet ingesteld (zie Geavanceerd).' : ''); Object.assign(wa, { state: r.state || '', base64: r.base64 || '', number: r.number || '', profileName: r.profileName || '' }) } catch (e: any) { waErr.value = e.message } finally { waBusy.value = false } }
async function waLogout() { if (!confirm('WhatsApp ontkoppelen?')) return; waBusy.value = true; try { await api('/api/settings/evolution', { action: 'logout' }); wa.state = 'close' } catch (e: any) { evoMsg.value = e.message } finally { waBusy.value = false } await waAuto() }
onMounted(() => { waAuto(); waTimer = setInterval(() => { if (!waBusy.value) waAuto() }, 20000) })
onBeforeUnmount(() => clearInterval(waTimer))
const evoMsg = ref(''), qr = ref(''), testNr = ref('')
async function evo(action: string) { evoMsg.value = ''; qr.value = ''; try { const r = await api('/api/settings/evolution', { action, number: testNr.value }); if (!r.configured && r.configured !== undefined) evoMsg.value = 'Niet geconfigureerd'; else if (action === 'status') evoMsg.value = r.exists ? `Instance ${r.instance}: ${r.state || 'onbekend'} · webhook ${r.webhook?.url ? 'ingesteld' : 'niet ingesteld'}` : 'Instance bestaat nog niet'; else if (action === 'qr') { qr.value = r.base64 || ''; evoMsg.value = qr.value ? 'Scan met WhatsApp → Gekoppelde apparaten' : 'Geen QR (al gekoppeld?)' } else evoMsg.value = 'Gelukt' } catch (e: any) { evoMsg.value = e.message } }
const wfBusy = ref(false), wfMsg = ref(''), wfOk = ref(false)
async function wfTest() { wfBusy.value = true; try { const r = await api('/api/wefact/test', {}); wfMsg.value = r.message; wfOk.value = r.ok } catch (e: any) { wfMsg.value = e.message; wfOk.value = false } finally { wfBusy.value = false } }
async function wfImp(what: string) { try { const r = await api('/api/wefact-import', { what }); show(`${r.created} nieuw, ${r.updated} bijgewerkt`) } catch (e: any) { show(e.message, 'err') } }
async function logo(e: Event) { const file = (e.target as HTMLInputElement).files?.[0]; if (!file) return; const fd = new FormData(); fd.append('file', file); fd.append('kind', 'logo'); await $fetch('/api/upload', { method: 'POST', body: fd }); await refresh() }
const tv = ref<{ active: boolean; createdAt: string | null }>({ active: false, createdAt: null }), tvUrl = ref('')
const tvLoad = async () => { tv.value = await $fetch('/api/admin/tv') }; onMounted(tvLoad)
async function tvMake() { const r: any = await api('/api/admin/tv', { action: 'create' }); tvUrl.value = r.url; await tvLoad() }
async function tvRevokeNow() { if (!confirm('TV-token intrekken? Het scherm stopt direct.')) return; await api('/api/admin/tv', { action: 'revoke' }); tvUrl.value = ''; await tvLoad() }
async function purge() {
  busy.value = true
  try {
    const d = await api('/api/admin/demo-purge', { apply: false }); const c = d.counts
    if (!confirm(`Dit verwijdert definitief ${c.klanten} demo-klanten, ${c.orders} orders, ${c.berichten} berichten en ${c.facturen} facturen.\n${c.echteBerichtenLosgekoppeld} echte berichten blijven staan.\n\nDoorgaan?`)) return
    await api('/api/admin/demo-purge', { apply: true, confirm: 'VERWIJDER DEMO' }); await clearNuxtData(); show('Demo-data verwijderd – alleen live data')
  } catch (e: any) { show(e.message, 'err') } finally { busy.value = false }
}
</script>
