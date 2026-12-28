import { createECDH, createPrivateKey, hkdfSync, sign } from 'node:crypto'

/**
 * Knocks on a device through the service of its browser, as RFC 8030 and RFC 8292 describe.
 * A knock is empty: the device then asks us what is new, so neither Google nor Apple learns who wrote to whom.
 */
export type Push = { key: string; knock(endpoint: string): Promise<'sent' | 'gone'> }

/** The address comes from a browser, so the server must not be talked into calling anything else. */
const SERVICES = /^(fcm\.googleapis\.com|updates\.push\.services\.mozilla\.com|([\w-]+\.)+notify\.windows\.com|([\w-]+\.)*push\.apple\.com)$/
export function isPushAddress(value: string) {
  if (!URL.canParse(value)) return false
  const u = new URL(value)
  return u.protocol === 'https:' && !u.port && !u.username && !u.password && SERVICES.test(u.hostname)
}

const b64 = (v: Buffer | string) => Buffer.from(v).toString('base64url')

export function createPush(secret: string, request: typeof fetch = fetch): Push {
  // The key follows from the secret of the server, so there is one thing less to keep and to lose.
  const pair = createECDH('prime256v1')
  const d = Buffer.from(hkdfSync('sha256', secret, '', 'web-push', 32))
  pair.setPrivateKey(d)
  const open = pair.getPublicKey()
  const key = createPrivateKey({ format: 'jwk', key: { kty: 'EC', crv: 'P-256', d: b64(d), x: b64(open.subarray(1, 33)), y: b64(open.subarray(33)) } })
  return {
    key: b64(open),
    async knock(endpoint) {
      if (!isPushAddress(endpoint)) return 'gone'
      const claims = { aud: new URL(endpoint).origin, exp: Math.floor(Date.now() / 1000) + 12 * 3600, sub: 'https://vestigia.men' }
      const signed = `${b64(JSON.stringify({ typ: 'JWT', alg: 'ES256' }))}.${b64(JSON.stringify(claims))}`
      const token = `${signed}.${b64(sign('sha256', Buffer.from(signed), { key, dsaEncoding: 'ieee-p1363' }))}`
      const reply = await request(endpoint, {
        method: 'POST',
        redirect: 'error',
        signal: AbortSignal.timeout(10_000),
        headers: { Authorization: `vapid t=${token}, k=${b64(open)}`, TTL: String(3 * 24 * 3600), Urgency: 'normal', 'Content-Length': '0' },
      })
      await reply.body?.cancel()
      if (reply.status === 404 || reply.status === 410) return 'gone'
      if (!reply.ok) throw new Error(`${new URL(endpoint).hostname} answered ${reply.status}`)
      return 'sent'
    },
  }
}
