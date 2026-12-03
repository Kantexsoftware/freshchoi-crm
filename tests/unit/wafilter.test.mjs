import test from 'node:test'; import assert from 'node:assert/strict'
import { ignoreReason, senderPhone, samePhone, normPhone } from '../../server/utils/wafilter.ts'
const o = { mode: 'KLANTEN', allow: ['+31103220410', '+31629142001'], customerPhones: ['06 12345678', '+31 10 123 4567'] }
const t = (key, message = { conversation: 'hoi' }) => ({ key, message })
test('groepen/status/eigen/systeem genegeerd', () => {
  assert.equal(ignoreReason(t({ remoteJid: '1203@g.us', participant: '3161@s.whatsapp.net' }), o), 'GROEP')
  assert.equal(ignoreReason(t({ remoteJid: 'status@broadcast' }), o), 'STATUS')
  assert.equal(ignoreReason(t({ remoteJid: '31612345678@s.whatsapp.net', fromMe: true }), o), 'EIGEN')
  assert.equal(ignoreReason(t({ remoteJid: '31612345678@s.whatsapp.net' }, { protocolMessage: {} }), o), 'SYSTEEM')
  assert.equal(ignoreReason(t({ remoteJid: '31612345678@s.whatsapp.net' }, { reactionMessage: {} }), o), 'SYSTEEM')
})
test('klant + allowlist toegestaan, onbekend genegeerd', () => {
  assert.equal(ignoreReason(t({ remoteJid: '31612345678@s.whatsapp.net' }), o), null)
  assert.equal(ignoreReason(t({ remoteJid: '31629142001@s.whatsapp.net' }), o), null)
  assert.equal(ignoreReason(t({ remoteJid: '31699999999@s.whatsapp.net' }), o), 'ONBEKEND_NUMMER')
  assert.equal(ignoreReason(t({ remoteJid: '31699999999@s.whatsapp.net' }), { ...o, mode: 'ALLES' }), null)
})
test('@lid wordt via remoteJidAlt/senderPn opgelost', () => {
  const k = { remoteJid: '98765432101234@lid', remoteJidAlt: '31612345678@s.whatsapp.net' }
  assert.equal(senderPhone(t(k)), '+31612345678'); assert.equal(ignoreReason(t(k), o), null)
  assert.equal(senderPhone({ key: { remoteJid: '1@lid' }, senderPn: '31629142001@s.whatsapp.net', message: {} }), '+31629142001')
  assert.equal(ignoreReason(t({ remoteJid: '98765432101234@lid' }), o), 'GEEN_NUMMER')
  assert.equal(ignoreReason(t({ remoteJid: '98765432101234@lid', remoteJidAlt: '31611111111@s.whatsapp.net' }), o), 'ONBEKEND_NUMMER')
})
test('telefoonnormalisatie', () => { assert.equal(normPhone('06 1234 5678'), '31612345678'); assert.ok(samePhone('+31 6 12345678', '0612345678')); assert.ok(!samePhone('0612345678', '0612345679')) })
