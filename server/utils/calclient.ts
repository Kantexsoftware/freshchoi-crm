// Pure Google/Microsoft Graph kalender-client (injecteerbare fetch → unit-testbaar met gemockte HTTP)
export type Provider = 'google' | 'microsoft'
export type Cfg = { clientId: string; clientSecret: string; tenant?: string; redirect: string }
export type Ev = { uid: string; title: string; start: string; end?: string; allDay: boolean; location?: string; notes?: string }
export class CalError extends Error { constructor(m: string, public status = 0) { super(m) } }
export const configured = (c: { clientId: string; clientSecret: string }) => !!(c.clientId && c.clientSecret)
const GSCOPE = 'https://www.googleapis.com/auth/calendar openid email', MSCOPE = 'offline_access Calendars.ReadWrite User.Read'
export const stableId = async (uid: string) => { const { createHash } = await import('node:crypto'); return createHash('sha1').update(uid).digest('hex') }

export function authUrl(p: Provider, c: Cfg, state: string) {
  if (p === 'google') return 'https://accounts.google.com/o/oauth2/v2/auth?' + new URLSearchParams({ client_id: c.clientId, redirect_uri: c.redirect, response_type: 'code', scope: GSCOPE, access_type: 'offline', prompt: 'consent', state })
  return `https://login.microsoftonline.com/${c.tenant || 'common'}/oauth2/v2.0/authorize?` + new URLSearchParams({ client_id: c.clientId, redirect_uri: c.redirect, response_type: 'code', scope: MSCOPE, response_mode: 'query', state })
}
export function createCalClient(p: Provider, c: Cfg, f: typeof fetch = fetch) {
  const tokenUrl = p === 'google' ? 'https://oauth2.googleapis.com/token' : `https://login.microsoftonline.com/${c.tenant || 'common'}/oauth2/v2.0/token`
  const base = p === 'google' ? 'https://www.googleapis.com/calendar/v3' : 'https://graph.microsoft.com/v1.0'
  const tok = async (body: Record<string, string>) => {
    const r = await f(tokenUrl, { method: 'POST', headers: { 'content-type': 'application/x-www-form-urlencoded' }, body: new URLSearchParams({ client_id: c.clientId, client_secret: c.clientSecret, redirect_uri: c.redirect, ...(p === 'microsoft' ? { scope: MSCOPE } : {}), ...body }) })
    const j: any = await r.json().catch(() => ({})); if (!r.ok || !j.access_token) throw new CalError(j.error_description || j.error || `Token-aanvraag mislukt (${r.status})`, r.status)
    return { access: j.access_token as string, refresh: (j.refresh_token as string) || '', expiresIn: +j.expires_in || 3600, idToken: j.id_token as string | undefined }
  }
  const api = async (access: string, method: string, path: string, body?: any) => {
    const r = await f(path.startsWith('http') ? path : base + path, { method, headers: { authorization: `Bearer ${access}`, 'content-type': 'application/json', ...(p === 'microsoft' ? { prefer: 'outlook.timezone="Europe/Amsterdam"' } : {}) }, body: body ? JSON.stringify(body) : undefined })
    if (r.status === 204 || (method === 'DELETE' && r.ok)) return {} as any
    const j: any = await r.json().catch(() => ({})); if (!r.ok) throw new CalError(j?.error?.message || `${p} API ${r.status}`, r.status); return j
  }
  const toApi = (e: Ev) => {
    const day = (s: string) => s.slice(0, 10), nxt = (s: string) => { const d = new Date(day(s) + 'T12:00:00Z'); d.setUTCDate(d.getUTCDate() + 1); return d.toISOString().slice(0, 10) }
    const end = e.end && e.end > e.start ? e.end : e.start
    if (p === 'google') return { summary: e.title, description: e.notes || '', location: e.location || '', ...(e.allDay ? { start: { date: day(e.start) }, end: { date: nxt(end) } } : { start: { dateTime: e.start + ':00', timeZone: 'Europe/Amsterdam' }, end: { dateTime: (e.end && e.end > e.start ? e.end : e.start) + ':00', timeZone: 'Europe/Amsterdam' } }) }
    return { subject: e.title, body: { contentType: 'text', content: e.notes || '' }, location: { displayName: e.location || '' }, isAllDay: e.allDay, ...(e.allDay ? { start: { dateTime: day(e.start) + 'T00:00:00', timeZone: 'Europe/Amsterdam' }, end: { dateTime: nxt(end) + 'T00:00:00', timeZone: 'Europe/Amsterdam' } } : { start: { dateTime: e.start + ':00', timeZone: 'Europe/Amsterdam' }, end: { dateTime: end + ':00', timeZone: 'Europe/Amsterdam' } }) }
  }
  const fromApi = (x: any) => {
    if (p === 'google') { const ad = !!x.start?.date; return { id: x.id as string, cancelled: x.status === 'cancelled', title: x.summary || '(zonder titel)', allDay: ad, start: ad ? x.start.date : String(x.start?.dateTime || '').slice(0, 16), end: ad ? x.end?.date : String(x.end?.dateTime || '').slice(0, 16), location: x.location || '', notes: x.description || '' } }
    const ad = !!x.isAllDay; return { id: x.id as string, cancelled: !!x.isCancelled || !!x['@removed'], title: x.subject || '(zonder titel)', allDay: ad, start: String(x.start?.dateTime || '').slice(0, ad ? 10 : 16), end: String(x.end?.dateTime || '').slice(0, ad ? 10 : 16), location: x.location?.displayName || '', notes: x.body?.content || '' }
  }
  return {
    exchange: (code: string) => tok({ grant_type: 'authorization_code', code }), refresh: (rt: string) => tok({ grant_type: 'refresh_token', refresh_token: rt }),
    async whoami(access: string) { return p === 'google' ? (await api(access, 'GET', 'https://www.googleapis.com/oauth2/v2/userinfo')).email as string : ((await api(access, 'GET', '/me')).mail || '') as string },
    /** Dedicated "Freshchoi OS"-agenda aanmaken of vinden */
    async ensureCalendar(access: string) {
      if (p === 'google') { const l = await api(access, 'GET', '/users/me/calendarList'); const x = (l.items || []).find((i: any) => i.summary === 'Freshchoi OS'); if (x) return x.id as string; return (await api(access, 'POST', '/calendars', { summary: 'Freshchoi OS', timeZone: 'Europe/Amsterdam' })).id as string }
      const l = await api(access, 'GET', '/me/calendars'); const x = (l.value || []).find((i: any) => i.name === 'Freshchoi OS'); if (x) return x.id as string; return (await api(access, 'POST', '/me/calendars', { name: 'Freshchoi OS' })).id as string
    },
    async listCalendars(access: string) { if (p === 'google') return ((await api(access, 'GET', '/users/me/calendarList')).items || []).map((i: any) => ({ id: i.id, name: i.summary })); return ((await api(access, 'GET', '/me/calendars')).value || []).map((i: any) => ({ id: i.id, name: i.name })) },
    async create(access: string, cal: string, e: Ev) { if (p === 'google') { const id = await stableId(e.uid); try { return (await api(access, 'POST', `/calendars/${encodeURIComponent(cal)}/events`, { id, ...toApi(e) })).id as string } catch (er: any) { if (er.status === 409) { await api(access, 'PUT', `/calendars/${encodeURIComponent(cal)}/events/${id}`, toApi(e)); return id } throw er } } return (await api(access, 'POST', `/me/calendars/${cal}/events`, toApi(e))).id as string },
    async update(access: string, cal: string, id: string, e: Ev) { if (p === 'google') await api(access, 'PUT', `/calendars/${encodeURIComponent(cal)}/events/${id}`, toApi(e)); else await api(access, 'PATCH', `/me/events/${id}`, toApi(e)) },
    async remove(access: string, cal: string, id: string) { try { await api(access, 'DELETE', p === 'google' ? `/calendars/${encodeURIComponent(cal)}/events/${id}` : `/me/events/${id}`) } catch (er: any) { if (er.status !== 404 && er.status !== 410) throw er } },
    /** Importeer: Google syncToken (incrementeel) of tijdvenster; Graph calendarView (venster, eventueel met delta niet nodig) */
    async importEvents(access: string, cal: string, from: string, to: string, syncToken = '') {
      if (p === 'google') { const q = new URLSearchParams(syncToken ? { syncToken, showDeleted: 'true' } : { timeMin: from + 'T00:00:00Z', timeMax: to + 'T00:00:00Z', singleEvents: 'true', showDeleted: 'true' }); const items: any[] = []; let next = ''
        for (let i = 0; i < 10; i++) { const j = await api(access, 'GET', `/calendars/${encodeURIComponent(cal)}/events?${q}${next ? '&pageToken=' + next : ''}`); items.push(...(j.items || [])); if (j.nextPageToken) next = j.nextPageToken; else return { events: items.map(fromApi), syncToken: j.nextSyncToken || '' } }
        return { events: items.map(fromApi), syncToken: '' } }
      const j = await api(access, 'GET', `/me/calendars/${cal}/calendarView?startDateTime=${from}T00:00:00&endDateTime=${to}T00:00:00&$top=200`); return { events: (j.value || []).map(fromApi), syncToken: '' }
    },
    /** Push-notificaties: Google watch-channel / Graph-subscription */
    async watch(access: string, cal: string, hook: string, secret: string, id: string) {
      if (p === 'google') { const j = await api(access, 'POST', `/calendars/${encodeURIComponent(cal)}/events/watch`, { id, type: 'web_hook', address: hook, token: secret }); return { channelId: j.id as string, resourceId: j.resourceId as string, expires: new Date(+j.expiration) } }
      const exp = new Date(Date.now() + 2 * 24 * 3600e3); const j = await api(access, 'POST', '/subscriptions', { changeType: 'created,updated,deleted', notificationUrl: hook, resource: `/me/calendars/${cal}/events`, expirationDateTime: exp.toISOString(), clientState: secret }); return { channelId: j.id as string, resourceId: '', expires: new Date(j.expirationDateTime) }
    },
    async unwatch(access: string, channelId: string, resourceId: string) { try { if (p === 'google') await api(access, 'POST', '/channels/stop', { id: channelId, resourceId }); else await api(access, 'DELETE', `/subscriptions/${channelId}`) } catch {} }
  }
}
