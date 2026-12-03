// Contact uitnodigen voor het klantportaal (BEHEER/KANTOOR). {email, name}
import { normEmail, validEmail } from '../../../utils/auth'
export default defineEventHandler(async (e) => {
  const id = +getRouterParam(e, 'id')!, b = await readBody(e), email = normEmail(b.email), c = await prisma.customer.findUnique({ where: { id } })
  if (!c) throw createError({ statusCode: 404, statusMessage: 'Klant niet gevonden' })
  if (!validEmail(email)) throw createError({ statusCode: 400, statusMessage: 'Vul een geldig e-mailadres in' })
  const name = String(b.name || c.contact || c.name).trim().slice(0, 80), ex = await prisma.user.findUnique({ where: { email } })
  if (ex && !(ex.role === 'KLANT' && ex.customerId === id)) throw createError({ statusCode: 400, statusMessage: 'Dit e-mailadres is al in gebruik' })
  const u = ex ? await prisma.user.update({ where: { id: ex.id }, data: { active: true, name } }) : await prisma.user.create({ data: { email, name, role: 'KLANT', customerId: id } })
  const site = String(useRuntimeConfig().public.siteUrl || '').replace(/\/+$/, ''), url = `${site}/login`
  const m = inviteMail(name, c.name, url); let sent = false; try { sent = await sendHtmlMail(email, m.subject, m.text, m.html) } catch {}
  return { ok: true, id: u.id, mailSent: sent }
})
