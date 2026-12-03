<template>
  <div class="rounded-2xl overflow-hidden bg-black relative min-h-64">
    <div :id="elId" class="w-full [&_video]:!w-full [&_video]:object-cover" />
    <p v-if="msg" class="absolute inset-x-0 bottom-0 bg-black/70 text-white text-sm p-2 text-center" role="status">{{ msg }}</p>
    <div class="absolute top-2 right-2 flex gap-2">
      <button v-if="cams.length > 1" type="button" class="btn btn-sm bg-white/90 !text-ink" @click="nextCam">Wissel camera</button>
      <button type="button" class="btn btn-sm bg-white/90 !text-ink" @click="$emit('close')">Sluiten</button>
    </div>
  </div>
</template>
<script setup lang="ts">
// Camera-scanner voor QR-codes (FC:<sku>) én barcodes (EAN-13/8, Code 128/39, UPC).
// html5-qrcode gebruikt automatisch de native BarcodeDetector waar die werkt (Android Chrome)
// en valt anders terug op ZXing (iOS Safari, Firefox, desktop) — één codepad, overal gelijk.
const emit = defineEmits<{ code: [string]; close: [] }>()
const elId = 'qr-' + Math.random().toString(36).slice(2, 8)
const msg = ref('Camera starten…')
const cams = ref<{ id: string; label: string }[]>([])
let scanner: any = null, camIdx = 0, done = false

async function start(camera: any) {
  const { Html5Qrcode, Html5QrcodeSupportedFormats: F } = await import('html5-qrcode')
  if (!scanner) scanner = new Html5Qrcode(elId, {
    verbose: false,
    formatsToSupport: [F.QR_CODE, F.EAN_13, F.EAN_8, F.CODE_128, F.CODE_39, F.UPC_A, F.UPC_E, F.ITF, F.DATA_MATRIX],
    experimentalFeatures: { useBarCodeDetectorIfSupported: true },
  })
  await scanner.start(camera, {
    fps: 12,
    // groot kader: QR-codes passen erin én lange 1D-barcodes (te klein kader knipte de QR af)
    qrbox: (w: number, h: number) => ({ width: Math.max(160, Math.floor(w * 0.9)), height: Math.max(160, Math.floor(h * 0.85)) }),
    aspectRatio: 4 / 3,
  }, (text: string) => {
    if (done) return
    done = true
    navigator.vibrate?.(80)
    emit('code', text.trim())
  }, () => {})
  msg.value = 'Richt de camera op de QR-code of barcode'
}

onMounted(async () => {
  if (!window.isSecureContext || !navigator.mediaDevices?.getUserMedia) { msg.value = 'Camera niet beschikbaar (https nodig). Typ de code handmatig.'; return }
  try {
    await start({ facingMode: 'environment' })
    const { Html5Qrcode } = await import('html5-qrcode')
    cams.value = (await Html5Qrcode.getCameras().catch(() => [])) as any
  } catch (err: any) {
    const n = String(err?.name || err || '')
    msg.value = /NotAllowed|Permission/i.test(n) ? 'Camera geweigerd. Sta camera toe in de browserinstellingen, of typ de code.'
      : /NotFound|Overconstrained/i.test(n) ? 'Geen camera gevonden. Typ of scan de code met een handscanner.'
      : 'Camera kon niet starten. Typ de code handmatig.'
  }
})

async function nextCam() {
  if (!cams.value.length) return
  camIdx = (camIdx + 1) % cams.value.length
  try { await scanner?.stop() } catch {}
  try { await start(cams.value[camIdx]!.id) } catch { msg.value = 'Wisselen mislukt.' }
}

onBeforeUnmount(async () => { done = true; try { await scanner?.stop(); scanner?.clear() } catch {} })
</script>
