<template>
  <div class="rounded-2xl overflow-hidden bg-black relative">
    <video ref="vid" class="w-full aspect-[4/3] object-cover" playsinline muted />
    <div id="qr-fallback" ref="fb" class="w-full" />
    <p v-if="msg" class="absolute inset-x-0 bottom-0 bg-black/70 text-white text-sm p-2 text-center" role="status">{{ msg }}</p>
    <button type="button" class="absolute top-2 right-2 btn btn-sm bg-white/90" @click="$emit('close')">Sluiten</button>
  </div>
</template>
<script setup lang="ts">
const emit = defineEmits<{ code: [string]; close: [] }>()
const vid = ref<HTMLVideoElement>(), msg = ref('Camera starten…')
let stream: MediaStream | null = null, stopped = false, fallback: any = null
onMounted(async () => {
  if (!navigator.mediaDevices?.getUserMedia) { msg.value = 'Camera niet beschikbaar (https nodig). Typ de code handmatig.'; return }
  try {
    if ('BarcodeDetector' in window) {
      const det = new (window as any).BarcodeDetector({ formats: ['qr_code', 'ean_13', 'ean_8', 'code_128'] })
      stream = await navigator.mediaDevices.getUserMedia({ video: { facingMode: 'environment' } })
      vid.value!.srcObject = stream; await vid.value!.play(); msg.value = 'Richt de camera op de QR-code of barcode'
      const loop = async () => { if (stopped) return; try { const r = await det.detect(vid.value!); if (r[0]?.rawValue) { emit('code', r[0].rawValue); return } } catch {} ; setTimeout(loop, 250) }
      loop()
    } else {
      vid.value!.style.display = 'none'
      const { Html5Qrcode } = await import('html5-qrcode')
      fallback = new Html5Qrcode('qr-fallback')
      await fallback.start({ facingMode: 'environment' }, { fps: 10, qrbox: 240 }, (t: string) => emit('code', t), () => {})
      msg.value = 'Richt de camera op de QR-code of barcode'
    }
  } catch { msg.value = 'Geen toegang tot de camera. Typ de code handmatig.' }
})
onBeforeUnmount(() => { stopped = true; stream?.getTracks().forEach(t => t.stop()); fallback?.stop?.().catch(() => {}) })
</script>
