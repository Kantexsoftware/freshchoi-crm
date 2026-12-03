import { addHit, checkPin, clientIp, createSession, hits, normEmail, validPin } from '../../utils/auth'

const LOCK_MS = 15 * 60_000
export default defineEventHandler(async (e) => {
  const b = await readBody(e); const email = normEmail(b?.email), pin = String(b?.pin ?? '')
  const bad = () => createError({ statusCode: 400, statusMessage: 'E-mailadres of PIN onjuist.' })
  const ip = clientIp(e)
  if ((await hits(`pin:${ip}`, 900)) >= 20) throw createError({ statusCode: 429, statusMessage: 'Te veel pogingen vanaf dit adres. Probeer het over 15 minuten opnieuw.' })
  await addHit(`pin:${ip}`)
  const user = await prisma.user.findUnique({ where: { email } })
  if (user?.pinLockedUntil && user.pinLockedUntil > new Date()) throw createError({ statusCode: 423, statusMessage: 'Account tijdelijk geblokkeerd na te veel foute pogingen. Probeer het later opnieuw of log in met een code per mail.' })
  if (!user || !user.active || !user.pinHash || !validPin(pin) || !checkPin(pin, user.pinHash)) {
    if (user && user.active && user.pinHash) {
      const failed = (user.pinLockedUntil ? 0 : user.pinFailed) + 1
      await prisma.user.update({ where: { id: user.id }, data: failed >= 5 ? { pinFailed: 0, pinLockedUntil: new Date(Date.now() + LOCK_MS) } : { pinFailed: failed, pinLockedUntil: null } })
    }
    throw bad()
  }
  await prisma.user.update({ where: { id: user.id }, data: { pinFailed: 0, pinLockedUntil: null } })
  await createSession(e, user.id)
  return { ok: true, user: { id: user.id, email: user.email, name: user.name, role: user.role } }
})
