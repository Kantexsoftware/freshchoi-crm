export default defineEventHandler(async () => ({ ok: true, customers: await prisma.customer.count() }))
