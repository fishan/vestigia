// Serves the static site and one endpoint: the contact form, delivered through Resend.
// Secret: RESEND_API_KEY (Cloudflare dashboard). The key is never stored in the repository.
const TO = 'vestigia.men@gmail.com'
const FROM = 'Vestigia <site@vestigia.men>'
const MAX_BYTES = 32_000

const json = (status, body) =>
  Response.json(body, { status, headers: { 'Cache-Control': 'no-store', 'X-Content-Type-Options': 'nosniff' } })

const line = (value, max) => String(value ?? '').replace(/[\r\n\t]+/g, ' ').trim().slice(0, max)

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
  if (!/^[^\s@<>,;]+@[^\s@<>,;]+\.[^\s@<>,;]+$/.test(email) || message.length < 5 || message.length > 5000) {
    return json(422, { error: 'invalid_fields' })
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
        subject: `Vestigia: message from ${name || email}`,
        text: `Name: ${name || '-'}\nEmail: ${email}\nSite language: ${language || '-'}\n\n${message}`,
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

export default {
  fetch(request, env) {
    return new URL(request.url).pathname === '/api/contact' ? contact(request, env) : env.ASSETS.fetch(request)
  },
}
