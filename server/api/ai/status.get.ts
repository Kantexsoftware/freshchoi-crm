export default defineEventHandler(async () => { const { key, ...s } = await aiStatus(); return s })
