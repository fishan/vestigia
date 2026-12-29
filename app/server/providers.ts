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
 * Google answers for Gmail and Workspace mailboxes. Microsoft and Facebook let people type any address, and Yahoo has given old addresses to
 * new people, so none of them is trusted. Telegram knows no address at all.
 */
export function trustedEmail(name: ProviderName, claims: Record<string, unknown>): string | null {
  const email = text(claims.email)?.toLowerCase() ?? null
  if (name !== 'google' || !email || claims.email_verified !== true) return null
  return /@(gmail|googlemail)\.com$/.test(email) || text(claims.hd) ? email : null
}

/** What is asked of each service: no more than who the person is. */
const ASK: Record<ProviderName, { scope: string; nonce: boolean; usual: Record<string, string>; /** Asks to sign in anew, where the service can do that. */ confirm: Record<string, string> }> = {
  google: { scope: 'openid email profile', nonce: true, usual: { prompt: 'select_account' }, confirm: { prompt: 'select_account' } },
  microsoft: { scope: 'openid email profile', nonce: true, usual: { prompt: 'select_account' }, confirm: { prompt: 'login' } },
  facebook: { scope: 'openid email public_profile', nonce: true, usual: {}, confirm: { auth_type: 'reauthenticate' } },
  // Its description promises to return the nonce only to scripts on a page. The proof key ties the answer to our question.
  telegram: { scope: 'openid profile', nonce: false, usual: {}, confirm: {} },
  yahoo: { scope: 'openid email profile', nonce: true, usual: {}, confirm: { prompt: 'login' } },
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
      found = settings.server ? Promise.resolve(new oidc.Configuration(settings.server, settings.clientId, settings.clientSecret)) : oidc.discovery(new URL(settings.issuer), settings.clientId, settings.clientSecret, undefined, { timeout: 10, ...(local ? { execute: [oidc.allowInsecureRequests] } : {}) })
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
        scope: ASK[name].scope,
        code_challenge: await oidc.calculatePKCECodeChallenge(verifier),
        code_challenge_method: 'S256',
        // Google cannot be asked for a new sign-in, only for a deliberate choice of account.
        ...(purpose === 'confirm' ? ASK[name].confirm : ASK[name].usual),
        state,
        ...(ASK[name].nonce ? { nonce } : {}),
      })
      return { url: url.href, state, verifier, nonce }
    },
    async finish(name, query, expected) {
      const tokens = await oidc.authorizationCodeGrant(await connect(name), new URL(callback(name, expected.relayed) + query), {
        expectedState: expected.state,
        ...(ASK[name].nonce ? { expectedNonce: expected.nonce } : {}),
        pkceCodeVerifier: expected.verifier,
        idTokenExpected: true,
      })
      const claims = tokens.claims()!
      return { subject: claims.sub, label: text(claims.email)?.toLowerCase() ?? (text(claims.preferred_username) ? `@${text(claims.preferred_username)}` : null), trustedEmail: trustedEmail(name, claims), name: text(claims.name) }
    },
  }
}
