export default defineEventHandler(async (e) => { await requireUser(e); return { key: (await vapid()).pub } })
