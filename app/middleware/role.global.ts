export default defineNuxtRouteMiddleware((to) => {
  const role = useRole()
  if (!role.value && to.path !== '/login') return navigateTo('/login')
  if (role.value === 'MAGAZIJN' && to.path === '/') return navigateTo('/pick')
})
