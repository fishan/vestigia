import { createHash, createPrivateKey, type KeyObject } from 'node:crypto'
import { existsSync } from 'node:fs'
import { createRequire } from 'node:module'
import { join } from 'node:path'
import type { ServerMetadata } from 'openid-client'
import { z } from 'zod'
import { hasEars } from './ai/ears.ts'

const schema = z.object({
  NODE_ENV: z.enum(['development', 'production', 'test']).default('development'),
  PORT: z.coerce.number().default(3000),
  // Behind a tunnel or a proxy on the same computer: 127.0.0.1, so that nobody can go around it.
  HOST: z.string().optional(),
  // `invited`: a new person needs an invitation from someone who is already here.
  REGISTRATION: z.enum(['open', 'invited']).default('open'),
  // `on` lets people record video. It is ready but waits until the community decides what to do with it. Video recorded before stays available.
  VIDEO: z.enum(['on', 'off']).default('off'),
  // How much one person may send in a day: more than anybody can tell, so that a program cannot fill the disk. The rest waits on the device.
  DAY_UPLOAD_MB: z.coerce.number().positive().default(600),
  QUOTA_GB: z.coerce.number().positive().default(1),
  // New recordings are not accepted when less than this is left on the disk: a full disk would stop the database.
  MIN_FREE_GB: z.coerce.number().min(0).default(1),
  MONGO_URL: z.string().default('mongodb://127.0.0.1:27018/?replicaSet=vestigia'),
  MONGO_DB: z.string().default('vestigia'),
  APP_ORIGIN: z.url().default('http://localhost:5173'),
  // For trying the application on a phone in the same network; see scripts/dev.ts.
  PHONE_ORIGIN: z.url().optional(),
  // Lets Google return a phone in the home network through our website; see `relay` in site/worker.js.
  RELAY_KEY: z.base64().optional(),
  RELAY_URL: z.url().default('https://vestigia.men/auth/google'),
  // Protects sign-in codes and network addresses stored in the database.
  APP_SECRET: z.string().min(32).optional(),
  // Opens the keys of all memories: 32 random bytes in base64. If it is lost, every recording is lost.
  MASTER_KEY: z.base64().refine((v) => Buffer.from(v, 'base64').length === 32, 'must be 32 bytes in base64').optional(),
  FILES_DIR: z.string().default(join(import.meta.dirname, '../.data/files')),
  // The second copy in another place, for example a bucket of Cloudflare R2: its address together with the bucket, and a key limited to it.
  // Only server/copier.ts gets the key. The server itself knows no more than that a copy exists (SECOND_COPY=on).
  COPY_URL: z.url().optional(),
  COPY_KEY_ID: z.string().optional(),
  COPY_SECRET: z.string().optional(),
  SECOND_COPY: z.enum(['on', 'off']).default('off'),
  // Ready pages. The live application has its own, so that work on the code does not show there by accident.
  WEB_DIR: z.string().default(join(import.meta.dirname, '../web/dist')),
  // The assistant. TEXT_MODEL_URL is for a stronger server of ours; without it a model works on this computer. TEXT_MODEL is its name there.
  AI_DIR: z.string().default(join(import.meta.dirname, '../.data/ai')),
  AI_THREADS: z.coerce.number().int().min(1).default(2),
  // Lets Gemma itself listen to languages that the speech model does not know. For a fast server: on an ordinary computer it is slower than speech.
  GEMMA_LISTENS: z.enum(['on', 'off']).default('off'),
  FFMPEG: z.string().optional(),
  TEXT_MODEL_URL: z.url().optional(),
  TEXT_MODEL: z.string().default('default'),
  RESEND_API_KEY: z.string().optional(),
  MAIL_FROM: z.string().default('Vestigia <signin@vestigia.men>'),
  GOOGLE_CLIENT_ID: z.string().optional(),
  GOOGLE_CLIENT_SECRET: z.string().optional(),
  MICROSOFT_CLIENT_ID: z.string().optional(),
  MICROSOFT_CLIENT_SECRET: z.string().optional(),
  FACEBOOK_CLIENT_ID: z.string().optional(),
  FACEBOOK_CLIENT_SECRET: z.string().optional(),
  TELEGRAM_CLIENT_ID: z.string().optional(),
  TELEGRAM_CLIENT_SECRET: z.string().optional(),
  YAHOO_CLIENT_ID: z.string().optional(),
  YAHOO_CLIENT_SECRET: z.string().optional(),
  // How many proxies in front of the server may be trusted to report the visitor's address.
  TRUST_PROXY: z.coerce.number().int().min(0).default(0),
})

export const PROVIDERS = ['google', 'microsoft', 'facebook', 'telegram', 'yahoo'] as const
export type ProviderName = (typeof PROVIDERS)[number]
/** `server` is for a service that does not publish everything needed to talk with it. */
export type ProviderSettings = { issuer: string; clientId: string; clientSecret: string; server?: ServerMetadata }

const UPPER = { google: 'GOOGLE', microsoft: 'MICROSOFT', facebook: 'FACEBOOK', telegram: 'TELEGRAM', yahoo: 'YAHOO' } as const
const ISSUERS: Record<ProviderName, string> = {
  google: 'https://accounts.google.com',
  // Personal accounts (Outlook, Hotmail, Live), not company ones.
  microsoft: 'https://login.microsoftonline.com/9188040d-6c67-4c5b-b112-36a304b66dad/v2.0',
  facebook: 'https://www.facebook.com',
  telegram: 'https://oauth.telegram.org',
  yahoo: 'https://api.login.yahoo.com',
}
/** Facebook does not say where a code is exchanged: developers.facebook.com/docs/facebook-login/guides/advanced/oidc-token */
const SERVERS: Partial<Record<ProviderName, ServerMetadata>> = {
  facebook: {
    issuer: ISSUERS.facebook, authorization_endpoint: 'https://www.facebook.com/dialog/oauth', token_endpoint: 'https://graph.facebook.com/oauth/access_token',
    jwks_uri: 'https://www.facebook.com/.well-known/oauth/openid/jwks/', id_token_signing_alg_values_supported: ['RS256'],
  },
}

/** The part of Gemma that hears; it works together with the text model. */
export const GEMMA_EARS = 'gemma-4-e4b-ears.gguf'
export type AiConfig = { folder: string; threads: number; ffmpeg: string | null; gemmaListens: boolean; textUrl: string | null; textModel: string }

export type Config = {
  ai: AiConfig
  /** Whether people are offered the assistant. */
  assistant: boolean
  providers: Partial<Record<ProviderName, ProviderSettings>>
  production: boolean
  port: number
  host: string | undefined
  registration: 'open' | 'invited'
  video: boolean
  quotaBytes: number
  dayBytes: number
  minFreeBytes: number
  mongoUrl: string
  mongoDb: string
  origin: string
  phoneOrigin: string | null
  relay: { key: KeyObject; url: string } | null
  secret: string
  masterKey: Buffer
  filesDir: string
  secondCopy: boolean
  cloud: { url: string; keyId: string; secret: string } | null
  webDir: string
  resendKey: string | undefined
  mailFrom: string
  trustProxy: number
}

export function readConfig(env: Record<string, string | undefined>): Config {
  // An empty line in .env means "not set".
  const e = schema.parse(Object.fromEntries(Object.entries(env).filter(([, v]) => v !== '')))
  const providers: Config['providers'] = {}
  for (const name of PROVIDERS) {
    const [clientId, clientSecret, server] = [e[`${UPPER[name]}_CLIENT_ID`], e[`${UPPER[name]}_CLIENT_SECRET`], SERVERS[name]]
    if (clientId && clientSecret) providers[name] = { issuer: ISSUERS[name], clientId, clientSecret, ...(server ? { server } : {}) }
  }
  const production = e.NODE_ENV === 'production'
  if (production) {
    if (!e.APP_SECRET) throw new Error('APP_SECRET is required in production')
    if (!e.MASTER_KEY) throw new Error('MASTER_KEY is required in production')
    if (!e.RESEND_API_KEY) throw new Error('RESEND_API_KEY is required in production')
    if (e.PHONE_ORIGIN || e.RELAY_KEY) throw new Error('PHONE_ORIGIN and RELAY_KEY are only for development')
    if (!e.APP_ORIGIN.startsWith('https://')) throw new Error('APP_ORIGIN must use https in production')
  }
  const ai: AiConfig = {
    folder: e.AI_DIR, threads: e.AI_THREADS, textUrl: e.TEXT_MODEL_URL?.replace(/\/$/, '') ?? null, textModel: e.TEXT_MODEL,
    gemmaListens: e.GEMMA_LISTENS === 'on' && Boolean(e.TEXT_MODEL_URL || existsSync(join(e.AI_DIR, GEMMA_EARS))),
    ffmpeg: e.FFMPEG ?? (createRequire(import.meta.url)('ffmpeg-static') as string | null),
  }
  return {
    ai,
    assistant: hasEars(ai),
    providers,
    production,
    port: e.PORT,
    host: e.HOST,
    registration: e.REGISTRATION,
    video: e.VIDEO === 'on',
    dayBytes: Math.round(e.DAY_UPLOAD_MB * 1024 ** 2),
    quotaBytes: Math.round(e.QUOTA_GB * 1024 ** 3),
    minFreeBytes: Math.round(e.MIN_FREE_GB * 1024 ** 3),
    mongoUrl: e.MONGO_URL,
    mongoDb: e.MONGO_DB,
    origin: new URL(e.APP_ORIGIN).origin,
    phoneOrigin: e.PHONE_ORIGIN ? new URL(e.PHONE_ORIGIN).origin : null,
    relay: e.RELAY_KEY ? { key: createPrivateKey({ key: Buffer.from(e.RELAY_KEY, 'base64'), format: 'der', type: 'pkcs8' }), url: e.RELAY_URL } : null,
    secret: e.APP_SECRET ?? 'development-only-secret-do-not-use',
    masterKey: e.MASTER_KEY ? Buffer.from(e.MASTER_KEY, 'base64') : createHash('sha256').update('development-only').digest(),
    filesDir: e.FILES_DIR,
    secondCopy: e.SECOND_COPY === 'on',
    cloud: e.COPY_URL && e.COPY_KEY_ID && e.COPY_SECRET ? { url: e.COPY_URL, keyId: e.COPY_KEY_ID, secret: e.COPY_SECRET } : null,
    webDir: e.WEB_DIR,
    resendKey: e.RESEND_API_KEY,
    mailFrom: e.MAIL_FROM,
    trustProxy: e.TRUST_PROXY,
  }
}
