import { apiAllowed, pageAllowed, sessionUser } from '../utils/auth'

const PUBLIC_API = /^\/api\/(health|auth\/(request|verify|pin|logout|me)|calendar\/[^/]+|t\/[a-f0-9]{32}(\/(pakbon))?|tv\/(data|stream)|webhooks\/(evolution|calendar-google|calendar-microsoft))$/
const ASSET = /^\/(_nuxt|__nuxt|_ipx)\/|\.(js|mjs|css|map|png|svg|ico|webp|woff2?|webmanifest|txt|json)$|^\/(sw\.js|manifest\.webmanifest)$/
export default defineEventHandler(async (e) => {
  const path = getRequestURL(e).pathname
  if (ASSET.test(path)) return
  const user = await sessionUser(e)
  if (user) e.context.user = user
  if (path.startsWith('/api/')) {
    if (PUBLIC_API.test(path)) return
    if (!user) throw createError({ statusCode: 401, statusMessage: 'Niet ingelogd' })
    if (!apiAllowed(user.role, e.method, path)) throw createError({ statusCode: 403, statusMessage: 'Geen toegang voor jouw rol' })
    return
  }
  if (/^\/t\/[a-f0-9]{32}$/.test(path) || path === '/tv') return
  const home = (r: string) => r === 'MAGAZIJN' ? '/pick' : r === 'CHAUFFEUR' ? '/chauffeur' : r === 'KLANT' ? '/portaal' : '/'
  if (path === '/login') { if (user) return sendRedirect(e, home(user.role), 302); return }
  if (!user) return sendRedirect(e, '/login', 302)
  if (!pageAllowed(user.role, path)) return sendRedirect(e, home(user.role), 302)
})
