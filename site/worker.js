// Serves the static site, the contact form, delivered through Resend, and the way back from Google for trying the app at home.
// Secret: RESEND_API_KEY (Cloudflare dashboard). The key is never stored in the repository.
import { COLUMNS, ROLES, TIMES, TOPICS } from './questionnaire.mjs'

const TO = 'vestigia.men@gmail.com'
const FROM = 'Vestigia <site@vestigia.men>'
const MAX_BYTES = 32_000

const json = (status, body) =>
  Response.json(body, { status, headers: { 'Cache-Control': 'no-store', 'X-Content-Type-Options': 'nosniff' } })

const line = (value, max) => String(value ?? '').replace(/[\r\n\t]+/g, ' ').trim().slice(0, max)

const escape = (v) => v.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;')
/** A table program would run a value that begins like a formula. */
const cell = (v) => (/^[=+\-@\t\r]/.test(v) ? `'${v}` : v)
const base64 = (v) => btoa(Array.from(new TextEncoder().encode(v), (b) => String.fromCharCode(b)).join(''))

/** An application as a row of a table: to be copied from the letter into a spreadsheet, or opened as a file. */
function asTable(row) {
  const cells = COLUMNS.map((c) => cell(String(row[c])))
  const html = (tag, values) => `<tr>${values.map((v) => `<${tag} style="border:1px solid #999;padding:4px 8px;text-align:left;vertical-align:top">${escape(v).replace(/\n/g, '<br>')}</${tag}>`).join('')}</tr>`
  const csv = (values) => values.map((v) => `"${v.replace(/"/g, '""')}"`).join(',')
  return {
    html: `<table style="border-collapse:collapse">${html('th', COLUMNS)}${html('td', cells)}</table>`,
    // The mark at the beginning tells Excel that the letters are not only Latin.
    csv: `\uFEFF${csv(COLUMNS)}\r\n${csv(cells)}\r\n`,
  }
}

export async function contact(request, env) {
  if (request.method === 'GET') return json(200, { ready: Boolean(env.RESEND_API_KEY) })
  if (request.method !== 'POST') return json(405, { error: 'method_not_allowed' })
  if (request.headers.get('Origin') !== new URL(request.url).origin) return json(403, { error: 'wrong_origin' })
  if (!env.RESEND_API_KEY) return json(503, { error: 'not_configured' })

  if (env.CONTACT_LIMIT) {
    const { success } = await env.CONTACT_LIMIT.limit({ key: request.headers.get('CF-Connecting-IP') ?? 'unknown' })
    if (!success) return json(429, { error: 'too_many_requests' })
  }

  const raw = await request.text()
  if (raw.length > MAX_BYTES) return json(413, { error: 'too_large' })
  let data
  try {
    data = JSON.parse(raw)
  } catch {
    return json(400, { error: 'invalid_request' })
  }
  if (!data || typeof data !== 'object') return json(400, { error: 'invalid_request' })

  // People never see this field; only automated senders fill it in.
  if (data.website) return json(200, { ok: true })

  const name = line(data.name, 100)
  const email = line(data.email, 200)
  const message = String(data.message ?? '').trim()
  const language = line(data.language, 10)
  // A page opened before the topics appeared does not send one.
  const topic = data.topic === undefined ? 'support' : TOPICS.find((t) => t === data.topic)
  if (!topic || !/^[^\s@<>,;]+@[^\s@<>,;]+\.[^\s@<>,;]+$/.test(email) || message.length < 5 || message.length > 5000) {
    return json(422, { error: 'invalid_fields' })
  }

  const mail = {
    subject: `Vestigia ${topic}: ${name || email}`,
    text: `Topic: ${topic}\nName: ${name || '-'}\nEmail: ${email}\nSite language: ${language || '-'}\n\n${message}`,
  }
  if (topic === 'application') {
    const roles = ROLES.filter((r) => Array.isArray(data.roles) && data.roles.includes(r))
    const time = TIMES.find((t) => t === data.time)
    const link = line(data.link, 300)
    if (!name || !roles.length || !time) return json(422, { error: 'invalid_fields' })
    const date = new Date().toISOString().slice(0, 10)
    const row = { date, name, email, country: line(data.country, 100), languages: line(data.languages, 200), roles: roles.join(', '), time, link, message, site_language: language }
    const { html, csv } = asTable(row)
    mail.subject += ` (${row.roles})`
    mail.text = COLUMNS.map((c) => `${c}: ${row[c] || '-'}`).join('\n')
    mail.html = html
    mail.attachments = [{ filename: `application-${date}.csv`, content: base64(csv) }]
  }

  let reply
  try {
    reply = await fetch('https://api.resend.com/emails', {
      method: 'POST',
      headers: { Authorization: `Bearer ${env.RESEND_API_KEY}`, 'Content-Type': 'application/json' },
      body: JSON.stringify({
        from: FROM,
        to: [TO],
        reply_to: email,
        ...mail,
      }),
      signal: AbortSignal.timeout(10_000),
    })
  } catch {
    console.error('Resend is unreachable')
    return json(502, { error: 'not_sent' })
  }
  if (!reply.ok) {
    // The status is enough to diagnose the problem; personal data stays out of the log.
    console.error('Resend refused the message', reply.status)
    return json(502, { error: 'not_sent' })
  }
  return json(200, { ok: true })
}

/**
 * Google returns people only to public addresses, and an application being tried on a phone has an address inside a home network.
 * So Google returns them here, and this page leads them on. It leads only to addresses signed by the project's own
 * development server; otherwise anyone could have other people's sign-ins sent to themselves. The code in the address
 * is of no use without the secret that only that server has. This is the public half of the server's RELAY_KEY.
 */
const RELAY_KEY = { kty: 'EC', crv: 'P-256', x: '3g8AdReMELjBOXVM4DB3Lve_VU68UsNlFn5mn677lHE', y: 'dsGPSTNYTLhfTDWhb27JJ7yWiEZYNI--itxqK6XcB_8' }
const HOME = /^https:\/\/(192\.168|10\.\d{1,3}|172\.(1[6-9]|2\d|3[01]))\.\d{1,3}\.\d{1,3}:\d{2,5}$/
const decode = (v) => Uint8Array.from(atob(v.replace(/-/g, '+').replace(/_/g, '/')), (c) => c.charCodeAt(0))

export async function relay(request, jwk = RELAY_KEY) {
  const { search, searchParams } = new URL(request.url)
  const headers = { 'Cache-Control': 'no-store', 'Referrer-Policy': 'no-referrer' }
  try {
    const [random, home, signature, ...rest] = (searchParams.get('state') ?? '').split('.')
    const key = await crypto.subtle.importKey('jwk', jwk, { name: 'ECDSA', namedCurve: 'P-256' }, false, ['verify'])
    const signed = new TextEncoder().encode(`${random}.${home}`)
    const origin = new TextDecoder().decode(decode(home))
    if (request.method === 'GET' && !rest.length && HOME.test(origin) && (await crypto.subtle.verify({ name: 'ECDSA', hash: 'SHA-256' }, key, decode(signature), signed))) {
      return new Response(null, { status: 302, headers: { ...headers, Location: `${origin}/api/v1/auth/google/callback${search}` } })
    }
  } catch {
    // A damaged address is the same as a foreign one.
  }
  return new Response('This sign-in did not begin in Vestigia. / Этот вход начат не в Vestigia.', { status: 400, headers: { ...headers, 'Content-Type': 'text/plain; charset=utf-8' } })
}

export default {
  fetch(request, env) {
    const { pathname } = new URL(request.url)
    if (pathname === '/api/contact') return contact(request, env)
    return pathname === '/auth/google' ? relay(request) : env.ASSETS.fetch(request)
  },
}
