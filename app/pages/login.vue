<template>
  <div class="min-h-dvh bg-white flex flex-col">
    <div class="bg-leaf text-white px-4 py-10 text-center" style="padding-top:max(2.5rem,env(safe-area-inset-top))">
      <Logo :size="44" />
      <p class="mt-3 text-white/85">Bestellingen · Picken · Facturatie</p>
    </div>
    <div class="flex-1 px-4 sm:px-6 py-8 max-w-md w-full mx-auto">
      <h1 class="text-2xl font-bold">Inloggen</h1>
      <p class="text-mute mt-1">{{ step === 1 ? 'Vul je e-mailadres in. Je ontvangt een code van 6 cijfers.' : `We hebben een code gestuurd naar ${email} (als dit adres bij ons bekend is).` }}</p>
      <form v-if="step === 1" class="mt-6 space-y-4" @submit.prevent="request">
        <div><label for="em" class="block text-sm font-medium mb-1">E-mailadres</label>
          <input id="em" v-model="email" type="email" inputmode="email" autocomplete="email" required class="field" placeholder="naam@bedrijf.nl"></div>
        <p v-if="err" role="alert" class="text-sm text-red-700">{{ err }}</p>
        <button class="btn btn-primary w-full" :disabled="busy">{{ busy ? 'Versturen…' : 'Stuur mij een code' }}</button>
      </form>
      <form v-else class="mt-6 space-y-4" @submit.prevent="verify">
        <div><label for="cd" class="block text-sm font-medium mb-1">Code (6 cijfers)</label>
          <input id="cd" v-model="code" inputmode="numeric" autocomplete="one-time-code" maxlength="7" required class="field text-center text-2xl tracking-[.4em] num" placeholder="000000"></div>
        <p v-if="err" role="alert" class="text-sm text-red-700">{{ err }}</p>
        <button class="btn btn-primary w-full" :disabled="busy">{{ busy ? 'Controleren…' : 'Inloggen' }}</button>
        <button type="button" class="btn btn-ghost w-full" @click="step = 1; code = ''; err = ''">Ander e-mailadres of nieuwe code</button>
      </form>
      <p class="text-xs text-mute mt-8">Alleen voor uitgenodigde gebruikers. Demo-omgeving met fictieve data.</p>
    </div>
  </div>
</template>
<script setup lang="ts">
definePageMeta({ layout: false })
const email = ref(''), code = ref(''), step = ref(1), err = ref(''), busy = ref(false)
async function request() {
  err.value = ''; busy.value = true
  try { await api('/api/auth/request', { email: email.value }); step.value = 2 } catch (e: any) { err.value = e.message } finally { busy.value = false }
}
async function verify() {
  err.value = ''; busy.value = true
  try { const r = await api('/api/auth/verify', { email: email.value, code: code.value }); useMe().value = r.user; await navigateTo(roleHome(r.user.role)) } catch (e: any) { err.value = e.message } finally { busy.value = false }
}
</script>
