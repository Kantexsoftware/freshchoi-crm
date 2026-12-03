// Login-helper voor tests: vraagt code aan en leest die uit de DB (server moet NUXT_DEV_SHOW_CODE=1 hebben).
import { PrismaClient } from '@prisma/client'
export async function login(BASE, email = 'tim@freshchoi.com') {
  const prisma = new PrismaClient(); await prisma.rateHit.deleteMany()
  await fetch(BASE + '/api/auth/request', { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ email }) })
  const u = await prisma.user.findUnique({ where: { email } }); const lc = await prisma.loginCode.findFirst({ where: { userId: u.id }, orderBy: { id: 'desc' } })
  const r = await fetch(BASE + '/api/auth/verify', { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ email, code: lc.devCode }) })
  await prisma.$disconnect(); const c = (r.headers.get('set-cookie') || '').split(';')[0]; if (!c) throw new Error('login mislukt'); return c
}
