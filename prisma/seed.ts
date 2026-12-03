import { prisma } from '../server/utils/db'
import { ensureUsers, backfillSkus } from '../server/utils/auth'
import { resetDemo } from '../server/utils/seedData'
const ifEmpty = process.argv.includes('--if-empty')
const n = await prisma.customer.count()
if (ifEmpty && n > 0) console.log(`DB bevat al data (${n} klanten) – seed overgeslagen`)
else { await resetDemo(); console.log('Demo-data geladen:', await prisma.order.count(), 'orders,', await prisma.product.count(), 'producten,', await prisma.customer.count(), 'klanten') }
await ensureUsers(); await backfillSkus()
await prisma.$disconnect()
