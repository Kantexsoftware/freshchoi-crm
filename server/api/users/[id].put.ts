export default defineEventHandler(async (e) => {
  const me = requireUser(e)
  const id = +getRouterParam(e, 'id')!
  const b = await readBody(e)
  const u = await prisma.user.findUnique({ where: { id } })
  if (!u) throw createError({ statusCode: 404, statusMessage: 'Gebruiker niet gevonden' })
  const role = b.role ?? u.role, active = b.active ?? u.active
  if (!['BEHEER', 'KANTOOR', 'MAGAZIJN', 'CHAUFFEUR'].includes(role)) throw createError({ statusCode: 400, statusMessage: 'Ongeldige rol' })
  if (id === me.id && (!active || role !== 'BEHEER')) throw createError({ statusCode: 400, statusMessage: 'Je kunt je eigen account niet deactiveren of verlagen' })
  if (u.role === 'BEHEER' && u.active && (!active || role !== 'BEHEER') && (await prisma.user.count({ where: { role: 'BEHEER', active: true } })) <= 1) throw createError({ statusCode: 400, statusMessage: 'Er moet minimaal één actieve beheerder blijven' })
  const r = await prisma.user.update({ where: { id }, data: { name: String(b.name ?? u.name).trim() || u.name, role, active: !!active } })
  if (!r.active || r.role !== u.role) await prisma.session.deleteMany({ where: { userId: id } })
  return { id: r.id, email: r.email, name: r.name, role: r.role, active: r.active }
})
