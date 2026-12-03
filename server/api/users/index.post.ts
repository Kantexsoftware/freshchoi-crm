import { normEmail, validEmail } from '../../utils/auth'
export default defineEventHandler(async (e) => {
  const b = await readBody(e)
  const email = normEmail(b.email)
  if (!validEmail(email)) throw createError({ statusCode: 400, statusMessage: 'Vul een geldig e-mailadres in' })
  if (!String(b.name || '').trim()) throw createError({ statusCode: 400, statusMessage: 'Naam is verplicht' })
  if (!['BEHEER', 'KANTOOR', 'MAGAZIJN', 'CHAUFFEUR'].includes(b.role)) throw createError({ statusCode: 400, statusMessage: 'Kies een rol' })
  if (await prisma.user.findUnique({ where: { email } })) throw createError({ statusCode: 400, statusMessage: 'Dit e-mailadres bestaat al' })
  return prisma.user.create({ data: { email, name: b.name.trim(), role: b.role } })
})
