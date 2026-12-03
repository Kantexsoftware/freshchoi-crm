<template>
  <div class="min-h-dvh bg-white flex flex-col">
    <div class="bg-leaf text-white px-4 py-10 text-center" style="padding-top:max(2.5rem,env(safe-area-inset-top))">
      <Logo :size="44" />
      <p class="mt-3 text-white/85">Bestellingen · Picken · Facturatie</p>
    </div>
    <div class="flex-1 px-4 sm:px-6 py-8 max-w-md w-full mx-auto">
      <h1 class="text-2xl font-bold">Inloggen</h1>
      <template v-if="mode === 'pin'">
        <p class="text-mute mt-1">Vul je e-mailadres en PIN van 6 cijfers in.</p>
        <form class="mt-6 space-y-4" @submit.prevent="loginPin">
          <div><label for="em" class="block text-sm font-medium mb-1">E-mailadres</label>
            <input id="em" v-model="email" type="email" inputmode="email" autocomplete="username" required class="input" placeholder="naam@bedrijf.nl"></div>
          <div><span id="pl" class="block text-sm font-medium mb-1">PIN</span>
            <div class="flex justify-center gap-2 my-2" role="img" :aria-label="`${pin.length} van 6 cijfers ingevoerd`"><span v-for="i in 6" :key="i" class="w-4 h-4 rounded-full border-2 border-leaf" :class="i <= pin.length ? 'bg-leaf' : ''" /></div>
            <input v-model="pin" class="sr-only" inputmode="numeric" autocomplete="current-password" maxlength="6" aria-labelledby="pl" @input="pin = pin.replace(/\D/g, '')">
            <div class="grid grid-cols-3 gap-2" role="group" aria-label="Toetsenbord">
              <button v-for="k in keys" :key="k" type="button" class="btn btn-ghost !min-h-16 !text-2xl font-heading border border-line" :aria-label="k === '⌫' ? 'Wis laatste cijfer' : k" @click="press(k)">{{ k }}</button>
            </div></div>
          <p v-if="err" role="alert" class="text-sm text-red-700">{{ err }}</p>
          <button class="btn btn-primary w-full" :disabled="busy || pin.length !== 6 || !email">{{ busy ? 'Controleren…' : 'Inloggen' }}</button>
          <button type="button" class="btn btn-ghost w-full" @click="mode = 'mail'; err = ''; pin = ''">PIN vergeten? Stuur code per mail</button>
        </form>
      </template>
      <template v-else>
      <p class="text-mute mt-1">{{ step === 1 ? 'Vul je e-mailadres in. Je ontvangt een code van 6 cijfers.' : `We hebben een code gestuurd naar ${email} (als dit adres bij ons bekend is).` }}</p>
      <form v-if="step === 1" class="mt-6 space-y-4" @submit.prevent="request">
        <div><label for="em2" class="block text-sm font-medium mb-1">E-mailadres</label>
          <input id="em2" v-model="email" type="email" inputmode="email" autocomplete="email" required class="input" placeholder="naam@bedrijf.nl"></div>
        <p v-if="err" role="alert" class="text-sm text-red-700">{{ err }}</p>
        <button class="btn btn-primary w-full" :disabled="busy">{{ busy ? 'Versturen…' : 'Stuur mij een code' }}</button>
        <button type="button" class="btn btn-ghost w-full" @click="mode = 'pin'; err = ''">Terug naar inloggen met PIN</button>
      </form>
      <form v-else class="mt-6 space-y-4" @submit.prevent="verify">
        <div><label for="cd" class="block text-sm font-medium mb-1">Code (6 cijfers)</label>
          <input id="cd" v-model="code" inputmode="numeric" autocomplete="one-time-code" maxlength="7" required class="input text-center text-2xl tracking-[.4em] num" placeholder="000000"></div>
        <p v-if="err" role="alert" class="text-sm text-red-700">{{ err }}</p>
        <button class="btn btn-primary w-full" :disabled="busy">{{ busy ? 'Controleren…' : 'Inloggen' }}</button>
        <button type="button" class="btn btn-ghost w-full" @click="step = 1; code = ''; err = ''">Ander e-mailadres of nieuwe code</button>
      </form>
      </template>
      <p class="text-xs text-mute mt-8">Alleen voor uitgenodigde gebruikers. Demo-omgeving met fictieve data.</p>
    </div>
  </div>
</template>
<script setup lang="ts">
definePageMeta({ layout: false })
const mode = ref<'pin' | 'mail'>('pin'), pin = ref(''), keys = ['1', '2', '3', '4', '5', '6', '7', '8', '9', 'C', '0', '⌫']
const email = ref(''), code = ref(''), step = ref(1), err = ref(''), busy = ref(false)
function press(k: string) { if (k === 'C') pin.value = ''; else if (k === '⌫') pin.value = pin.value.slice(0, -1); else if (pin.value.length < 6) pin.value += k }
async function loginPin() {
  err.value = ''; busy.value = true
  try { const r = await api('/api/auth/pin', { email: email.value, pin: pin.value }); useMe().value = r.user; await navigateTo(roleHome(r.user.role)) } catch (e: any) { err.value = e.message; pin.value = '' } finally { busy.value = false }
}
async function request() {
  err.value = ''; busy.value = true
  try { await api('/api/auth/request', { email: email.value }); step.value = 2 } catch (e: any) { err.value = e.message } finally { busy.value = false }
}
async function verify() {
  err.value = ''; busy.value = true
  try { const r = await api('/api/auth/verify', { email: email.value, code: code.value }); useMe().value = r.user; await navigateTo(roleHome(r.user.role)) } catch (e: any) { err.value = e.message } finally { busy.value = false }
}
</script>
