import { addHit, clientIp, hits, newCode, hmac, normEmail, validEmail } from '../../utils/auth'
import { sendLoginCode } from '../../utils/mailer'
import { randomBytes } from 'node:crypto'

const OK = { ok: true, message: 'Staat dit e-mailadres bij ons bekend, dan is er een code verstuurd.' }
export default defineEventHandler(async (e) => {
  const email = normEmail((await readBody(e))?.email)
  if (!validEmail(email)) throw createError({ statusCode: 400, statusMessage: 'Vul een geldig e-mailadres in' })
  const ip = clientIp(e)
  // rate limits gelden voor alle adressen (bekend of niet) → geen enumeratie via 429
  if ((await hits(`req:${email}`, 60)) >= 1) throw createError({ statusCode: 429, statusMessage: 'Even geduld: je kunt over een minuut een nieuwe code aanvragen.' })
  if ((await hits(`req:${email}`, 3600)) >= 5) throw createError({ statusCode: 429, statusMessage: 'Te veel aanvragen voor dit adres. Probeer het over een uur opnieuw.' })
  if ((await hits(`reqip:${ip}`, 3600)) >= 15) throw createError({ statusCode: 429, statusMessage: 'Te veel aanvragen vanaf dit netwerk. Probeer het later opnieuw.' })
  await addHit(`req:${email}`); await addHit(`reqip:${ip}`)
  const user = await prisma.user.findUnique({ where: { email } })
  if (!user || !user.active) return OK
  await prisma.loginCode.updateMany({ where: { userId: user.id, usedAt: null }, data: { usedAt: new Date() } })
  const code = newCode(), salt = randomBytes(16).toString('hex')
  const dev = String(useRuntimeConfig().devShowCode) === '1'
  await prisma.loginCode.create({ data: { userId: user.id, salt, hash: hmac(code, salt), devCode: dev ? code : null, expiresAt: new Date(Date.now() + 10 * 60_000) } })
  try { await sendLoginCode(user.email, user.name, code) } catch (err: any) { console.error('[auth] mail versturen mislukt:', err?.code || err?.message) }
  return OK
})
