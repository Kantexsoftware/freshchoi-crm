export default defineEventHandler(async (e) => { const u = await requireUser(e); return executeAction(+getRouterParam(e, 'id')!, u.id, u.role) })
