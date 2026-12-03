export default defineEventHandler(async (e) => {
  const id = +getRouterParam(e, 'id')!; const { imageId, main } = await readBody(e)
  if (main) { await prisma.productImage.updateMany({ where: { productId: id }, data: { main: false } }); await prisma.productImage.update({ where: { id: +imageId }, data: { main: true } }) }
  else await prisma.productImage.delete({ where: { id: +imageId } })
  return { ok: true }
})
