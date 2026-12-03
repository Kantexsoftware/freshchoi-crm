import { checkPin, hashPin, newPin, validPin } from '../../../utils/auth'
// BEHEER: PIN instellen of genereren. Nieuwe PIN wordt eenmalig teruggegeven; alleen de hash wordt opgeslagen.
// PIN's zijn uniek per gebruiker, omdat inloggen met alleen de PIN gebeurt.
export default defineEventHandler(async (e) => {
  const id = +getRouterParam(e, 'id')!; const b = await readBody(e).catch(() => ({}))
  const u = await prisma.user.findUnique({ where: { id } }); if (!u) throw createError({ statusCode: 404, statusMessage: 'Gebruiker niet gevonden' })
  const others = await prisma.user.findMany({ where: { id: { not: id }, pinHash: { not: '' } }, select: { pinHash: true } })
  const taken = (p: string) => others.some(o => checkPin(p, o.pinHash!))
  let pin: string
  if (b?.pin) {
    pin = String(b.pin); if (!validPin(pin)) throw createError({ statusCode: 400, statusMessage: 'PIN moet uit 6 cijfers bestaan' })
    if (taken(pin)) throw createError({ statusCode: 409, statusMessage: 'Deze PIN is al in gebruik. Kies een andere.' })
  } else { do pin = newPin(); while (taken(pin)) }
  await prisma.user.update({ where: { id }, data: { pinHash: hashPin(pin), pinFailed: 0, pinLockedUntil: null } })
  if (requireUser(e).id !== id) await prisma.session.deleteMany({ where: { userId: id } })
  return { ok: true, pin }
})
