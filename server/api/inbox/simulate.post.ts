const SAMPLES: { channel: 'WHATSAPP' | 'EMAIL'; cust: string; text: string }[] = [
  { channel: 'WHATSAPP', cust: 'Toko Blaak', text: 'Hoi, voor zaterdag 12 doos paksoi, 5 ongchoi en 4 tongho graag' },
  { channel: 'EMAIL', cust: 'Wok Centrum', text: 'Goedemiddag,\nGraag voor maandag:\n10 doos chinese kool\n8 doos pak choi\n6 krat sojascheuten\nMet vriendelijke groet' },
  { channel: 'WHATSAPP', cust: 'Toko Kruiskade', text: 'zelfde als vorige week voor morgen, plus 2 doos citroengras extra' },
  { channel: 'WHATSAPP', cust: 'Oriental Market Schiedam', text: 'Morgen 8 bokchoy en 3 gaichoy. Ook 200 yu choy' },
  { channel: 'EMAIL', cust: 'Restaurant Lange Muur', text: 'Beste Tim, wij willen graag vrijdag 6 doos kai lan, 4 gember en iets van die kruiden' }
]
export default defineEventHandler(async (e) => {
  const b = (await readBody(e).catch(() => null)) || {}
  const base = SAMPLES[Math.floor(Math.random() * SAMPLES.length)]
  const s = b.text ? { channel: (b.channel === 'EMAIL' ? 'EMAIL' : 'WHATSAPP') as 'WHATSAPP' | 'EMAIL', cust: String(b.customer || ''), text: String(b.text).slice(0, 2000) } : base
  const c = await prisma.customer.findFirst({ where: { name: s.cust || '__none__' } })
  const r = await ingestMessage({ channel: s.channel, text: s.text, fromName: c?.name, fromAddr: s.channel === 'EMAIL' ? c?.email : c?.phone, subject: s.channel === 'EMAIL' ? 'Bestelling' : '' })
  return { orderId: r.order.id, number: r.order.number }
})
