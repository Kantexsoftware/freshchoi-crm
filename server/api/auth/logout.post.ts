import { COOKIE, sha256 } from '../../utils/auth'
export default defineEventHandler(async (e) => {
  const t = getCookie(e, COOKIE)
  if (t) await prisma.session.deleteMany({ where: { tokenHash: sha256(t) } })
  deleteCookie(e, COOKIE, { path: '/' })
  return { ok: true }
})
