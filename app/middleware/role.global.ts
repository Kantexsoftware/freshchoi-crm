export default defineNuxtRouteMiddleware(async (to) => {
  const me = useMe()
  if (!me.value || import.meta.client === false) {
    try { me.value = (await $fetch<{ user: Me }>('/api/auth/me', { headers: useRequestHeaders(['cookie']) })).user } catch { me.value = null }
  }
  if (to.path.startsWith('/t/') || to.path === '/tv') return
  if (!me.value && to.path !== '/login') return navigateTo('/login')
  if (me.value && to.path === '/login') return navigateTo(roleHome(me.value.role))
  if (me.value?.role === 'KLANT' && !to.path.startsWith('/portaal')) return navigateTo('/portaal')
  if (me.value?.role === 'CHAUFFEUR' && !to.path.startsWith('/chauffeur')) return navigateTo('/chauffeur')
  if (me.value?.role === 'MAGAZIJN' && to.path === '/') return navigateTo('/pick')
})
