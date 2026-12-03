import { writeFile } from 'node:fs/promises'
import { join } from 'node:path'
import { randomBytes } from 'node:crypto'
// multipart: field "file" + optional productId (foto) of kind=logo
export default defineEventHandler(async (e) => {
  const parts = await readMultipartFormData(e)
  const f = parts?.find(p => p.name === 'file' && p.filename)
  if (!f) throw createError({ statusCode: 400, statusMessage: 'Kies een afbeelding' })
  const ext = (f.filename!.split('.').pop() || '').toLowerCase()
  if (!IMG_MIME[ext] || f.data.length > 8_000_000) throw createError({ statusCode: 400, statusMessage: 'Alleen png/jpg/webp/gif tot 8 MB' })
  const name = `${Date.now()}-${randomBytes(4).toString('hex')}.${ext}`
  await writeFile(join(uploadDir(), name), f.data)
  const field = (n: string) => parts!.find(p => p.name === n)?.data.toString()
  const pid = +(field('productId') || 0)
  if (pid) { const has = await prisma.productImage.count({ where: { productId: pid } }); await prisma.productImage.create({ data: { productId: pid, file: name, main: !has } }) }
  if (field('kind') === 'logo') await setSetting('company.logo', name)
  return { ok: true, file: name }
})
