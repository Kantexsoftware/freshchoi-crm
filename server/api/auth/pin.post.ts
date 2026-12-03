import { addHit, checkPin, clientIp, createSession, hits, normEmail, validPin } from '../../utils/auth'

// Inloggen met alleen een PIN (6 cijfers, uniek per gebruiker). E-mail mag nog meegestuurd worden (oude clients).
const LOCK_MS = 15 * 60_000
export default defineEventHandler(async (e) => {
  const b = await readBody(e); const email = b?.email ? normEmail(b.email) : '', pin = String(b?.pin ?? '')
  const bad = () => createError({ statusCode: 400, statusMessage: 'PIN onjuist.' })
  const ip = clientIp(e)
  if ((await hits(`pin:${ip}`, 900)) >= 10) throw createError({ statusCode: 429, statusMessage: 'Te veel pogingen vanaf dit apparaat. Probeer het over 15 minuten opnieuw of log in met een code per mail.' })
  await addHit(`pin:${ip}`)
  if (!validPin(pin)) throw bad()

  let user
  if (email) {
    user = await prisma.user.findUnique({ where: { email } })
    if (user?.pinLockedUntil && user.pinLockedUntil > new Date()) throw createError({ statusCode: 423, statusMessage: 'Account tijdelijk geblokkeerd na te veel foute pogingen. Probeer het later opnieuw of log in met een code per mail.' })
    if (!user || !user.active || !user.pinHash || !checkPin(pin, user.pinHash)) {
      if (user && user.active && user.pinHash) {
        const failed = (user.pinLockedUntil ? 0 : user.pinFailed) + 1
        await prisma.user.update({ where: { id: user.id }, data: failed >= 5 ? { pinFailed: 0, pinLockedUntil: new Date(Date.now() + LOCK_MS) } : { pinFailed: failed, pinLockedUntil: null } })
      }
      throw bad()
    }
  } else {
    // Zoek de gebruiker bij deze PIN (PIN's zijn uniek). Geblokkeerde/inactieve accounts en klanten doen niet mee.
    const now = new Date()
    const cands = await prisma.user.findMany({ where: { active: true, pinHash: { not: '' }, role: { not: 'KLANT' }, OR: [{ pinLockedUntil: null }, { pinLockedUntil: { lt: now } }] }, select: { id: true, pinHash: true } })
    const hit = cands.find(c => checkPin(pin, c.pinHash!))
    if (!hit) throw bad()
    user = await prisma.user.findUnique({ where: { id: hit.id } })
    if (!user) throw bad()
  }
  await prisma.user.update({ where: { id: user.id }, data: { pinFailed: 0, pinLockedUntil: null } })
  await createSession(e, user.id)
  return { ok: true, user: { id: user.id, email: user.email, name: user.name, role: user.role } }
})
