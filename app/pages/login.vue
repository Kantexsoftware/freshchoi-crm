<template>
  <div class="min-h-dvh bg-white flex flex-col">
    <div class="bg-leaf text-white px-4 py-10 text-center" style="padding-top:max(2.5rem,env(safe-area-inset-top))">
      <Logo :size="44" />
      <p class="mt-3 text-white/85">Bestellingen · Picken · Facturatie</p>
    </div>
    <div class="flex-1 px-4 sm:px-6 py-8 max-w-xl w-full mx-auto">
      <h1 class="text-2xl font-bold">Wie ben je?</h1>
      <p class="text-mute mt-1">Demo-omgeving met fictieve data – kies een rol, inloggen is niet nodig.</p>
      <div class="mt-6 grid gap-3">
        <button v-for="r in roles" :key="r.k" class="card p-4 text-left flex items-center gap-4 min-h-20 hover:border-brand" @click="go(r.k)">
          <span class="grid place-items-center w-12 h-12 rounded-xl bg-brand-50 text-brand-dark shrink-0"><AppIcon :name="r.icon" /></span>
          <span><span class="block font-heading font-semibold text-lg">{{ r.l }}</span><span class="block text-sm text-mute">{{ r.d }}</span></span>
        </button>
      </div>
    </div>
  </div>
</template>
<script setup lang="ts">
definePageMeta({ layout: false })
const role = useRole()
const roles = [
  { k: 'KANTOOR', l: 'Kantoor', d: 'Inbox, orders, facturatie en klanten', icon: 'orders' },
  { k: 'MAGAZIJN', l: 'Magazijn / picker', d: 'Pick-app voor op de telefoon', icon: 'pick' },
  { k: 'BEHEER', l: 'Beheer', d: 'Alles + demo resetten en import', icon: 'settings' }
]
function go(k: string) { role.value = k as any; navigateTo(roleHome(k)) }
</script>
