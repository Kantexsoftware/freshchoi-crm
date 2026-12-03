export default defineEventHandler(async (e) => { const ev = await prisma.calEvent.create({ data: cleanEvent(await readBody(e)) }); return { ok: true, id: ev.id } })
