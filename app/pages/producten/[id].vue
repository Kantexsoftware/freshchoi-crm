<template>
  <div class="space-y-4">
    <NuxtLink to="/producten" class="btn btn-ghost btn-sm"><AppIcon name="back" :size="18" />Producten</NuxtLink>
    <div class="flex flex-wrap items-center justify-between gap-2"><h1 class="text-2xl font-bold">{{ isNew ? 'Nieuw product' : f?.name }}</h1>
      <div v-if="f && !isNew" class="flex gap-2"><OriginBadge :origin="f.origin" :country="f.country" /><span v-if="f.archived" class="badge">Gearchiveerd</span></div></div>
    <section v-if="isNew" class="card p-4 space-y-2">
      <h2 class="font-heading font-semibold">AI: voeg product toe</h2>
      <p v-if="ai && !ai.product" class="text-sm text-mute">AI niet geconfigureerd of uitgeschakeld (Instellingen → AI). Vul het formulier handmatig in.</p>
      <template v-else>
        <label class="label" for="aitxt">Beschrijf het product (of upload een foto)</label>
        <textarea id="aitxt" v-model="aiText" class="input" rows="2" placeholder="bijv. 'Chinese broccoli, kai lan, uit Thailand, per doos 5 kg'" />
        <div class="flex flex-wrap gap-2"><input type="file" accept="image/*" aria-label="Foto kiezen" @change="e => aiFile = (e.target as HTMLInputElement).files?.[0] || null"><button class="btn btn-secondary" :disabled="busy || (!aiText && !aiFile)" @click="askAi">{{ busy ? 'Bezig…' : 'Laat AI invullen' }}</button></div>
        <p class="text-xs text-mute">Controleer het voorstel hieronder voordat je opslaat.</p>
      </template>
    </section>
    <div v-if="f" role="tablist" class="flex gap-1 overflow-x-auto -mx-4 px-4 pb-1" aria-label="Productonderdelen">
      <button v-for="t in tabs" :key="t.k" role="tab" :aria-selected="tab === t.k" class="btn btn-sm whitespace-nowrap" :class="tab === t.k ? 'btn-secondary' : 'btn-ghost'" @click="tab = t.k">{{ t.l }}</button>
    </div>
    <form v-if="f" class="card p-4 space-y-3" @submit.prevent="save">
      <div v-show="tab === 'algemeen'" class="grid sm:grid-cols-2 gap-3">
        <div><label class="label" for="n">Naam</label><input id="n" v-model="f.name" class="input" required></div>
        <div><label class="label" for="ca">Categorie</label><input id="ca" v-model="f.category" class="input" placeholder="bijv. Bladgroente"></div>
        <div><label class="label" for="u">Eenheid</label><input id="u" v-model="f.unit" class="input"></div>
        <div><label class="label" for="pr">Basisprijs (€ excl. btw)</label><input id="pr" v-model.number="f.price" type="number" step="0.01" min="0" inputmode="decimal" class="input"></div>
        <div><label class="label" for="sku">SKU / artikelcode</label><input id="sku" v-model="f.sku" class="input num" placeholder="wordt automatisch gevuld"></div>
        <div><label class="label" for="bc">Barcode (EAN)</label><input id="bc" v-model="f.barcode" class="input num" required></div>
      </div>
      <div v-show="tab === 'prijzen'" class="space-y-3">
        <h2 class="font-heading font-semibold">Staffelprijzen</h2>
        <div v-for="(t, i) in tiers" :key="i" class="flex gap-2 items-end"><div class="flex-1"><label class="label" :for="`tq${i}`">Vanaf aantal</label><input :id="`tq${i}`" v-model.number="t.minQty" type="number" min="1" class="input"></div><div class="flex-1"><label class="label" :for="`tp${i}`">Prijs (€)</label><input :id="`tp${i}`" v-model.number="t.price" type="number" step="0.01" class="input"></div><button type="button" class="btn btn-ghost" aria-label="Staffel verwijderen" @click="tiers.splice(i, 1)">✕</button></div>
        <button type="button" class="btn btn-ghost btn-sm" @click="tiers.push({ minQty: 10, price: f.price })">+ Staffel</button> <button type="button" class="btn btn-secondary btn-sm" :disabled="isNew" @click="saveTiers">Staffels opslaan</button>
        <h2 class="font-heading font-semibold pt-2">Vaste klantprijzen</h2>
        <p v-if="!d?.prices?.length" class="text-sm text-mute">Geen klantspecifieke prijzen. Stel ze in bij de klant.</p>
        <ul class="text-sm"><li v-for="p in d?.prices" :key="p.id">{{ p.customer.name }}: <b class="num">{{ eur(p.price) }}</b></li></ul>
      </div>
      <div v-show="tab === 'voorraad'" class="grid sm:grid-cols-2 gap-3">
        <div><label class="label" for="lo">Locatie</label><input id="lo" v-model="f.location" class="input" placeholder="K-02-04"></div>
        <div><label class="label" for="ms">Minimale voorraad</label><input id="ms" v-model.number="f.minStock" type="number" min="0" class="input"></div>
        <p class="sm:col-span-2">Huidige voorraad: <b class="num text-xl" :class="f.stock < f.minStock ? 'text-bad' : ''">{{ f.stock ?? 0 }}</b> · mutaties boek je bij <NuxtLink to="/voorraad" class="underline">Voorraad</NuxtLink>.</p>
      </div>
      <div v-show="tab === 'herkomst'" class="grid sm:grid-cols-2 gap-3">
        <div><label class="label" for="o">Herkomst</label><select id="o" v-model="f.origin" class="input"><option value="EIGEN">Eigen productie</option><option value="IMPORT">Import</option></select></div>
        <div><label class="label" for="co">Land</label><input id="co" v-model="f.country" class="input" :disabled="f.origin === 'EIGEN'"></div>
        <div class="sm:col-span-2"><label class="label" for="su">Leverancier(s)</label><input id="su" v-model="f.supplier" class="input" placeholder="bijv. Siam Fresh Export"></div>
      </div>
      <div v-show="tab === 'synoniemen'"><label class="label" for="sy">Synoniemen en schrijfwijzen (komma-gescheiden, NL/CN)</label><textarea id="sy" v-model="f.synonyms" class="input" rows="3" placeholder="choisam, choi sam, 菜心" /><p class="text-xs text-mute mt-1">De AI-herkenning gebruikt deze woorden om berichten te herkennen.</p></div>
      <div v-show="tab === 'fotos'" class="space-y-3">
        <p v-if="isNew" class="text-sm text-mute">Sla het product eerst op om foto's toe te voegen.</p>
        <template v-else><div class="flex flex-wrap gap-3"><div v-for="im in d?.images" :key="im.id" class="space-y-1"><button type="button" class="block" @click="light = im.file"><img :src="`/api/files/${im.file}`" :alt="`Foto ${f.name}`" class="w-28 h-28 rounded-xl object-cover border" :class="im.main ? 'border-brand border-4' : 'border-line'"></button><div class="flex gap-1"><button type="button" class="btn btn-ghost btn-sm" @click="img(im.id, true)">Hoofd</button><button type="button" class="btn btn-ghost btn-sm" @click="img(im.id, false)">Wis</button></div></div></div>
        <input type="file" accept="image/*" aria-label="Foto uploaden" @change="upload"></template>
      </div>
      <div v-show="tab === 'qr'" class="flex flex-wrap items-center gap-4">
        <img v-if="!isNew" :src="`/api/products/${id}/qr.svg`" alt="QR-code" class="w-44 h-44 border border-line rounded-xl"><p v-else class="text-sm text-mute">Beschikbaar na opslaan.</p>
        <div v-if="!isNew"><p class="num font-bold text-lg">{{ d?.qrPayload }}</p><NuxtLink :to="`/producten/labels?id=${id}`" class="btn btn-secondary mt-2">Label afdrukken</NuxtLink></div>
      </div>
      <div v-show="tab === 'historie'"><p v-if="isNew" class="text-sm text-mute">Nog geen historie.</p><template v-else><p class="text-sm text-mute mb-2">Gebruikt in {{ d?.used }} orderregels.</p><ul class="divide-y divide-line text-sm"><li v-for="m in d?.moves" :key="m.id" class="py-2 flex justify-between gap-2"><span>{{ fmtTime(m.at) }} · {{ m.type }} · {{ m.note }}</span><b class="num" :class="m.qty < 0 ? 'text-bad' : 'text-leaf'">{{ m.qty > 0 ? '+' : '' }}{{ m.qty }}</b></li></ul></template></div>
      <p v-if="err" class="text-bad" role="alert">{{ err }}</p>
      <div v-if="!['historie', 'qr', 'fotos'].includes(tab)" class="flex flex-wrap gap-2 pt-2"><button class="btn btn-primary">Opslaan</button><button v-if="!isNew" type="button" class="btn btn-ghost" @click="archive">{{ f.archived ? 'Heractiveren' : 'Archiveren' }}</button></div>
    </form>
    <div v-if="light" class="fixed inset-0 z-[100] bg-black/80 grid place-items-center p-4" role="dialog" aria-label="Foto" @click="light = ''"><img :src="`/api/files/${light}`" alt="" class="max-h-full max-w-full rounded-xl"><button class="absolute top-4 right-4 btn bg-white" @click="light = ''">Sluiten</button></div>
  </div>
</template>
<script setup lang="ts">
const route = useRoute(), id = route.params.id as string, isNew = id === 'nieuw'
const { show } = useToast()
const tabs = [{ k: 'algemeen', l: 'Algemeen' }, { k: 'prijzen', l: 'Prijzen' }, { k: 'voorraad', l: 'Voorraad & locatie' }, { k: 'herkomst', l: 'Herkomst' }, { k: 'synoniemen', l: 'Synoniemen' }, { k: 'fotos', l: "Foto's" }, { k: 'qr', l: 'QR' }, { k: 'historie', l: 'Historie' }]
const tab = ref('algemeen'), err = ref(''), busy = ref(false), light = ref(''), aiText = ref(''), aiFile = ref<File | null>(null)
const { data: ai } = await useFetch<any>('/api/ai/status')
const d = ref<any>(null), f = ref<any>(null), tiers = ref<any[]>([])
async function load() { if (isNew) { f.value = { name: '', synonyms: '', origin: 'EIGEN', country: 'Nederland', unit: 'doos (5 kg)', price: 0, barcode: '', sku: '', location: '', minStock: 10, category: '', supplier: '' }; return } d.value = await useRequestFetch()(`/api/products/${id}`); f.value = { ...d.value }; tiers.value = d.value.tiers.map((t: any) => ({ minQty: t.minQty, price: t.price })) }
await load()
async function save() { err.value = ''; try { const r = await api(isNew ? '/api/products' : `/api/products/${id}`, f.value, isNew ? 'POST' : 'PUT'); show('Product opgeslagen'); if (isNew) await navigateTo(`/producten/${r.id}`); else await load() } catch (e: any) { err.value = e.message } }
async function saveTiers() { await api(`/api/products/${id}/tiers`, { tiers: tiers.value }, 'PUT'); show('Staffels opgeslagen'); await load() }
async function archive() { await api(`/api/products/${id}`, { ...f.value, archived: !f.value.archived }, 'PUT'); show(f.value.archived ? 'Heractiveerd' : 'Gearchiveerd'); await load() }
async function upload(e: Event) { const file = (e.target as HTMLInputElement).files?.[0]; if (!file) return; const fd = new FormData(); fd.append('file', file); fd.append('productId', id); try { await $fetch('/api/upload', { method: 'POST', body: fd }); await load(); show("Foto toegevoegd") } catch (x: any) { show(x?.data?.statusMessage || 'Upload mislukt', 'err') } }
async function img(imageId: number, main: boolean) { await $fetch(`/api/products/${id}/image`, { method: 'DELETE', body: { imageId, main } }); await load() }
async function askAi() { busy.value = true; err.value = ''; try { const fd = new FormData(); fd.append('text', aiText.value); if (aiFile.value) fd.append('file', aiFile.value); const r = await $fetch<any>('/api/ai/product', { method: 'POST', body: fd }); f.value = { ...f.value, ...r.product }; show('Voorstel ingevuld – controleer en sla op') } catch (x: any) { err.value = x?.data?.statusMessage || 'AI mislukt' } finally { busy.value = false } }
</script>
