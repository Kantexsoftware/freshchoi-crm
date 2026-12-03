// Camera-scan test: Chromium met nep-webcam (y4m-video van een echte QR / EAN-13) → pickscherm moet "Barcode klopt" tonen.
// Gebruik: CAM=qr|ean node tests/camera-scan.mjs  (server draait op 3417, tests/serve.py)
import { chromium } from 'playwright'
import { execFileSync } from 'node:child_process'
import { writeFileSync } from 'node:fs'
import QRCode from 'qrcode'
import { login } from './helpers.mjs'
import { PrismaClient } from '@prisma/client'
const B = process.env.BASE || 'http://localhost:3417', prisma = new PrismaClient(), FF = process.env.FFMPEG || 'ffmpeg', TMP = process.env.TMPDIR || '/tmp'
let fails = 0; const ok = (c, m) => { console.log((c ? 'PASS ' : 'FAIL ') + m); if (!c) fails++ }
const admin = await login(B); const H = { cookie: admin, 'content-type': 'application/json' }
const prod = (await prisma.product.findMany({ where: { archived: false }, orderBy: { id: 'asc' } })).find(p => p.sku)
// geef het testproduct een geldige EAN-13 (echte leveranciersbarcode-vorm); seed-barcodes zijn 11 cijfers
{ const b12 = '871840000' + String(prod.id).padStart(3, '0').slice(-3); const s = [...b12].reduce((a, c, i) => a + +c * (i % 2 ? 3 : 1), 0); const ean = b12 + ((10 - s % 10) % 10)
  if (prod.barcode !== ean) { await prisma.product.updateMany({ where: { barcode: ean, NOT: { id: prod.id } }, data: { barcode: ean + 'x' } }); await prisma.product.update({ where: { id: prod.id }, data: { barcode: ean } }); prod.barcode = ean } }
const cust = await prisma.customer.findFirst({ where: { archived: false } })
const dag = (await (await fetch(B + '/api/orders', { headers: H })).json()).dag
const no = await (await fetch(B + '/api/orders', { method: 'POST', headers: H, body: JSON.stringify({ customerId: cust.id, deliveryDate: dag, lines: [{ productId: prod.id, qty: 2 }] }) })).json()
await fetch(B + `/api/orders/${no.id}/confirm`, { method: 'POST', headers: H })

async function frame(mode) {
  const png = `${TMP}/cam-${mode}.png`, y4m = `${TMP}/cam-${mode}.y4m`
  if (mode === 'qr') writeFileSync(png, await QRCode.toBuffer('FC:' + prod.sku, { width: 360, margin: 4 }))
  else {
    // EAN-13 via bwip-js-vrije route: ffmpeg kan geen barcodes tekenen, dus render in de browser met een minimale EAN-encoder
    const br = await chromium.launch(); const pg = await br.newPage({ viewport: { width: 640, height: 480 } })
    await pg.setContent(`<body style="margin:0;background:#fff;display:flex;align-items:center;justify-content:center;height:480px"><canvas id=c width=520 height=260></canvas><script>
    const L=['0001101','0011001','0010011','0111101','0100011','0110001','0101111','0111011','0110111','0001011'],G=['0100111','0110011','0011011','0100001','0011101','0111001','0000101','0010001','0001001','0010111'],R=L.map(s=>s.replace(/./g,c=>c=='0'?'1':'0')),P=['LLLLLL','LLGLGG','LLGGLG','LLGGGL','LGLLGG','LGGLLG','LGGGLL','LGLGLG','LGLGGL','LGGLGL'];
    const d='${prod.barcode}'.split('').map(Number);let b='101';for(let i=1;i<7;i++)b+=(P[d[0]][i-1]=='L'?L:G)[d[i]];b+='01010';for(let i=7;i<13;i++)b+=R[d[i]];b+='101';
    const x=document.getElementById('c').getContext('2d');x.fillStyle='#fff';x.fillRect(0,0,520,260);x.fillStyle='#000';const w=4,o=(520-b.length*w)/2;[...b].forEach((v,i)=>{if(v=='1')x.fillRect(o+i*w,20,w,220)})</script></body>`)
    await pg.screenshot({ path: png }); await br.close()
  }
  execFileSync(FF, ['-y', '-loglevel', 'error', '-loop', '1', '-i', png, '-vf', 'scale=640:480:force_original_aspect_ratio=decrease,pad=640:480:(ow-iw)/2:(oh-ih)/2:white,format=yuv420p', '-t', '3', '-r', '10', y4m])
  return y4m
}

for (const mode of (process.env.CAM ? [process.env.CAM] : ['qr', 'ean'])) {
  if (mode === 'ean' && !/^\d{13}$/.test(prod.barcode || '')) { ok(true, 'ean overgeslagen (geen EAN-13 barcode: ' + prod.barcode + ')'); continue }
  // regel terug op OPEN
  await prisma.orderLine.updateMany({ where: { orderId: no.id }, data: { state: 'OPEN', pickedAt: null } })
  const y4m = await frame(mode)
  const br = await chromium.launch({ args: ['--use-fake-ui-for-media-stream', '--use-fake-device-for-media-stream', '--use-file-for-fake-video-capture=' + y4m] })
  const ctx = await br.newContext({ viewport: { width: 390, height: 844 }, permissions: ['camera'] })
  await ctx.addCookies([{ name: 'fc_session', value: admin.split('=')[1], url: B }])
  const p = await ctx.newPage(); const errs = []; p.on('pageerror', e => errs.push(String(e)))
  await p.goto(B + '/pick/' + no.id, { waitUntil: 'networkidle' })
  await p.getByRole('button', { name: 'Scan met camera' }).click()
  const hit = await p.getByText('Barcode klopt').waitFor({ timeout: 15000 }).then(() => true).catch(() => false)
  if (!hit) await p.screenshot({ path: `tests/screenshots/cam-${mode}-fail.png` })
  ok(hit, `camera-scan ${mode.toUpperCase()} (${mode === 'qr' ? 'FC:' + prod.sku : prod.barcode}) → "Barcode klopt"`)
  ok(errs.length === 0, 'geen JS-fouten ' + errs.join(' | '))
  await br.close()
}
await prisma.$disconnect()
console.log(fails ? `CAMERA: ${fails} FOUT` : 'CAMERA: ALLES GESLAAGD'); process.exit(fails ? 1 : 0)
