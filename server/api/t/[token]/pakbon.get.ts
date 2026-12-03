export default defineEventHandler(async (e) => {
  const t = String(getRouterParam(e, 'token')); const s = /^[a-f0-9]{32}$/.test(t) ? await prisma.stop.findUnique({ where: { token: t } }) : null
  if (!s) throw createError({ statusCode: 404, statusMessage: 'Onbekende link' })
  setHeader(e, 'content-type', 'application/pdf'); setHeader(e, 'content-disposition', 'inline; filename="pakbon.pdf"'); return await pdfPakbon(s.orderId)
})
