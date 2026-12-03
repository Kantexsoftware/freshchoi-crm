<template>
  <div>
    <button class="btn btn-secondary" :class="small ? 'btn-sm' : ''" type="button" @click="open = true"><AppIcon name="print" :size="18" />{{ label }}</button>
    <Teleport to="body">
      <div v-if="open" class="fixed inset-0 z-[100] bg-black/60 flex items-stretch sm:items-center justify-center sm:p-6 no-print" role="dialog" aria-modal="true" :aria-label="label" @keydown.esc="open = false">
        <div class="bg-white w-full max-w-4xl sm:rounded-2xl flex flex-col overflow-hidden" style="height:min(100dvh,56rem)">
          <div class="flex items-center gap-2 p-3 border-b border-line">
            <h2 class="font-heading font-semibold flex-1 truncate">{{ label }}</h2>
            <a class="btn btn-primary btn-sm" :href="url + '&download=1'" download>Downloaden</a>
            <button class="btn btn-ghost btn-sm" type="button" @click="printIt">Afdrukken</button>
            <button class="btn btn-ghost btn-sm" type="button" aria-label="Sluiten" @click="open = false">✕</button>
          </div>
          <iframe ref="fr" :src="url" class="flex-1 w-full border-0" :title="label" />
        </div>
      </div>
    </Teleport>
  </div>
</template>
<script setup lang="ts">
const props = defineProps<{ kind: string; id?: number; dag?: string; label: string; small?: boolean }>()
const open = ref(false), fr = ref<HTMLIFrameElement>()
const url = computed(() => `/api/pdf/${props.kind}?${props.id ? 'id=' + props.id : 'dag=' + props.dag}`)
function printIt() { try { fr.value?.contentWindow?.print() } catch { window.open(url.value, '_blank') } }
</script>
