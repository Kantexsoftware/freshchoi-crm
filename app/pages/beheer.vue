<template>
  <div class="max-w-3xl space-y-5">
    <h1 class="text-2xl sm:text-3xl font-bold">Beheer</h1>
    <Skel v-if="!s" />
    <template v-else>
    <section class="card p-4 space-y-3"><h2 class="font-heading font-semibold text-lg">Gebruikers</h2>
      <ul class="divide-y divide-line"><li v-for="u in users" :key="u.id" class="py-2 flex flex-wrap items-center gap-2"><span class="flex-1 min-w-48"><b>{{ u.name }}</b><span class="block text-sm text-mute">{{ u.email }}</span></span>
        <select :value="u.role" class="input !w-auto" :aria-label="`Rol ${u.name}`" @change="e => upd(u, { role: (e.target as HTMLSelectElement).value })"><option value="BEHEER">Beheer</option><option value="KANTOOR">Kantoor</option><option value="MAGAZIJN">Magazijn</option></select>
        <span class="text-xs" :class="u.locked ? 'text-bad' : 'text-mute'">{{ u.locked ? 'PIN geblokkeerd' : u.hasPin ? 'PIN ingesteld' : 'geen PIN' }}</span><button class="btn btn-ghost btn-sm" @click="resetPin(u)">{{ u.hasPin ? 'PIN resetten' : 'PIN instellen' }}</button><button class="btn btn-ghost btn-sm" @click="upd(u, { active: !u.active })">{{ u.active ? 'Deactiveren' : 'Activeren' }}</button></li></ul>
      <form class="grid sm:grid-cols-4 gap-2 items-end" @submit.prevent="addUser"><div class="sm:col-span-1"><label class="label" for="un">Naam</label><input id="un" v-model="nu.name" class="input" required></div><div class="sm:col-span-1"><label class="label" for="ue">E-mail</label><input id="ue" v-model="nu.email" type="email" class="input" required></div><div><label class="label" for="ur">Rol</label><select id="ur" v-model="nu.role" class="input"><option value="MAGAZIJN">Magazijn</option><option value="KANTOOR">Kantoor</option><option value="BEHEER">Beheer</option></select></div><button class="btn btn-primary">Toevoegen</button></form></section>

    <div v-if="newPin" class="card p-4 border-2 border-brand" role="alert"><p class="font-semibold">Nieuwe PIN voor {{ newPin.name }}: <span class="num text-2xl tracking-widest">{{ newPin.pin }}</span></p><p class="text-sm text-mute">Wordt maar één keer getoond. Geef hem veilig door aan de gebruiker.</p><button class="btn btn-ghost btn-sm" @click="newPin = null">Verberg</button></div>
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

    <form class="card p-4 space-y-3" @submit.prevent="save(['evolution.baseUrl','evolution.instance','evolution.apiKey'])"><h2 class="font-heading font-semibold text-lg">WhatsApp (Evolution API)</h2>
      <div class="grid sm:grid-cols-2 gap-3"><div><label class="label" for="eu">Base-URL</label><input id="eu" v-model="f['evolution.baseUrl']" class="input"></div><div><label class="label" for="ei">Instance-naam</label><input id="ei" v-model="f['evolution.instance']" class="input"></div><div><label class="label" for="ek">Global API-key</label><input id="ek" v-model="f['evolution.apiKey']" type="password" autocomplete="off" class="input" :placeholder="s['evolution.apiKey'].set ? s['evolution.apiKey'].masked : 'niet ingesteld'"></div></div>
      <div class="flex flex-wrap gap-2"><button class="btn btn-primary">Opslaan</button><button type="button" class="btn btn-secondary" @click="evo('status')">Status</button><button type="button" class="btn btn-secondary" @click="evo('create')">Instance aanmaken</button><button type="button" class="btn btn-secondary" @click="evo('qr')">Koppel-QR tonen</button><button type="button" class="btn btn-secondary" @click="evo('webhook')">Webhook registreren</button></div>
      <p v-if="evoMsg" role="status" class="text-sm">{{ evoMsg }}</p><img v-if="qr" :src="qr.startsWith('data:') ? qr : `data:image/png;base64,${qr}`" alt="WhatsApp koppel-QR" class="w-56 h-56 border border-line rounded-xl">
      <div class="flex gap-2 items-end"><div class="flex-1"><label class="label" for="tn">Testbericht naar nummer</label><input id="tn" v-model="testNr" class="input" placeholder="+31612345678"></div><button type="button" class="btn btn-ghost" @click="evo('test')">Verstuur</button></div></form>

    <form class="card p-4 space-y-3" @submit.prevent="save(['wefact.url','wefact.apiKey'])"><h2 class="font-heading font-semibold text-lg">WeFact</h2><p class="text-sm text-mute">Zonder API-key blijft de bon gesimuleerd.</p>
      <div class="grid sm:grid-cols-2 gap-3"><div><label class="label" for="wu">API-URL</label><input id="wu" v-model="f['wefact.url']" class="input"></div><div><label class="label" for="wk">API-key</label><input id="wk" v-model="f['wefact.apiKey']" type="password" autocomplete="off" class="input" :placeholder="s['wefact.apiKey'].set ? s['wefact.apiKey'].masked : 'niet ingesteld'"></div></div>
      <div class="flex flex-wrap gap-2"><button class="btn btn-primary">Opslaan</button><button type="button" class="btn btn-secondary" @click="wfImp('debtors')">Klanten importeren</button><button type="button" class="btn btn-secondary" @click="wfImp('products')">Producten/prijzen importeren</button></div></form>

    <section class="card p-4 space-y-2"><h2 class="font-heading font-semibold text-lg">Mail</h2><p class="text-sm text-mute">SMTP: {{ s.smtp.configured ? 'ingesteld (' + s.smtp.host + ')' : 'niet ingesteld' }} · site-URL {{ s.siteUrl }}</p></section>
    <section class="card p-4 space-y-3"><h2 class="font-heading font-semibold text-lg">Demo-data</h2><p class="text-mute">Zet klanten, producten, orders en berichten terug naar de startsituatie. Gebruikers blijven behouden. Alle data is fictief.</p><button class="btn btn-danger" :disabled="busy" @click="reset">{{ busy ? 'Bezig…' : 'Reset demo' }}</button></section>
    </template>
  </div>
</template>
<script setup lang="ts">
const { show } = useToast(); const busy = ref(false)
const { data: s, refresh } = await useFetch<any>('/api/settings'); const { data: users, refresh: ru } = await useFetch<any[]>('/api/users')
const f = reactive<Record<string, any>>({}); watchEffect(() => { if (s.value) for (const [k, v] of Object.entries(s.value)) if (typeof v === 'string' && !(k in f)) f[k] = v })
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
const evoMsg = ref(''), qr = ref(''), testNr = ref('')
async function evo(action: string) { evoMsg.value = ''; qr.value = ''; try { const r = await api('/api/settings/evolution', { action, number: testNr.value }); if (!r.configured && r.configured !== undefined) evoMsg.value = 'Niet geconfigureerd'; else if (action === 'status') evoMsg.value = r.exists ? `Instance ${r.instance}: ${r.state || 'onbekend'} · webhook ${r.webhook?.url ? 'ingesteld' : 'niet ingesteld'}` : 'Instance bestaat nog niet'; else if (action === 'qr') { qr.value = r.base64 || ''; evoMsg.value = qr.value ? 'Scan met WhatsApp → Gekoppelde apparaten' : 'Geen QR (al gekoppeld?)' } else evoMsg.value = 'Gelukt' } catch (e: any) { evoMsg.value = e.message } }
async function wfImp(what: string) { try { const r = await api('/api/wefact-import', { what }); show(`${r.created} nieuw, ${r.updated} bijgewerkt`) } catch (e: any) { show(e.message, 'err') } }
async function logo(e: Event) { const file = (e.target as HTMLInputElement).files?.[0]; if (!file) return; const fd = new FormData(); fd.append('file', file); fd.append('kind', 'logo'); await $fetch('/api/upload', { method: 'POST', body: fd }); await refresh() }
async function reset() { if (!confirm('Alle demo-data terugzetten?')) return; busy.value = true; try { await api('/api/admin/reset'); await clearNuxtData(); show('Demo is gereset') } catch (e: any) { show(e.message, 'err') } finally { busy.value = false } }
</script>
