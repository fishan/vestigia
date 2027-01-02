import { MongoClient, type ClientSession, type Collection } from 'mongodb'
import type { Speech } from './ai/speech.ts'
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
  /** The language the person tells their stories in; absent if it is the language of the pages. */
  speech_language?: Speech
  role: 'participant' | 'moderator' | 'admin'
  /** Closed-beta tester: sees the footer feedback bar, improvement proposals, and developer notices in the app. */
  tester?: boolean
  identity_status: 'unverified' | 'verified'
  /** Which terms the person accepted by joining, and when; absent for those who came before there were any. */
  terms?: { version: string; at: Date }
  death_status: 'ALIVE' | 'DEATH_REPORTED' | 'DEATH_VERIFIED'
  archive_preferences: { default_access: 'private'; external_ai: boolean; assistant?: 'ask' | 'always' | 'never' }
  governance_preferences: {
    mode: 'observer' | 'participant' | 'active'
    categories: (typeof CATEGORIES)[number][]
    email: 'off' | 'important' | 'weekly'
  }
  quota_bytes: number
  used_bytes: number
  /** Set by the operator with a reason: new stories are accepted, but not turned into text. */
  listening_paused?: boolean
  /** Set by the operator with a reason: the person can still come in, take their archive away, and leave. */
  blocked_at?: Date | null
  version: number
  created_at: Date
}
export type Session = {
  _id: string
  token_hash: string
  user_id: string
  device: string
  confirmed_at: Date
  /** The last request to the operator panel from this device; see panel.ts. */
  panel_at?: Date
  created_at: Date
  expires_at: Date
}
/** `browser` is the hash of a secret that only the browser which asked for the code holds. */
export type SignInCode = { _id: string; email: string; browser: string; code_hash: string; attempts: number; expires_at: Date }
export type Identity = { _id: string; provider: ProviderName; subject: string; user_id: string; label: string | null; created_at: Date }
/** One photograph attached to a story, encrypted with the story's own key. Never shared with science/AI corpora. */
export type MemoryPhoto = {
  id: string
  path: string
  mime: 'image/jpeg' | 'image/png' | 'image/webp'
  size: number
  sha256: string
  meta_sealed: string
  created_at: Date
  copies?: Record<string, { checked_at: Date; ok: boolean }>
}
export type Memory = {
  _id: string
  owner_id: string
  /** Made on the device; one recording is one memory, however many times it is sent. */
  client_id: string
  status: 'draft' | 'saved' | 'deleted'
  title: string
  description: string
  /** When it happened, in the words of the author, encrypted with the key of the memory. */
  when_sealed?: string | null
  /** Other people who spoke in this recording (family gathering, guests), encrypted with the key of the memory. */
  participants_sealed?: string | null
  /** Words by which the author finds the story, for the author alone; encrypted with the key of the memory. See themes.ts. */
  themes_sealed?: string | null
  /** Up to 5 photographs attached to this story (e.g. family house, old portrait). */
  photos?: MemoryPhoto[]
  /** The language of the story, not of the pages. */
  language: Speech
  /** Closed unless the owner has opened it to someone. `heard_at` is when that person first listened. */
  access: { level: 'private'; people?: { id: string; at: Date; heard_at: Date | null; sign?: Sign | null }[] }
  /** The family conversation in which this story is a reply; see circles.ts. */
  circle?: string
  /** Other stories of the same author that the author has linked with this one. It is written in both; see branches.ts. */
  linked?: string[]
  wrapped_key: string
  version: number
  recorded_at: Date
  created_at: Date
  updated_at: Date
  deleted_at: Date | null
}
export type MediaFile = {
  _id: string
  /** Made on the device, so that a repeated request does not add the same recording twice. */
  client_id?: string
  /** The question that this recording answers, from the assistant or from someone close, encrypted with the key of the recording. */
  question_sealed?: string | null
  /** Which question of someone close it answers. */
  ask?: string
  /** If the question was asked with the voice: which one, and who asked it. */
  question_voice?: { ask: string; from: string } | undefined
  /** The stories it is in, and its place in each of them. None of them owns it; see recordings.ts. */
  stories: { id: string; part: number }[]
  wrapped_key: string
  /** Recordings made before 2027 lie in the folder of a story. */
  folder?: string
  owner_id: string
  role: 'original'
  kind: 'audio' | 'video'
  mime: string
  size: number
  duration_ms: number | null
  /** Of the file before encryption. */
  sha256: string
  derived_from: string | null
  copies: { provider: string; path: string; checked_at: Date; ok: boolean }[]
  /** A copy that plays everywhere and can be moved to any moment at once; see server/listening.ts. */
  listening?: { version: number; mime: string; size: number; duration_ms: number; /** Long pauses, which a listener may skip. */ pauses: [from_ms: number, to_ms: number][] }
  listening_tries?: number
  /** One technical word about the last failure. */
  listening_error?: string
  storage_version: number
  created_at: Date
}
/** What was heard. `sealed` holds Segment[], encrypted with the key of the recording. */
export type Segment = { start_ms: number; end_ms: number; text: string }
export type Transcript = {
  _id: string
  owner_id: string
  media_id: string
  kind: 'machine' | 'corrected'
  language: Speech
  engine: { name: string; version: string } | null
  sealed: string
  version: number
  created_at: Date
}
export type Fact = {
  id: string
  kind: 'person' | 'place' | 'date'
  value: string
  /** For a person: who they are to the storyteller. */
  note: string
  source: 'author' | 'ai'
  confirmed_by_author: boolean
  quote: { media_id: string; start_ms: number; end_ms: number } | null
}
/** What the assistant understood and asked. `sealed` holds Thoughts from assistant.ts. */
export type Insight = { _id: string; owner_id: string; sealed: string; engine: { name: string; version: string } | null; confirmed_at: Date | null; updated_at: Date }
export type Consent = {
  _id: string
  user_id: string
  memory_id: string
  /** The last two let the story itself be used by others, and nothing else depends on them. */
  purpose: 'ai_transcription' | 'ai_structuring' | 'science' | 'ai_training'
  granted: boolean
  text_version: string
  created_at: Date
}
export type Job = {
  _id: string
  memory_id: string
  owner_id: string
  /** `wake` belongs to no story: someone has come to talk, so the models get ready. Its `media_id` is the language. */
  kind: 'follow' | 'listen' | 'read' | 'think' | 'note' | 'ask' | 'dictate' | 'wake' | 'topic'
  media_id: string | null
  /** Someone is waiting for it in front of the screen. */
  urgent?: boolean
  /** This person has sent very much today, so others go first; see fair.ts. */
  later?: boolean
  /** The operator has paused this person's transcription. */
  held?: boolean
  ticket: string
  attempts: number
  /** One technical word about the last failure, never the text of it. */
  error?: string
  run_at: Date
  locked_until: Date | null
}
export type Upload = {
  _id: string
  client_id: string
  question_id: string | null
  memory_id: string
  owner_id: string
  kind: 'audio' | 'video'
  mime: string
  parts: { n: number; size: number; sha256: string }[]
  /** For the beginning of a conversation: the question it began with and its subject, encrypted. */
  talk?: string
  /** Set while the parts are being put together. */
  closing_at: Date | null
  created_at: Date
  updated_at: Date
}
/** What has been heard of a recording that is still going on. It is replaced by the transcript when the recording ends. */
export type Hearing = { _id: string; memory_id: string; owner_id: string; parts: number; engine: string; sealed: string; updated_at: Date }
/** A paper card with a number: a way in for people without email. */
export type Card = {
  _id: string
  user_id: string
  token_hash: string
  number_hash: string
  last_hash: string
  saved_at: Date | null
  lost_at: Date | null
  created_at: Date
  /** Asked for after the card itself; it is not written on the card. */
  secret_hash?: string | null
  /** A reminder the person wrote for themselves, sealed with its own key. */
  hint?: { wrapped_key: string; sealed: string } | null
  /** Somebody with the card has forgotten the secret name and waits for a week. */
  asked_at?: Date | null
}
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
  /** Asked for at the home address, which Google does not know; see `atHome` in routes.ts. */
  at_home?: boolean
  /** The hash of the invitation the person came with. */
  invite?: string | null
  /** The provider returns the person through our website. */
  relayed?: boolean
  expires_at: Date
}
/** Private encrypted note one person keeps about another in a bond (never shown to the other person). */
export type BondNote = { wrapped_key: string; sealed: string }
/** Two people who know each other. The id is made of both, so there is one bond at most. */
export type Bond = { _id: string; users: string[]; created_at: Date; notes?: Record<string, BondNote> }
/** The id is the hash of the secret in the link. */
export type Invite = {
  _id: string
  /** Nobody: the invitation of the very first person, printed by scripts/live.ts. */
  from: string | null
  /** Who has made an account with it. From then on it is of no use to anyone else. */
  for?: string | null
  expires_at: Date
}
/** An invitation from the project itself. It outlives the invitation, so that the operator sees what became of it, but not who came. */
export type Issued = { _id: string; hash: string; note: string; by: string; at: Date; expires_at: Date; used_at: Date | null; revoked_at: Date | null }
/** The card "Be friends with me" may be shown to anyone. It opens nothing: it only lets others ask. */
export type FriendCard = { _id: string; token_hash: string; turn: number }
/** A refused request stays until it expires, so that the same person does not ask again and again. */
export type FriendRequest = { _id: string; from: string; to: string; refused: boolean; created_at: Date; expires_at: Date }
/** How a listener thanks the storyteller. Only the storyteller sees it, and nobody counts. */
export const SIGNS = ['heart', 'hug', 'smile', 'flowers', 'bravo', 'thanks'] as const
export type Sign = (typeof SIGNS)[number]
/** A person's own AI, connected through MCP, and the stories opened to it. */
export type Agent = {
  _id: string
  user_id: string
  client_id: string
  /** As the service calls itself. */
  name: string
  /** Where the person was returned to; unlike the name, it cannot be made up. */
  host: string
  memories: string[]
  /** Stories begun after this one are opened as well. */
  fresh_from: string | null
  created_at: Date
  last_at: Date | null
  /** Null once the connection is complete. */
  expires_at: Date | null
}
export type AgentClient = { _id: string; name: string; redirect_uris: string[]; expires_at: Date | null }
/** Waits while the person signs in and decides. */
export type AgentRequest = { _id: string; client_id: string; name: string; host: string; redirect_uri: string; state: string | null; challenge: string; expires_at: Date }
/** One-time codes and keys; the id is the hash of the secret. */
export type AgentKey = { _id: string; agent_id: string; kind: 'code' | 'access' | 'refresh'; used_at: Date | null; reused?: number; redirect_uri: string | null; challenge: string | null; expires_at: Date }
/** Something to talk about, before there is a story. The first question about it waits here for the page. */
export type Topic = { _id: string; owner_id: string; language: Speech; wrapped_key: string; sealed: string; expires_at: Date }
/** A secret link to the text of chosen stories, for a chat that a person talks with. */
export type Reading = { _id: string; token_hash: string; user_id: string; memories: string[]; created_at: Date; expires_at: Date; opened: number; last_at: Date | null }
/** A temporary read-only link to view someone's family tree outside Vestigia. Revocable at any time. */
export type TreeLink = { _id: string; token_hash: string; user_id: string; hide_notes: boolean; created_at: Date; expires_at: Date }
/** `subject` is the memory, the collection, the family conversation, or the question it is about. */
export type News = { _id: string; to: string; kind: 'question' | 'story' | 'collection' | 'circle' | 'circle_reply' | 'circle_question' | 'friend' | 'friends' | 'heard' | 'sign' | 'card' | 'keeper' | 'keeper_yes' | 'keeper_no' | 'keeper_free' | 'death' | 'alive' | 'death_document' | 'death_checked' | /** For those who check documents. */ 'report' | /** From those who look after the server to everybody; see alarm.ts. */ 'notice'; sign?: Sign; said?: Record<Language, string>; mailed?: boolean; from: string | null; subject: string | null; seen: boolean; expires_at: Date }
/** Wishes for the archive in the time after its owner. Who the keepers are and whether they agree is outside the seal, because they answer themselves. */
export type Legacy = { _id: string; keepers: { person: string | null; answer: 'waiting' | 'yes' | 'no' }[]; collections: string[]; wrapped_key: string; sealed: string; updated_at: Date }
/** A keeper says that the person has died; see farewell.ts. The document is sealed with its own key and destroyed when the report ends. */
export type Death = {
  _id: string
  user_id: string
  by: string
  status: 'open' | 'false' | 'withdrawn' | 'verified'
  at: Date
  /** When the person was last asked whether they are well. */
  told_at: Date
  /** How many times. */
  asked?: number
  closed_at: Date | null
  document: { id: string; mime: string; size: number; sha256: string; wrapped_key: string; at: Date } | null
  /** Which document the checkers have already been called to. */
  called?: string
  /** Who has looked at this document and agreed. */
  checks: string[]
}
/** How much a person has sent on one day, and how much of it went away as soon as it had been written down, in bytes; see fair.ts. */
export type Use = { _id: string; user_id: string; sent: number; dropped: number; expires_at: Date }
/** Stories put together by their author. Those in `people` hear all of them. */
export type Collected = {
  _id: string
  owner_id: string
  title: string
  description?: string
  memory_ids: string[]
  people: string[]
  created_at: Date
}
/** A family conversation. The replies are stories of their authors with this id in `circle`; `apart` holds pairs who have parted elsewhere. */
export type Circle = {
  _id: string
  /** Who invites people. When they leave, the next one in the list takes it over. */
  owner_id: string
  title: string
  /** `closed`: people who came later and do not hear what this person had said before. */
  people: { id: string; added_at: Date; tint: number; closed?: string[] }[]
  apart?: string[]
  created_at: Date
  updated_at: Date
}
/** Words spoken instead of being typed; see notes.ts. The voice stays until the person has agreed with the text, or for good if it is to remain a voice. */
export type Note = {
  _id: string
  owner_id: string
  /** `dictate` is a line about oneself or a note in the family tree; the page puts its text in place. */
  kind: 'memory' | 'collection' | 'person' | 'legacy' | 'dictate'
  /** The story, the collection, or the bond; empty for `dictate` and for `legacy`, the words for the keeper of the archive. */
  of: string
  /** For `dictate`: the page and the field where it was said, so that words which were not saved wait there. Never any content. */
  place?: string
  /**
   * For `dictate` that stays for good beside the text it was said for: a title, a caption, a card in the family tree. Counts towards the space of the person.
   * Themes, participants, and keepers have no ids of their own, so the words the voice belongs to are in `sealed`.
   */
  home?: { at: 'memory' | 'collection' | 'self' | 'tree' | 'circle' | 'legacy'; /** The story, the collection, the family conversation, or the person. */ of: string; field: string }
  mode: 'append' | 'replace'
  state: 'waiting' | 'written' | 'unclear' | 'kept'
  language: Speech
  mime: string
  size: number
  duration_ms: number
  /** Of the file before encryption. */
  sha256: string
  wrapped_key: string
  /** The text before and after, encrypted with the key of the note. */
  sealed: string | null
  copies?: Record<string, { checked_at: Date; ok: boolean }>
  created_at: Date
  asked_at: Date
}
/** Where to knock when there is something new; the id is the hash of the address. */
export type Device = { _id: string; user_id: string; session_id: string; endpoint: string }
/** A question from one person to another; the text is sealed with its own key.
 * A question asked with the voice has a recording. Its text is written down later by the program and is empty until then. */
export type Ask = { _id: string; from: string; to: string; about: string | null; /** Asked in a family conversation, so everyone there sees it. */ circle?: string; answer: string | null; voice?: { mime: string; size: number; duration_ms: number; sha256: string; copies?: Record<string, { checked_at: Date; ok: boolean }> }; wrapped_key: string; sealed: string; created_at: Date }
/** One profile photo stored encrypted in storage, with caption and year sealed under the About key. */
export type AboutPhoto = {
  id: string
  path: string
  mime: 'image/jpeg' | 'image/png' | 'image/webp'
  size: number
  sha256: string
  main: boolean
  meta_sealed: string
  created_at: Date
  copies?: Record<string, { checked_at: Date; ok: boolean }>
}
/** What people tell about themselves. Those close to them see it only if `shown`. Family tree sharing can be set per close person via `tree_shared_with`. */
export type About = { _id: string; shown: boolean; tree_shared_with?: string[]; wrapped_key: string; sealed: string; tree_sealed?: string | null; greeting?: { /** Every greeting is a new file. The first ones have no `path`; see `greetingPath` in about.ts. */ path?: string; mime: string; size: number; duration_ms: number; sha256: string; copies?: Record<string, { checked_at: Date; ok: boolean }> } | null; photos?: AboutPhoto[]; updated_at: Date }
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
/** How often something happened in one hour, or since the beginning if there is no hour; see tally.ts. */
export type Counter = { _id: string; name: string; hour: Date | null; count: number; ms: number; expires_at?: Date }
export type Limit = { _id: string; count: number; expires_at: Date }
/** A message to the developer. It does not say who wrote it. While Vestigia is being developed, a dictated message keeps its voice, unless the person sends only the text. */
export type Feedback = { _id: string; kind: 'bug' | 'idea'; text: string; place: string; device: 'phone' | 'desktop'; status: 'new' | 'done' | 'promoted'; voice?: { mime: string; size: number; duration_ms: number; sha256: string; wrapped_key: string }; at: Date }
/** Improvement proposals published by the developer for testers to vote on. `voters` holds one-way hashes only. */
export type Idea = { _id: string; title: string; description: string; status: 'open' | 'working' | 'done'; voters: string[]; at: Date }
/** In-app message sent by the developer to testers (zero emails). */
export type TesterNote = { _id: string; text: string; at: Date; dismissed_by: string[] }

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
  transcripts: Collection<Transcript>
  insights: Collection<Insight>
  consents: Collection<Consent>
  jobs: Collection<Job>
  bonds: Collection<Bond>
  invites: Collection<Invite>
  issued: Collection<Issued>
  asks: Collection<Ask>
  abouts: Collection<About>
  collections: Collection<Collected>
  circles: Collection<Circle>
  legacies: Collection<Legacy>
  deaths: Collection<Death>
  uses: Collection<Use>
  agents: Collection<Agent>
  agentClients: Collection<AgentClient>
  agentRequests: Collection<AgentRequest>
  agentKeys: Collection<AgentKey>
  readings: Collection<Reading>
  treeLinks: Collection<TreeLink>
  topics: Collection<Topic>
  hearings: Collection<Hearing>
  news: Collection<News>
  devices: Collection<Device>
  friendCards: Collection<FriendCard>
  friendRequests: Collection<FriendRequest>
  /** Files whose keys are destroyed and which still have to be removed. */
  notes: Collection<Note>
  erasures: Collection<{ _id: string; /** Gone from this computer; the second copy is still to go. */ here?: boolean }>
  events: Collection<Event>
  chains: Collection<Chain>
  limits: Collection<Limit>
  counters: Collection<Counter>
  feedbacks: Collection<Feedback>
  ideas: Collection<Idea>
  testerNotes: Collection<TesterNote>
  /** Bytes on the disk, with the indexes. */
  size(): Promise<number>
  /** Every document as it was at one moment, for a copy. */
  everything(except: string[]): AsyncGenerator<{ name: string; doc: object }>
  /** Puts documents back from a copy. */
  fill(name: string, docs: object[]): Promise<void>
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
    transcripts: base.collection('transcripts'),
    insights: base.collection('insights'),
    consents: base.collection('consents'),
    jobs: base.collection('jobs'),
    bonds: base.collection('bonds'),
    invites: base.collection('invites'),
    issued: base.collection('issued_invites'),
    asks: base.collection('asks'),
    abouts: base.collection('abouts'),
    collections: base.collection('collections'),
    circles: base.collection('circles'),
    legacies: base.collection('legacies'),
    deaths: base.collection('deaths'),
    uses: base.collection('uses'),
    agents: base.collection('agents'),
    agentClients: base.collection('agent_clients'),
    agentRequests: base.collection('agent_requests'),
    agentKeys: base.collection('agent_keys'),
    readings: base.collection('readings'),
    treeLinks: base.collection('tree_links'),
    topics: base.collection('topics'),
    hearings: base.collection('hearings'),
    news: base.collection('news'),
    devices: base.collection('devices'),
    friendCards: base.collection('friend_cards'),
    friendRequests: base.collection('friend_requests'),
    notes: base.collection('notes'),
    erasures: base.collection('erasures'),
    events: base.collection('events'),
    chains: base.collection('chains'),
    limits: base.collection('limits'),
    counters: base.collection('counters'),
    feedbacks: base.collection('feedbacks'),
    ideas: base.collection('ideas'),
    testerNotes: base.collection('tester_notes'),
    size: async () => Number((await base.command({ dbStats: 1 })).totalSize ?? 0),
    async *everything(except) {
      const session = client.startSession({ snapshot: true })
      try {
        const names = (await base.listCollections({ type: 'collection' }, { nameOnly: true }).toArray()).map((c) => c.name).filter((n) => !n.startsWith('system.') && !except.includes(n)).sort()
        for (const name of names) for await (const doc of base.collection(name).find({}, { session })) yield { name, doc }
      } finally {
        await session.endSession()
      }
    },
    fill: async (name, docs) => { await base.collection(name).insertMany(docs) },
    transaction: (work) => client.withSession((s) => s.withTransaction(() => work(s))),
    close: () => client.close(),
  }
  // Before answers to questions there was only one recording in a memory.
  await db.uploads.dropIndex('memory_id_1').catch(() => {})
  // A recording used to belong to one story, and its text too.
  await Promise.all([db.media, db.transcripts].map((c) => (c as unknown as Collection).dropIndex('memory_id_1').catch(() => {})))
  // A code used to belong to a mailbox; now it belongs to the browser that asked for it.
  await db.codes.dropIndex('email_1').catch(() => {})
  await Promise.all([
    // Several people may have no email at all.
    db.users.createIndex({ email: 1 }, { unique: true, partialFilterExpression: { email: { $type: 'string' } } }),
    db.identities.createIndex({ provider: 1, subject: 1 }, { unique: true }),
    db.identities.createIndex({ user_id: 1, provider: 1 }, { unique: true }),
    db.identities.createIndex({ label: 1 }),
    db.memories.createIndex({ owner_id: 1, client_id: 1 }, { unique: true }),
    db.memories.createIndex({ owner_id: 1, status: 1, _id: -1 }),
    db.memories.createIndex({ status: 1, deleted_at: 1 }),
    db.media.createIndex({ 'stories.id': 1 }),
    db.media.createIndex({ 'listening.version': 1 }),
    db.uploads.createIndex({ memory_id: 1, client_id: 1 }, { unique: true }),
    db.transcripts.createIndex({ media_id: 1, version: 1 }, { unique: true }),
    db.consents.createIndex({ memory_id: 1, purpose: 1, _id: -1 }),
    db.jobs.createIndex({ memory_id: 1, kind: 1, media_id: 1 }, { unique: true }),
    db.jobs.createIndex({ run_at: 1 }),
    db.memories.createIndex({ 'access.people.id': 1, _id: -1 }),
    db.collections.createIndex({ owner_id: 1 }),
    db.collections.createIndex({ people: 1 }),
    db.circles.createIndex({ 'people.id': 1, updated_at: -1 }),
    db.memories.createIndex({ circle: 1 }, { sparse: true }),
    db.asks.createIndex({ circle: 1 }, { sparse: true }),
    db.legacies.createIndex({ 'keepers.person': 1 }),
    db.deaths.createIndex({ user_id: 1, status: 1 }),
    db.deaths.createIndex({ by: 1, status: 1 }),
    db.deaths.createIndex({ status: 1, at: 1 }),
    db.uses.createIndex({ user_id: 1 }),
    db.uses.createIndex({ expires_at: 1 }, { expireAfterSeconds: 0 }),
    db.bonds.createIndex({ users: 1 }),
    db.invites.createIndex({ from: 1 }),
    db.invites.createIndex({ for: 1 }),
    db.invites.createIndex({ expires_at: 1 }, { expireAfterSeconds: 0 }),
    db.agents.createIndex({ user_id: 1 }),
    db.agentKeys.createIndex({ agent_id: 1 }),
    ...[db.agents, db.agentClients, db.agentRequests, db.agentKeys].map((c) => (c as unknown as Collection).createIndex({ expires_at: 1 }, { expireAfterSeconds: 0 })),
    db.topics.createIndex({ expires_at: 1 }, { expireAfterSeconds: 0 }),
    db.topics.createIndex({ owner_id: 1 }),
    db.notes.createIndex({ owner_id: 1, kind: 1, of: 1 }),
    db.notes.createIndex({ kind: 1, of: 1 }),
    db.notes.createIndex({ 'home.of': 1 }, { sparse: true }),
    db.hearings.createIndex({ memory_id: 1 }),
    db.hearings.createIndex({ owner_id: 1 }),
    db.hearings.createIndex({ updated_at: 1 }, { expireAfterSeconds: 3 * 24 * 3600 }),
    db.readings.createIndex({ token_hash: 1 }, { unique: true }),
    db.readings.createIndex({ user_id: 1 }),
    db.readings.createIndex({ expires_at: 1 }, { expireAfterSeconds: 0 }),
    db.treeLinks.createIndex({ token_hash: 1 }, { unique: true }),
    db.treeLinks.createIndex({ user_id: 1 }),
    db.treeLinks.createIndex({ expires_at: 1 }, { expireAfterSeconds: 0 }),
    db.news.createIndex({ to: 1, seen: 1, _id: -1 }),
    db.news.createIndex({ subject: 1 }),
    db.news.createIndex({ from: 1 }),
    db.news.createIndex({ expires_at: 1 }, { expireAfterSeconds: 0 }),
    db.devices.createIndex({ user_id: 1 }),
    db.friendCards.createIndex({ token_hash: 1 }, { unique: true }),
    db.friendRequests.createIndex({ to: 1, created_at: 1 }),
    db.friendRequests.createIndex({ from: 1 }),
    db.friendRequests.createIndex({ expires_at: 1 }, { expireAfterSeconds: 0 }),
    db.asks.createIndex({ to: 1, _id: -1 }),
    db.asks.createIndex({ from: 1, _id: -1 }),
    db.asks.createIndex({ answer: 1 }),
    db.asks.createIndex({ about: 1 }),
    db.uploads.createIndex({ updated_at: 1 }),
    db.cards.createIndex({ user_id: 1 }, { unique: true }),
    db.cards.createIndex({ number_hash: 1 }, { unique: true }),
    db.cards.createIndex({ token_hash: 1 }, { unique: true }),
    db.joins.createIndex({ expires_at: 1 }, { expireAfterSeconds: 0 }),
    db.providerRequests.createIndex({ expires_at: 1 }, { expireAfterSeconds: 0 }),
    db.sessions.createIndex({ token_hash: 1 }, { unique: true }),
    db.sessions.createIndex({ user_id: 1 }),
    db.sessions.createIndex({ expires_at: 1 }, { expireAfterSeconds: 0 }),
    db.codes.createIndex({ email: 1, browser: 1 }, { unique: true }),
    db.codes.createIndex({ expires_at: 1 }, { expireAfterSeconds: 0 }),
    db.events.createIndex({ chain: 1, seq: 1 }, { unique: true }),
    db.limits.createIndex({ expires_at: 1 }, { expireAfterSeconds: 0 }),
    db.counters.createIndex({ hour: 1 }),
    db.counters.createIndex({ expires_at: 1 }, { expireAfterSeconds: 0 }),
    db.issued.createIndex({ hash: 1 }, { unique: true }),
  ])
  return db
}
