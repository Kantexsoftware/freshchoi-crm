// Nieuwe rit voor een leverdag
export default defineEventHandler(async (e) => {
  const b = await readBody(e), dag = String(b?.dag || ''); if (!/^\d{4}-\d{2}-\d{2}$/.test(dag)) throw createError({ statusCode: 400, statusMessage: 'Kies een geldige leverdag' })
  const n = await prisma.route.count({ where: { dag } }); const r = await prisma.route.create({ data: { dag, name: String(b.name || `Rit ${n + 1}`).slice(0, 40) } }); return { ok: true, id: r.id }
})
