export default defineEventHandler(async (e) => {
  const { user } = await portalCtx(e), b = await readBody(e); if (!validPin(String(b.pin || ''))) throw createError({ statusCode: 400, statusMessage: 'Kies een pincode van 6 cijfers' })
  await prisma.user.update({ where: { id: user.id }, data: { pinHash: hashPin(String(b.pin)), pinFailed: 0, pinLockedUntil: null } }); return { ok: true }
})
