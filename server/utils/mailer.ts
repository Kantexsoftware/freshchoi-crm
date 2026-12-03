import nodemailer from 'nodemailer'

const esc = (s: string) => s.replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]!))

export function codeMail(name: string, code: string) {
  const spaced = `${code.slice(0, 3)} ${code.slice(3)}`
  const text = `Hallo ${name},\n\nJe inlogcode voor Freshchoi OS is: ${code}\n\nDe code is 10 minuten geldig en kan één keer gebruikt worden. Heb je dit niet aangevraagd? Dan kun je deze e-mail negeren.\n\nFreshchoi OS`
  const html = `<!doctype html><html lang="nl"><body style="margin:0;background:#F3F6F1;font-family:Inter,Arial,sans-serif;color:#1F2A1F">
<table role="presentation" width="100%" cellpadding="0" cellspacing="0"><tr><td align="center" style="padding:24px 12px">
<table role="presentation" width="480" style="max-width:480px;width:100%;background:#fff;border-radius:14px;overflow:hidden;box-shadow:0 2px 8px rgba(31,42,31,.08)">
<tr><td style="background:#386B3A;padding:22px 28px;font:700 28px Poppins,Arial,sans-serif;letter-spacing:-.5px"><span style="color:#fff">fresh</span><span style="color:#F57B20">choi</span></td></tr>
<tr><td style="padding:28px">
<p style="margin:0 0 12px;font-size:16px">Hallo ${esc(name)},</p>
<p style="margin:0 0 20px;font-size:16px">Gebruik deze code om in te loggen bij Freshchoi OS:</p>
<div style="text-align:center;margin:0 0 20px"><span style="display:inline-block;background:#FEF1E6;border:2px solid #F57B20;border-radius:12px;padding:14px 26px;font:700 36px 'Courier New',monospace;letter-spacing:8px;color:#1F2A1F">${spaced}</span></div>
<p style="margin:0 0 8px;font-size:14px;color:#596070">De code is 10 minuten geldig en werkt één keer.</p>
<p style="margin:0;font-size:14px;color:#596070">Heb je dit niet aangevraagd? Dan kun je deze e-mail negeren.</p>
</td></tr><tr><td style="background:#F3F6F1;padding:14px 28px;font-size:12px;color:#596070">Freshchoi OS · demo-omgeving</td></tr></table></td></tr></table></body></html>`
  return { subject: `${code} is je inlogcode voor Freshchoi OS`, text, html }
}

export async function sendPlainMail(to: string, subject: string, text: string) {
  const c = useRuntimeConfig(); if (!c.smtpHost || !to || to.includes('.example')) return false
  const port = Number(c.smtpPort) || 587, secure = String(c.smtpSecure) === 'true' || port === 465
  const t = nodemailer.createTransport({ host: c.smtpHost, port, secure, requireTLS: !secure, auth: c.smtpUser ? { user: c.smtpUser, pass: c.smtpPass } : undefined, connectionTimeout: 10000 })
  await t.sendMail({ from: c.smtpFrom || c.smtpUser, to, subject, text }); return true
}
/** Verstuurt de inlogcode. Zonder SMTP-config: alleen loggen (zonder code, tenzij NUXT_DEV_SHOW_CODE=1). */
export async function sendLoginCode(to: string, name: string, code: string) {
  const c = useRuntimeConfig()
  if (!c.smtpHost) {
    console.log(`[auth] code sent (SMTP niet geconfigureerd, geen mail verstuurd) → ${to}${c.devShowCode === '1' || (c.devShowCode as unknown) === 1 ? ` [DEV code ${code}]` : ''}`)
    return false
  }
  const port = Number(c.smtpPort) || 587
  const secure = String(c.smtpSecure) === 'true' || port === 465
  const t = nodemailer.createTransport({
    host: c.smtpHost, port, secure, requireTLS: String(c.smtpRequireTls) === 'true' || (!secure && port === 587),
    auth: c.smtpUser ? { user: c.smtpUser, pass: c.smtpPass } : undefined, connectionTimeout: 10000, greetingTimeout: 10000, socketTimeout: 15000
  })
  const m = codeMail(name, code)
  await t.sendMail({ from: c.smtpFrom || c.smtpUser, to, subject: m.subject, text: m.text, html: m.html })
  console.log(`[auth] code sent → ${to}`)
  return true
}

export async function sendHtmlMail(to: string, subject: string, text: string, html: string) {
  const c = useRuntimeConfig(); if (!c.smtpHost || !to || to.includes('.example')) return false
  const port = Number(c.smtpPort) || 587, secure = String(c.smtpSecure) === 'true' || port === 465
  const t = nodemailer.createTransport({ host: c.smtpHost, port, secure, requireTLS: !secure, auth: c.smtpUser ? { user: c.smtpUser, pass: c.smtpPass } : undefined, connectionTimeout: 10000 })
  await t.sendMail({ from: c.smtpFrom || c.smtpUser, to, subject, text, html }); return true
}
export function inviteMail(name: string, company: string, url: string) {
  const text = `Hallo ${name},\n\n${company} heeft u toegang gegeven tot het Freshchoi klantportaal. Daar plaatst u bestellingen en volgt u uw levering.\n\nGa naar ${url}, vul uw e-mailadres in en vraag een inlogcode aan. Daarna kunt u een eigen pincode instellen.\n\nFreshchoi`
  const html = `<!doctype html><html lang="nl"><body style="margin:0;background:#F3F6F1;font-family:Inter,Arial,sans-serif;color:#1F2A1F"><table role="presentation" width="100%"><tr><td align="center" style="padding:24px 12px"><table role="presentation" width="480" style="max-width:480px;width:100%;background:#fff;border-radius:14px;overflow:hidden"><tr><td style="background:#386B3A;padding:22px 28px;font:700 28px Poppins,Arial,sans-serif"><span style="color:#fff">fresh</span><span style="color:#F57B20">choi</span></td></tr><tr><td style="padding:28px;font-size:16px"><p>Hallo ${esc(name)},</p><p>${esc(company)} heeft u toegang gegeven tot het <b>Freshchoi klantportaal</b>: bestellen, levering volgen en pakbonnen downloaden.</p><p style="text-align:center;margin:24px 0"><a href="${esc(url)}" style="background:#E56A10;color:#fff;font-weight:700;text-decoration:none;padding:14px 26px;border-radius:12px;display:inline-block">Naar het portaal</a></p><p style="font-size:14px;color:#596070">Vul uw e-mailadres in en vraag een inlogcode aan. Daarna kunt u een pincode instellen.</p></td></tr></table></td></tr></table></body></html>`
  return { subject: 'Uw toegang tot het Freshchoi klantportaal', text, html }
}
