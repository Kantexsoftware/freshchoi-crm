export default defineEventHandler((e) => ({ user: e.context.user ?? null }))
