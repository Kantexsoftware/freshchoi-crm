export const parseKey = (k: string) => /^\d+$/.test(k) ? { customerId: +k, addr: '' } : { customerId: null as number | null, addr: '+' + k.replace(/^a-/, '').replace(/\D/g, '') }
export const chatKey = (m: { customerId: number | null; fromAddr: string }) => m.customerId ? String(m.customerId) : 'a-' + m.fromAddr.replace(/\D/g, '')
export const isUnread = (m: { direction: string; readAt: Date | null; status: string }) => m.direction === 'IN' && !m.readAt && ['NIEUW', 'NAGEVRAAGD'].includes(m.status)
export const rankState = (s: string) => ({ SENT: 1, DELIVERED: 2, READ: 3 } as Record<string, number>)[s] ?? 0
