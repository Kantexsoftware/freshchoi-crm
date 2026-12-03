<template>
  <div class="max-w-2xl space-y-5">
    <h1 class="text-2xl sm:text-3xl font-bold">Beheer</h1>
    <section class="card p-4 space-y-3"><h2 class="font-heading font-semibold text-lg">Demo-data</h2>
      <p class="text-mute">Zet alle klanten, producten, orders en berichten terug naar de startsituatie. Alle data is fictief.</p>
      <button class="btn btn-danger" :disabled="busy" @click="reset">{{ busy ? 'Bezig…' : 'Reset demo' }}</button></section>
    <section class="card p-4 space-y-2"><h2 class="font-heading font-semibold text-lg">Wat is gesimuleerd?</h2>
      <ul class="list-disc pl-5 text-[15px] space-y-1"><li>WeFact: bon krijgt een dummy-id, status “gesimuleerd”.</li><li>WhatsApp / e-mail: berichten komen uit seeddata, de simulatieknop of plakken – geen echte koppeling.</li><li>AI-herkenning: deterministische regels (synoniemen, fuzzy matching, leverdag, “zoals altijd”), later te vervangen door een LLM.</li><li>Antwoorden aan klanten: worden alleen in de app getoond.</li></ul></section>
  </div>
</template>
<script setup lang="ts">
const busy = ref(false); const { show } = useToast()
async function reset() { if (!confirm('Alle demo-data terugzetten?')) return; busy.value = true; try { await api('/api/admin/reset'); await clearNuxtData(); show('Demo is gereset'); } catch (e: any) { show(e.message, 'err') } finally { busy.value = false } }
</script>
