// {provider, action: 'sync'|'disconnect'|'calendars'|'import', calendarId?}
export default defineEventHandler(async (e) => {
  const me = requireUser(e), b = await readBody(e), p = b?.provider as 'google' | 'microsoft'
  if (!['google', 'microsoft'].includes(p)) throw createError({ statusCode: 400, statusMessage: 'Onbekende provider' })
  const l = await prisma.calLink.findUnique({ where: { userId_provider: { userId: me.id, provider: p } } }); if (!l) throw createError({ statusCode: 404, statusMessage: 'Niet gekoppeld' })
  if (b.action === 'disconnect') { try { if (l.channelId) await client(p).unwatch(await accessFor(l), l.channelId, l.resourceId) } catch {} await prisma.calPush.deleteMany({ where: { linkId: l.id } }); await prisma.calLink.delete({ where: { id: l.id } }); return { ok: true } }
  if (b.action === 'calendars') return { calendars: await client(p).listCalendars(await accessFor(l)) }
  if (b.action === 'import') { await prisma.calLink.update({ where: { id: l.id }, data: { importCalendarId: String(b.calendarId || 'primary'), syncToken: '', channelId: '' } }); }
  try { return { ok: true, ...(await syncLink(l.id)) } } catch (er: any) { throw createError({ statusCode: 502, statusMessage: 'Synchronisatie mislukt: ' + er.message }) }
})
