import { sign } from 'node:crypto'
import * as oidc from 'openid-client'
import type { Config, ProviderName } from './config.ts'

export type Account = {
  subject: string
  /** The address in that account, in lowercase. The owner recognises the account by it. */
  label: string | null
  /** Set only if the provider itself vouches that this mailbox belongs to the person. */
  trustedEmail: string | null
  name: string | null
}
export type Providers = {
  names: ProviderName[]
  /** `home` is the address in a home network to return to through our website. */
  start(name: ProviderName, purpose: 'sign_in' | 'link' | 'confirm', home?: string): Promise<{ url: string; state: string; verifier: string; nonce: string }>
  finish(name: ProviderName, query: string, expected: { state: string; verifier: string; nonce: string; relayed: boolean }): Promise<Account>
}

const text = (v: unknown) => (typeof v === 'string' && v.trim() ? v.trim() : null)

/**
 * An address may join a person to an existing account, so it must be beyond doubt.
 * Google answers for Gmail and Workspace mailboxes. Microsoft lets people type any address, so it is never trusted.
 */
export function trustedEmail(name: ProviderName, claims: Record<string, unknown>): string | null {
  const email = text(claims.email)?.toLowerCase() ?? null
  if (name !== 'google' || !email || claims.email_verified !== true) return null
  return /@(gmail|googlemail)\.com$/.test(email) || text(claims.hd) ? email : null
}

export function createProviders(config: Config): Providers {
  const ready = new Map<ProviderName, Promise<oidc.Configuration>>()
  const callback = (name: ProviderName, relayed: boolean) => (relayed ? config.relay!.url : `${config.origin}/api/v1/auth/${name}/callback`)
  /** The signature proves to our website that the return address is ours. */
  function signedState(home: string) {
    const value = `${oidc.randomState()}.${Buffer.from(home).toString('base64url')}`
    return `${value}.${sign('sha256', Buffer.from(value), { key: config.relay!.key, dsaEncoding: 'ieee-p1363' }).toString('base64url')}`
  }

  function connect(name: ProviderName) {
    const settings = config.providers[name]
    if (!settings) throw new Error(`${name} is not configured`)
    let found = ready.get(name)
    if (!found) {
      const local = !config.production && settings.issuer.startsWith('http://127.0.0.1')
      found = oidc.discovery(new URL(settings.issuer), settings.clientId, settings.clientSecret, undefined, { timeout: 10, ...(local ? { execute: [oidc.allowInsecureRequests] } : {}) })
      ready.set(name, found)
      found.catch(() => ready.delete(name))
    }
    return found
  }

  return {
    names: Object.keys(config.providers) as ProviderName[],
    async start(name, purpose, home) {
      const [state, verifier, nonce] = [home ? signedState(home) : oidc.randomState(), oidc.randomPKCECodeVerifier(), oidc.randomNonce()]
      const url = oidc.buildAuthorizationUrl(await connect(name), {
        redirect_uri: callback(name, Boolean(home)),
        scope: 'openid email profile',
        code_challenge: await oidc.calculatePKCECodeChallenge(verifier),
        code_challenge_method: 'S256',
        // Google cannot be asked for a new sign-in, only for a deliberate choice of account.
        prompt: purpose === 'confirm' && name === 'microsoft' ? 'login' : 'select_account',
        state,
        nonce,
      })
      return { url: url.href, state, verifier, nonce }
    },
    async finish(name, query, expected) {
      const tokens = await oidc.authorizationCodeGrant(await connect(name), new URL(callback(name, expected.relayed) + query), {
        expectedState: expected.state,
        expectedNonce: expected.nonce,
        pkceCodeVerifier: expected.verifier,
        idTokenExpected: true,
      })
      const claims = tokens.claims()!
      return { subject: claims.sub, label: text(claims.email)?.toLowerCase() ?? null, trustedEmail: trustedEmail(name, claims), name: text(claims.name) }
    },
  }
}
