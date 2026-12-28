import { MongoClient, type ClientSession, type Collection } from 'mongodb'
import type { Config } from './config.ts'

export const LANGUAGES = ['en', 'ru'] as const
export type Language = (typeof LANGUAGES)[number]
export const CATEGORIES = ['important', 'technical', 'policy', 'finance', 'archive', 'features'] as const

export type User = {
  _id: string
  email: string
  name: string | null
  display_name: string
  language: Language
  role: 'participant' | 'moderator' | 'admin'
  identity_status: 'email' | 'verified'
  death_status: 'ALIVE' | 'DEATH_REPORTED' | 'DEATH_VERIFIED'
  archive_preferences: { default_access: 'private'; external_ai: boolean }
  governance_preferences: {
    mode: 'observer' | 'participant' | 'active'
    categories: (typeof CATEGORIES)[number][]
    email: 'off' | 'important' | 'weekly'
  }
  quota_bytes: number
  used_bytes: number
  version: number
  created_at: Date
}
export type Session = {
  _id: string
  token_hash: string
  user_id: string
  device: string
  confirmed_at: Date
  created_at: Date
  expires_at: Date
}
export type SignInCode = { _id: string; email: string; code_hash: string; attempts: number; expires_at: Date }
export type Event = {
  _id: string
  chain: string
  seq: number
  type: string
  actor: { kind: 'user' | 'system' | 'admin' | 'agent'; id: string | null }
  subject: { kind: string; id: string }
  data: Record<string, unknown>
  at: Date
  prev_hash: string
  hash: string
}
export type Chain = { _id: string; seq: number; hash: string }
export type Limit = { _id: string; count: number; expires_at: Date }

export type Db = {
  users: Collection<User>
  sessions: Collection<Session>
  codes: Collection<SignInCode>
  events: Collection<Event>
  chains: Collection<Chain>
  limits: Collection<Limit>
  transaction<T>(work: (tx: ClientSession) => Promise<T>): Promise<T>
  close(): Promise<void>
}

export async function openDb(config: Pick<Config, 'mongoUrl' | 'mongoDb'>): Promise<Db> {
  const client = await new MongoClient(config.mongoUrl, { serverSelectionTimeoutMS: 10_000 }).connect()
  const base = client.db(config.mongoDb)
  const db: Db = {
    users: base.collection('users'),
    sessions: base.collection('sessions'),
    codes: base.collection('sign_in_codes'),
    events: base.collection('events'),
    chains: base.collection('chains'),
    limits: base.collection('limits'),
    transaction: (work) => client.withSession((s) => s.withTransaction(() => work(s))),
    close: () => client.close(),
  }
  await Promise.all([
    db.users.createIndex({ email: 1 }, { unique: true }),
    db.sessions.createIndex({ token_hash: 1 }, { unique: true }),
    db.sessions.createIndex({ user_id: 1 }),
    db.sessions.createIndex({ expires_at: 1 }, { expireAfterSeconds: 0 }),
    db.codes.createIndex({ email: 1 }, { unique: true }),
    db.codes.createIndex({ expires_at: 1 }, { expireAfterSeconds: 0 }),
    db.events.createIndex({ chain: 1, seq: 1 }, { unique: true }),
    db.limits.createIndex({ expires_at: 1 }, { expireAfterSeconds: 0 }),
  ])
  return db
}
