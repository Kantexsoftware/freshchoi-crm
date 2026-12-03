export default defineEventHandler(async (e) => { await tvAuth(e); return tvData() })
