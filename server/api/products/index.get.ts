export default defineEventHandler(() => prisma.product.findMany({ orderBy: { name: 'asc' } }))
