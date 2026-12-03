export const STATUSES = ['NOG_BEVESTIGEN', 'BEVESTIGD', 'WORDT_GEPICKT', 'GECONTROLEERD', 'BON_AANGEMAAKT'] as const
export const STATUS_LABEL: Record<string, string> = {
  NOG_BEVESTIGEN: 'Nog bevestigen', BEVESTIGD: 'Bevestigd', WORDT_GEPICKT: 'Wordt gepickt',
  GECONTROLEERD: 'Gecontroleerd', BON_AANGEMAAKT: 'Bon aangemaakt'
}
export const CHANNEL_LABEL: Record<string, string> = { WHATSAPP: 'WhatsApp', EMAIL: 'E-mail', TELEFOON: 'Telefoon', HANDMATIG: 'Handmatig', IMPORT: 'Import' }
export const eur = (n: number) => new Intl.NumberFormat('nl-NL', { style: 'currency', currency: 'EUR' }).format(n)
export const originLabel = (o: string, country: string) => o === 'EIGEN' ? 'Eigen productie' : `Import · ${country}`
export const fmtTime = (d: string | Date) => new Date(d).toLocaleString('nl-NL', { day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit' })
