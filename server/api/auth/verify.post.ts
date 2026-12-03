import { addHit, clientIp, createSession, hits, hmac, normEmail, safeEq } from '../../utils/auth'

export default defineEventHandler(async (e) => {
  const b = await readBody(e)
  const email = normEmail(b?.email), code = String(b?.code ?? '').replace(/\s/g, '')
  const bad = () => createError({ statusCode: 400, statusMessage: 'Code onjuist of verlopen. Vraag zo nodig een nieuwe code aan.' })
  const ip = clientIp(e)
  if ((await hits(`ver:${ip}`, 3600)) >= 40) throw createError({ statusCode: 429, statusMessage: 'Te veel pogingen. Probeer het later opnieuw.' })
  await addHit(`ver:${ip}`)
  if (!/^\d{6}$/.test(code)) throw bad()
  const user = await prisma.user.findUnique({ where: { email } })
  if (!user || !user.active) throw bad()
  const lc = await prisma.loginCode.findFirst({ where: { userId: user.id, usedAt: null, expiresAt: { gt: new Date() } }, orderBy: { id: 'desc' } })
  if (!lc) throw bad()
  if (lc.attempts >= 5) { await prisma.loginCode.update({ where: { id: lc.id }, data: { usedAt: new Date() } }); throw bad() }
  await prisma.loginCode.update({ where: { id: lc.id }, data: { attempts: { increment: 1 } } })
  if (!safeEq(hmac(code, lc.salt), lc.hash)) throw bad()
  // single-use: alleen de eerste wint
  const claimed = await prisma.loginCode.updateMany({ where: { id: lc.id, usedAt: null }, data: { usedAt: new Date(), devCode: null } })
  if (claimed.count !== 1) throw bad()
  await createSession(e, user.id)
  await prisma.session.deleteMany({ where: { expiresAt: { lt: new Date() } } })
  await prisma.rateHit.deleteMany({ where: { at: { lt: new Date(Date.now() - 86_400_000) } } })
  return { ok: true, user: { id: user.id, email: user.email, name: user.name, role: user.role } }
})
