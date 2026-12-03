export const ROLE_LABEL = { KANTOOR: 'Kantoor', MAGAZIJN: 'Magazijn / picker', BEHEER: 'Beheer', CHAUFFEUR: 'Chauffeur', KLANT: 'Klant' } as const
export const roleHome = (r: string | null) => (r === 'MAGAZIJN' ? '/pick' : r === 'CHAUFFEUR' ? '/chauffeur' : r === 'KLANT' ? '/portaal' : '/')
export function useNav() {
  const role = useRole()
  const all = [
    { to: '/', label: 'Start', icon: 'home', roles: ['KANTOOR', 'BEHEER'] },
    { to: '/inbox', label: 'Inbox', icon: 'inbox', roles: ['KANTOOR', 'BEHEER'] },
    { to: '/orders', label: 'Orders', icon: 'orders', roles: ['KANTOOR', 'BEHEER', 'MAGAZIJN'] },
    { to: '/pick', label: 'Picken', icon: 'pick', roles: ['MAGAZIJN', 'BEHEER', 'KANTOOR'] },
    { to: '/leveringen', label: 'Leveringen', icon: 'truck', roles: ['KANTOOR', 'BEHEER', 'MAGAZIJN'] },
    { to: '/rapportage', label: 'Rapportage', icon: 'chart', roles: ['KANTOOR', 'BEHEER'] },
    { to: '/facturatie', label: 'Facturatie', icon: 'bon', roles: ['KANTOOR', 'BEHEER'] },
    { to: '/klanten', label: 'Klanten', icon: 'users', roles: ['KANTOOR', 'BEHEER'] },
    { to: '/service', label: 'Klantenservice', icon: 'chat', roles: ['KANTOOR', 'BEHEER'] },
    { to: '/producten', label: 'Producten', icon: 'leaf', roles: ['KANTOOR', 'BEHEER'] },
    { to: '/voorraad', label: 'Voorraad', icon: 'stock', roles: ['KANTOOR', 'BEHEER', 'MAGAZIJN'] },
    { to: '/beheer', label: 'Beheer', icon: 'settings', roles: ['BEHEER'] },
    { to: '/ritten', label: 'Ritten', icon: 'truck', roles: ['KANTOOR', 'BEHEER'] },
    { to: '/agenda', label: 'Agenda', icon: 'cal', roles: ['KANTOOR', 'BEHEER', 'MAGAZIJN'] },
    { to: '/assistent', label: 'AI-assistent', icon: 'chat', roles: ['KANTOOR', 'BEHEER', 'MAGAZIJN'] }
  ]
  const items = computed(() => all.filter(i => role.value && i.roles.includes(role.value)))
  const bottom = computed(() => role.value === 'MAGAZIJN'
    ? [all[3], all[2], all[4], all[10]]
    : [all[0], all[1], all[2], all[3], { to: '/meer', label: 'Meer', icon: 'more', roles: [] }])
  return { items, bottom }
}
