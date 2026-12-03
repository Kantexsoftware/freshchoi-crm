import { readFile } from 'node:fs/promises'
import { join } from 'node:path'
export default defineEventHandler(async (e) => {
  const name = safeName(getRouterParam(e, 'name')!); const ext = name.split('.').pop()!.toLowerCase()
  if (!IMG_MIME[ext]) throw createError({ statusCode: 404 })
  try { const b = await readFile(join(uploadDir(), name)); setHeader(e, 'content-type', IMG_MIME[ext]); setHeader(e, 'cache-control', 'private, max-age=3600'); return b } catch { throw createError({ statusCode: 404 }) }
})
