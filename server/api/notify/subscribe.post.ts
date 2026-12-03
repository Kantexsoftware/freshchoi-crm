export default defineEventHandler(async (e) => {
  const u = await requireUser(e), b = await readBody(e), sub = b?.subscription
  if (!sub?.endpoint || !sub?.keys?.p256dh || !sub?.keys?.auth || !/^https:\/\//.test(sub.endpoint)) throw createError({ statusCode: 400, statusMessage: 'Ongeldig abonnement' })
  await prisma.pushSub.upsert({ where: { endpoint: sub.endpoint }, update: { userId: u.id, p256dh: sub.keys.p256dh, auth: sub.keys.auth }, create: { userId: u.id, endpoint: sub.endpoint, p256dh: sub.keys.p256dh, auth: sub.keys.auth } })
  return { ok: true }
})
