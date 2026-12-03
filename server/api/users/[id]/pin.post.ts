import { hashPin, newPin, validPin } from '../../../utils/auth'
// BEHEER: PIN instellen of genereren. Nieuwe PIN wordt eenmalig teruggegeven; alleen de hash wordt opgeslagen.
export default defineEventHandler(async (e) => {
  const id = +getRouterParam(e, 'id')!; const b = await readBody(e).catch(() => ({}))
  const u = await prisma.user.findUnique({ where: { id } }); if (!u) throw createError({ statusCode: 404, statusMessage: 'Gebruiker niet gevonden' })
  const pin = b?.pin ? String(b.pin) : newPin(); if (!validPin(pin)) throw createError({ statusCode: 400, statusMessage: 'PIN moet uit 6 cijfers bestaan' })
  await prisma.user.update({ where: { id }, data: { pinHash: hashPin(pin), pinFailed: 0, pinLockedUntil: null } })
  if (requireUser(e).id !== id) await prisma.session.deleteMany({ where: { userId: id } })
  return { ok: true, pin }
})
