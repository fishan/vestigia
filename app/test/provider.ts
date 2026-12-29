// A small stand-in for Google, Microsoft, and the others that speaks the same protocol (OpenID Connect).
import { createHash, generateKeyPairSync, randomUUID, sign } from 'node:crypto'
import { createServer } from 'node:http'
import type { AddressInfo } from 'node:net'

const { privateKey, publicKey } = generateKeyPairSync('rsa', { modulusLength: 2048 })
const part = (v: unknown) => Buffer.from(JSON.stringify(v)).toString('base64url')

export type Person = { sub: string; [claim: string]: unknown }

export async function startProvider() {
  const grants = new Map<string, { claims: Record<string, unknown>; challenge: string }>()
  let works = true
  const server = createServer(async (req, res) => {
    const base = `http://127.0.0.1:${(server.address() as AddressInfo).port}/${req.url!.split('/')[1]}`
    const send = (status: number, body: object) => res.writeHead(status, { 'Content-Type': 'application/json' }).end(JSON.stringify(body))
    if (!works) return send(503, {})
    if (req.url!.endsWith('/.well-known/openid-configuration')) {
      return send(200, {
        issuer: base, authorization_endpoint: `${base}/authorize`, token_endpoint: `${base}/token`, jwks_uri: `${base}/jwks`,
        response_types_supported: ['code'], subject_types_supported: ['public'], id_token_signing_alg_values_supported: ['RS256'], code_challenge_methods_supported: ['S256'],
      })
    }
    if (req.url!.endsWith('/jwks')) return send(200, { keys: [{ ...publicKey.export({ format: 'jwk' }), kid: 'test', alg: 'RS256', use: 'sig' }] })
    let text = ''
    for await (const piece of req) text += piece
    const form = new URLSearchParams(text)
    const grant = grants.get(form.get('code') ?? '')
    grants.delete(form.get('code') ?? '')
    const proof = createHash('sha256').update(form.get('code_verifier') ?? '').digest('base64url')
    if (!grant || proof !== grant.challenge || form.get('client_secret') !== 'secret') return send(400, { error: 'invalid_grant' })
    const now = Math.floor(Date.now() / 1000)
    const token = `${part({ alg: 'RS256', kid: 'test' })}.${part({ iss: base, aud: 'client', iat: now, exp: now + 300, ...grant.claims })}`
    send(200, { access_token: randomUUID(), token_type: 'Bearer', expires_in: 300, id_token: `${token}.${sign('sha256', Buffer.from(token), privateKey).toString('base64url')}` })
  })
  await new Promise<void>((r) => server.listen(0, '127.0.0.1', r))
  return {
    url: `http://127.0.0.1:${(server.address() as AddressInfo).port}`,
    setWorks: (v: boolean) => { works = v },
    /** The person agrees on the provider's page; returns what the browser brings back. */
    agree(url: string, person: Person) {
      const q = new URL(url).searchParams
      const code = randomUUID()
      grants.set(code, { challenge: q.get('code_challenge')!, claims: { ...(q.get('nonce') ? { nonce: q.get('nonce') } : {}), ...person } })
      return `?${new URLSearchParams({ code, state: q.get('state')! })}`
    },
    stop: () => new Promise((r) => { server.close(r); server.closeAllConnections() }),
  }
}
