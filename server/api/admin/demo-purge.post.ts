import { purgeDemo } from '../../utils/demoPurge'
// BEHEER: { apply: false } = alleen tellen (droogloop), { apply: true, confirm: 'VERWIJDER DEMO' } = echt verwijderen
export default defineEventHandler(async (e) => {
  const b = await readBody(e).catch(() => ({}))
  const apply = b?.apply === true && b?.confirm === 'VERWIJDER DEMO'
  return purgeDemo(apply)
})
