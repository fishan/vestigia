import { MongoClient, type ClientSession, type Collection } from 'mongodb'
import type { Config, ProviderName } from './config.ts'

export const LANGUAGES = ['en', 'ru'] as const
export type Language = (typeof LANGUAGES)[number]
export const CATEGORIES = ['important', 'technical', 'policy', 'finance', 'archive', 'features'] as const

export type User = {
  _id: string
  email: string | null
  name: string | null
  display_name: string
  language: Language
  role: 'participant' | 'moderator' | 'admin'
  identity_status: 'unverified' | 'verified'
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
export type Identity = { _id: string; provider: ProviderName; subject: string; user_id: string; label: string | null; created_at: Date }
export type Memory = {
  _id: string
  owner_id: string
  /** Made on the device; one recording is one memory, however many times it is sent. */
  client_id: string
  status: 'draft' | 'saved' | 'deleted'
  title: string
  description: string
  language: Language
  access: { level: 'private' }
  wrapped_key: string
  version: number
  recorded_at: Date
  created_at: Date
  updated_at: Date
  deleted_at: Date | null
}
export type MediaFile = {
  _id: string
  memory_id: string
  owner_id: string
  role: 'original'
  part: number
  kind: 'audio' | 'video'
  mime: string
  size: number
  duration_ms: number | null
  /** Of the file before encryption. */
  sha256: string
  derived_from: string | null
  copies: { provider: string; path: string; checked_at: Date; ok: boolean }[]
  storage_version: number
  created_at: Date
}
export type Upload = {
  _id: string
  memory_id: string
  owner_id: string
  kind: 'audio' | 'video'
  mime: string
  parts: { n: number; size: number; sha256: string }[]
  /** Set while the parts are being put together. */
  closing_at: Date | null
  created_at: Date
  updated_at: Date
}
/** A paper card with a number: a way in for people without email. */
export type Card = { _id: string; user_id: string; token_hash: string; number_hash: string; last_hash: string; saved_at: Date | null; lost_at: Date | null; created_at: Date }
/** Half of a proof that two ways to sign in belong to one person. The other half must come from the same browser. */
export type PendingJoin = {
  _id: string
  /** Proven with a code; waits for a sign-in with a provider. */
  email: string | null
  /** Proven with a provider; waits for a code. */
  account: { provider: ProviderName; subject: string; label: string | null } | null
  expires_at: Date
}
export type ProviderRequest = {
  _id: string
  provider: ProviderName
  purpose: 'sign_in' | 'link' | 'confirm'
  user_id: string | null
  verifier: string
  nonce: string
  language: Language
  expires_at: Date
}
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
  identities: Collection<Identity>
  providerRequests: Collection<ProviderRequest>
  joins: Collection<PendingJoin>
  cards: Collection<Card>
  memories: Collection<Memory>
  media: Collection<MediaFile>
  uploads: Collection<Upload>
  /** Files whose keys are destroyed and which still have to be removed. */
  erasures: Collection<{ _id: string }>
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
    identities: base.collection('identities'),
    providerRequests: base.collection('provider_requests'),
    joins: base.collection('pending_joins'),
    cards: base.collection('cards'),
    memories: base.collection('memories'),
    media: base.collection('media_files'),
    uploads: base.collection('uploads'),
    erasures: base.collection('erasures'),
    events: base.collection('events'),
    chains: base.collection('chains'),
    limits: base.collection('limits'),
    transaction: (work) => client.withSession((s) => s.withTransaction(() => work(s))),
    close: () => client.close(),
  }
  await Promise.all([
    // Several people may have no email at all.
    db.users.createIndex({ email: 1 }, { unique: true, partialFilterExpression: { email: { $type: 'string' } } }),
    db.identities.createIndex({ provider: 1, subject: 1 }, { unique: true }),
    db.identities.createIndex({ user_id: 1, provider: 1 }, { unique: true }),
    db.identities.createIndex({ label: 1 }),
    db.memories.createIndex({ owner_id: 1, client_id: 1 }, { unique: true }),
    db.memories.createIndex({ owner_id: 1, status: 1, _id: -1 }),
    db.memories.createIndex({ status: 1, deleted_at: 1 }),
    db.media.createIndex({ memory_id: 1 }),
    db.uploads.createIndex({ memory_id: 1 }, { unique: true }),
    db.uploads.createIndex({ updated_at: 1 }),
    db.cards.createIndex({ user_id: 1 }, { unique: true }),
    db.cards.createIndex({ number_hash: 1 }, { unique: true }),
    db.cards.createIndex({ token_hash: 1 }, { unique: true }),
    db.joins.createIndex({ expires_at: 1 }, { expireAfterSeconds: 0 }),
    db.providerRequests.createIndex({ expires_at: 1 }, { expireAfterSeconds: 0 }),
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
