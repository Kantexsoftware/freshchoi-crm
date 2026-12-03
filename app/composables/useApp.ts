export type Me = { id: number; email: string; name: string; role: 'KANTOOR' | 'MAGAZIJN' | 'BEHEER' | 'CHAUFFEUR' | 'KLANT' } | null
export const useMe = () => useState<Me>('me', () => null)
export const useRole = () => { const me = useMe(); return computed(() => me.value?.role ?? null) }
export async function logout() { try { await $fetch('/api/auth/logout', { method: 'POST' }) } catch {} ; useMe().value = null; await navigateTo('/login') }
export const useDag = () => useState<string>('dag', () => todayStr())
export function usePolling(fn: () => unknown, ms = 5000) {
  let t: ReturnType<typeof setInterval>
  onMounted(() => { t = setInterval(() => { if (!document.hidden) fn() }, ms) })
  onBeforeUnmount(() => clearInterval(t))
}
export function useToast() {
  const t = useState<{ msg: string; kind: 'ok' | 'err' } | null>('toast', () => null)
  let timer: ReturnType<typeof setTimeout>
  return { toast: t, show(msg: string, kind: 'ok' | 'err' = 'ok') { t.value = { msg, kind }; clearTimeout(timer); timer = setTimeout(() => (t.value = null), 3500) } }
}
/** POST helper met nette Nederlandse foutmelding */
export async function api<T = any>(url: string, body?: any, method = 'POST'): Promise<T> {
  try { return await $fetch<T>(url, { method: method as any, body }) }
  catch (e: any) { throw new Error(e?.data?.statusMessage || e?.statusMessage || 'Er ging iets mis. Probeer het opnieuw.') }
}
