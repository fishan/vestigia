import { z } from 'zod'

const schema = z.object({
  NODE_ENV: z.enum(['development', 'production', 'test']).default('development'),
  PORT: z.coerce.number().default(3000),
  MONGO_URL: z.string().default('mongodb://127.0.0.1:27018/?replicaSet=vestigia'),
  MONGO_DB: z.string().default('vestigia'),
  APP_ORIGIN: z.url().default('http://localhost:5173'),
  // Protects sign-in codes and network addresses stored in the database.
  APP_SECRET: z.string().min(32).optional(),
  RESEND_API_KEY: z.string().optional(),
  MAIL_FROM: z.string().default('Vestigia <signin@vestigia.men>'),
  // How many proxies in front of the server may be trusted to report the visitor's address.
  TRUST_PROXY: z.coerce.number().int().min(0).default(0),
})

export type Config = {
  production: boolean
  port: number
  mongoUrl: string
  mongoDb: string
  origin: string
  secret: string
  resendKey: string | undefined
  mailFrom: string
  trustProxy: number
}

export function readConfig(env: Record<string, string | undefined>): Config {
  const e = schema.parse(env)
  const production = e.NODE_ENV === 'production'
  if (production) {
    if (!e.APP_SECRET) throw new Error('APP_SECRET is required in production')
    if (!e.RESEND_API_KEY) throw new Error('RESEND_API_KEY is required in production')
    if (!e.APP_ORIGIN.startsWith('https://')) throw new Error('APP_ORIGIN must use https in production')
  }
  return {
    production,
    port: e.PORT,
    mongoUrl: e.MONGO_URL,
    mongoDb: e.MONGO_DB,
    origin: new URL(e.APP_ORIGIN).origin,
    secret: e.APP_SECRET ?? 'development-only-secret-do-not-use',
    resendKey: e.RESEND_API_KEY,
    mailFrom: e.MAIL_FROM,
    trustProxy: e.TRUST_PROXY,
  }
}
