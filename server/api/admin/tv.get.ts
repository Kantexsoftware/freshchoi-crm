export default defineEventHandler(async () => { const s = await getSettings(); return { active: !!s['tv.tokenHash'], createdAt: s['tv.tokenAt'] || null } })
