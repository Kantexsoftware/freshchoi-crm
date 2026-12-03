import { createHash, createHmac, randomBytes, randomInt, scryptSync, timingSafeEqual } from 'node:crypto'
import type { H3Event } from 'h3'
import { prisma } from './db'

export type Role = 'BEHEER' | 'KANTOOR' | 'MAGAZIJN' | 'CHAUFFEUR' | 'KLANT'
export const COOKIE = 'fc_session'
export const sha256 = (s: string) => createHash('sha256').update(s).digest('hex')
export const hmac = (code: string, salt: string) => createHmac('sha256', salt).update(code).digest('hex')
export const safeEq = (a: string, b: string) => a.length === b.length && timingSafeEqual(Buffer.from(a), Buffer.from(b))
export const newCode = () => String(randomInt(0, 1_000_000)).padStart(6, '0')
export const newToken = () => randomBytes(32).toString('hex')
export const normEmail = (s: unknown) => String(s ?? '').trim().toLowerCase()
export const validEmail = (s: string) => /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(s) && s.length < 200

export const SEED_USERS: { email: string; name: string; role: Role }[] = [
  { email: 'projecten@kantex.nl', name: 'Kantex', role: 'BEHEER' },
  { email: 'tim@freshchoi.com', name: 'Tim Morin', role: 'BEHEER' }
]
/** Idempotent: maakt ontbrekende gebruikers aan, laat bestaande (rol/actief) ongemoeid. */
export async function ensureUsers() {
  for (const u of SEED_USERS) await prisma.user.upsert({ where: { email: u.email }, update: {}, create: u })
}

export async function backfillSkus() {
  for (const p of await prisma.product.findMany({ where: { sku: '' } })) await prisma.product.update({ where: { id: p.id }, data: { sku: `FC-${String(p.id).padStart(4, '0')}` } })
}
export function clientIp(e: H3Event) { return getRequestIP(e, { xForwardedFor: true }) || 'onbekend' }
export function isSecure(e: H3Event) {
  const cfg = useRuntimeConfig(e).cookieSecure
  if (cfg === 'true' || (cfg as unknown) === true) return true
  if (cfg === 'false' || (cfg as unknown) === false) return false
  return (getRequestHeader(e, 'x-forwarded-proto') || getRequestURL(e).protocol.replace(':', '')) === 'https'
}
export async function createSession(e: H3Event, userId: number) {
  const token = newToken()
  const maxAge = 60 * 60 * 24 * 30
  await prisma.session.create({ data: { userId, tokenHash: sha256(token), expiresAt: new Date(Date.now() + maxAge * 1000) } })
  setCookie(e, COOKIE, token, { httpOnly: true, secure: isSecure(e), sameSite: 'lax', path: '/', maxAge })
}
export async function sessionUser(e: H3Event) {
  const t = getCookie(e, COOKIE)
  if (!t) return null
  const s = await prisma.session.findUnique({ where: { tokenHash: sha256(t) }, include: { user: true } })
  if (!s || s.expiresAt < new Date() || !s.user.active) return null
  return { id: s.user.id, email: s.user.email, name: s.user.name, role: s.user.role as Role, customerId: s.user.customerId }
}
export function requireUser(e: H3Event) {
  const u = e.context.user as { id: number; email: string; name: string; role: Role; customerId?: number | null } | undefined
  if (!u) throw createError({ statusCode: 401, statusMessage: 'Niet ingelogd' })
  return u
}
/** Telt hit en geeft aantal in venster terug (vóór deze hit). */
export async function hits(key: string, seconds: number) {
  return prisma.rateHit.count({ where: { key, at: { gt: new Date(Date.now() - seconds * 1000) } } })
}
export const addHit = (key: string) => prisma.rateHit.create({ data: { key } })

/** Rolrechten op API-paden (server-side). */
export function apiAllowed(role: Role, method: string, path: string) {
  if (role === 'BEHEER') return true
  const write = method !== 'GET' && method !== 'HEAD'
  if (role === 'KLANT') return /^\/api\/(portal|auth)(\/|$)/.test(path) || (!write && path.startsWith('/api/files/'))
  if (path.startsWith('/api/portal')) return false
  if (role === 'CHAUFFEUR') return /^\/api\/(driver|auth)(\/|$)/.test(path)
  if (path.startsWith('/api/driver')) return false
  if (path.startsWith('/api/routes')) return role === 'KANTOOR'
  if (/^\/api\/(admin|users|settings|wefact-import|wefact)(\/|$)/.test(path)) return false
  if (path.startsWith('/api/agenda')) return true
  if (role === 'KANTOOR') return true
  // MAGAZIJN
  if (/^\/api\/(invoices|reports|customers|service|inbox|import|export)(\/|$)/.test(path)) return false
  if (path.startsWith('/api/assistant')) return true
  if (path.startsWith('/api/pick')) return true
  if (path.startsWith('/api/stock')) return true
  if (path.startsWith('/api/deliveries')) return true
  if (/^\/api\/pdf\/(picklijst|pakbon|uitdraai)$/.test(path)) return true
  if (write) return false
  return /^\/api\/(dashboard|days|orders|products|search|auth|picklist|files)(\/|$)/.test(path)
}
const MAG_PAGES = /^\/(pick|orders|voorraad|leveringen|zoeken|agenda|login)(\/|$)/
export function pageAllowed(role: Role, path: string) {
  if (role === 'BEHEER') return true
  if (path.startsWith('/beheer')) return false
  if (role === 'KLANT') return /^\/(portaal|login)(\/|$)/.test(path)
  if (path.startsWith('/portaal')) return false
  if (role === 'CHAUFFEUR') return /^\/(chauffeur|login)(\/|$)/.test(path)
  if (path.startsWith('/chauffeur')) return false
  if (role === 'KANTOOR') return true
  return MAG_PAGES.test(path) && !path.startsWith('/orders/new')
}

// ---- PIN (scrypt, per gebruiker gezouten) ----
export const validPin = (s: string) => /^\d{6}$/.test(s)
export function hashPin(pin: string) { const salt = randomBytes(16).toString('hex'); return `s1$${salt}$${scryptSync(pin, salt, 32).toString('hex')}` }
export function checkPin(pin: string, stored: string) {
  const [v, salt, h] = stored.split('$'); if (v !== 's1' || !salt || !h) return false
  return safeEq(scryptSync(pin, salt, 32).toString('hex'), h)
}
export const newPin = () => newCode()
/** Bootstrap: NUXT_BOOTSTRAP_PINS='email:pin,email:pin' — zet alleen PIN's voor gebruikers zonder PIN, overschrijft nooit. */
export async function bootstrapPins() {
  const raw = process.env.NUXT_BOOTSTRAP_PINS || ''; let n = 0
  for (const part of raw.split(',')) { const i = part.indexOf(':'); if (i < 1) continue
    const email = normEmail(part.slice(0, i)), pin = part.slice(i + 1).trim(); if (!validPin(pin)) continue
    const u = await prisma.user.findUnique({ where: { email } }); if (u && !u.pinHash) { await prisma.user.update({ where: { id: u.id }, data: { pinHash: hashPin(pin) } }); n++ } }
  return n
}
