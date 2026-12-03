export default defineEventHandler(() => prisma.product.findMany({ orderBy: { name: 'asc' }, include: { images: { where: { main: true }, take: 1 } } }))
