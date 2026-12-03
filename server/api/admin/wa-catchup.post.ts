export default defineEventHandler(async () => ({ ...(await waCatchUp()) }))
