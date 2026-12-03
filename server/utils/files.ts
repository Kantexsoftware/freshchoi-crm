import { mkdirSync, existsSync } from 'node:fs'
import { dirname, join } from 'node:path'
export function uploadDir() {
  const u = (process.env.DATABASE_URL || 'file:/data/freshchoi.db').replace(/^file:/, '')
  const d = join(dirname(u.startsWith('/') ? u : join(process.cwd(), 'prisma', u)), 'uploads')
  if (!existsSync(d)) mkdirSync(d, { recursive: true }); return d
}
export const safeName = (n: string) => n.replace(/[^a-zA-Z0-9._-]/g, '_').slice(-80)
export const IMG_MIME: Record<string, string> = { png: 'image/png', jpg: 'image/jpeg', jpeg: 'image/jpeg', webp: 'image/webp', gif: 'image/gif' }
