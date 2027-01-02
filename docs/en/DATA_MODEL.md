# Data Model

Status: draft v0.1. It refines the entity list in [ARCHITECTURE.md](ARCHITECTURE.md); if they differ, this document prevails. The database is MongoDB ([question 1](OPEN_QUESTIONS.md)); types are written in TypeScript.

## General rules

- Identifiers do not depend on the database, so the archive can move to another one.
- Files are stored outside the database.
- Originals, votes, consents, and events are only added, never changed.
- Whatever the person has not confirmed is stored as an AI suggestion.

```ts
type Id = string      // UUIDv7
type Time = string    // UTC, ISO 8601 in the API; Date in MongoDB
```

## People and sign-in

There are no passwords: a person signs in with a code sent by email, with an account of Google, Microsoft, Facebook, Telegram, or Yahoo, or with a paper card. Passkeys will come after the MVP. Email is optional, but there is always at least one way to sign in.

One mailbox means one account. If an outside account shows an address that Google itself does not vouch for, two proofs are needed: a code from the letter and a sign-in to that outside account, both in the same browser within 15 minutes. Addresses must match exactly, apart from letter case: `anna.petrova@` and `annapetrova@` are different people.

```ts
interface User {
  _id: Id
  email: string | null          // unique, lowercase, never shown to others
  name: string | null           // private
  display_name: string          // real name or pseudonym
  language: string              // of the pages: "en", "ru"
  speech_language?: string      // of the stories, if it is another one: "pl", "uk"
  role: 'participant' | 'moderator' | 'admin'
  identity_status: 'unverified' | 'verified'
  terms: { version: string; at: Time }   // docs/TERMS.md
  death_status: 'ALIVE' | 'DEATH_REPORTED' | 'DEATH_VERIFIED'
  archive_preferences: { default_access: 'private'; external_ai: boolean }
  governance_preferences: {
    mode: 'observer' | 'participant' | 'active'
    categories: Category[]
    email: 'off' | 'important' | 'weekly'
  }
  quota_bytes: number
  used_bytes: number           // everything kept for the person: recordings, photographs, dictations, voices of questions, the greeting; counted anew when the server starts
  listening_paused?: boolean    // set by the operator with a reason: recordings are kept, their text waits
  blocked_at?: Time | null      // set by the operator with a reason: only the archive can be taken away
  tester?: boolean              // access to closed-test tools (anonymous feedback, ideas, notices)
  version: number
  created_at: Time
  deleted_at: Time | null
}

// After the MVP
interface Passkey  { _id: Id; user_id: Id; credential_id: string; public_key: string; counter: number; created_at: Time }
interface SignInCode { _id: Id; email: string; browser: string; code_hash: string; attempts: number; expires_at: Time }   // browser: the hash of a secret kept by the browser that asked
type Provider = 'google' | 'microsoft' | 'facebook' | 'telegram' | 'yahoo'
interface Identity { _id: Id; provider: Provider; subject: string; user_id: Id; label: string | null; created_at: Time }
interface Card {
  _id: Id
  user_id: Id
  token_hash: string            // of the secret in the QR code; only keyed hashes are stored
  number_hash: string           // of the 12 digits for people who copy the card by hand; they work only with the user's present name
  last_hash: string             // of the last 4 digits, to confirm a person who is signed in
  saved_at: Time | null         // the person has written the number down
  lost_at: Time | null          // reported lost; replaceable after a week
  secret_hash: string | null    // of the secret name; the name itself is not stored
  hint: { wrapped_key: string; sealed: string } | null   // the person's reminder, encrypted
  asked_at: Time | null         // somebody with the card waits to enter without the secret name
  created_at: Time
}
interface PendingJoin {
  _id: string                   // hash of a one-time value kept in the browser
  email: string | null          // proven with a code
  account: { provider: Provider; subject: string; label: string | null } | null   // proven by signing in there
  expires_at: Time
}
interface ProviderRequest {
  _id: string                   // hash of a one-time value kept in the browser
  provider: Provider
  purpose: 'sign_in' | 'link' | 'confirm'
  user_id: Id | null
  verifier: string
  nonce: string
  language: string
  expires_at: Time              // ten minutes
}
interface Session  { _id: Id; token_hash: string; user_id: Id; device: string; confirmed_at: Time; created_at: Time; expires_at: Time }
interface Limit    { _id: string /* keyed hash of who and when */; count: number; expires_at: Time }
```

## Close people

A bond appears when one person accepts an invitation or a request from another. It opens nothing by itself. “Family” in the MVP is simply the people someone chooses for a particular memory.

```ts
interface Bond   { _id: string /* both ids */; users: [Id, Id]; created_at: Time; notes?: Record<Id, BondNote> }
interface BondNote { wrapped_key: string; sealed: string }   // a reminder to oneself about someone close; never given to the other person
interface Invite { _id: string /* hash of the secret in the link */; from: Id; expires_at: Time }
interface FriendCard { _id: Id /* its owner */; token_hash: string; turn: number }
interface FriendRequest { _id: string /* from:to */; from: Id; to: Id; refused: boolean; created_at: Time; expires_at: Time }
interface News   { _id: Id; to: Id; kind: 'question' | 'story' | 'collection' | 'circle' | 'circle_reply' | 'circle_question' | 'friend' | 'friends' | 'heard' | 'sign' | 'card' | 'keeper' | 'keeper_yes' | 'keeper_no' | 'keeper_free'; from: Id | null; subject: Id | null; sign?: Sign; seen: boolean; expires_at: Time }
interface Device { _id: string /* hash of the address */; user_id: Id; session_id: Id; endpoint: string }   // where to send notifications
type Sign = 'heart' | 'hug' | 'smile' | 'flowers' | 'bravo' | 'thanks'

interface Agent        { _id: Id; user_id: Id; client_id: string; name: string; host: string; memories: Id[]; fresh_from: Id | null; created_at: Time; last_at: Time | null; expires_at: Time | null }   // the person's own AI
interface AgentClient  { _id: string; name: string; redirect_uris: string[]; expires_at: Time | null }
interface AgentRequest { _id: string; client_id: string; name: string; host: string; redirect_uri: string; state: string | null; challenge: string; expires_at: Time }
interface AgentKey     { _id: string /* hash */; agent_id: Id; kind: 'code' | 'access' | 'refresh'; used_at: Time | null; redirect_uri: string | null; challenge: string | null; expires_at: Time }
interface Reading      { _id: Id; token_hash: string; user_id: Id; memories: Id[]; created_at: Time; expires_at: Time; opened: number; last_at: Time | null }   // for a chat: a secret link to the text of chosen stories
interface Topic        { _id: Id; owner_id: Id; language: string; wrapped_key: string; sealed: string; expires_at: Time }   // something to talk about before there is a story, and the first question about it; kept for a day.
interface Hearing      { _id: Id; memory_id: Id; owner_id: Id; parts: number; engine: string; sealed: string; updated_at: Time }   // what has been heard of a recording that is still going on; replaced by the transcript
interface AboutPhoto {
  id: Id
  path: string                  // about_photos/{id}; encrypted with the About key
  mime: 'image/jpeg' | 'image/png' | 'image/webp'
  size: number
  sha256: string
  main: boolean                 // main portrait on visiting card, in close people, and in the family tree
  meta_sealed: string           // encrypted { caption, year }
  created_at: Time
  copies?: Record<string, { checked_at: Date; ok: boolean }>
}
interface About {               // what a person tells about themselves; seen by close people only if `shown`; the tree has its own list
  _id: Id                       // the id of the user
  shown: boolean
  tree_shared_with?: Id[]       // close people allowed to view the family tree (falls back to `shown` when unset; once set, it counts even while the page is closed)
  wrapped_key: string
  sealed: string                // { kind, text, when }[]
  tree_sealed?: string | null   // the family tree: { id, role, label, name, years, note, person_ids, parent_ids?, partner_ids?, sibling_ids? }[]
  // the voice greeting; its file is encrypted with the same key, and every new one has its own `path`; `copies`: where the copies are and when they were checked
  greeting?: { path?: string; mime: string; size: number; duration_ms: number; sha256: string; copies?: Record<string, { checked_at: Date; ok: boolean }> } | null
  photos?: AboutPhoto[]         // up to 5 profile photographs (size counted in `user.used_bytes`)
  updated_at: Time
}
interface TreeLink { _id: Id; user_id: Id; token_hash: string; hide_notes: boolean; created_at: Time; expires_at: Time }   // temporary read-only family tree link; token stored only as hash
interface Feedback { _id: Id; kind: 'bug' | 'idea'; text: string; place: string; device: 'phone' | 'desktop'; status: 'new' | 'done' | 'promoted'; voice?: { mime: string; size: number; duration_ms: number; sha256: string; wrapped_key: string }; at: Time }   // a blind message with no user_id; there is a voice only if the author sent what they had dictated
interface Idea { _id: Id; title: string; description: string; status: 'open' | 'working' | 'done'; voters: string[]; at: Time }   // improvement proposals; voters stores only server-keyed HMAC vote hashes
interface TesterNote { _id: Id; text: string; at: Time; dismissed_by: Id[] }   // short notice from the developer to testers; `dismissed_by`: who has closed it
interface Legacy {              // wishes for the archive in the future; only written down
  _id: Id                       // the id of the user
  keepers: { person: Id | null; answer: 'waiting' | 'yes' | 'no' }[]   // two at most: the main one and a second
  collections: Id[]             // for the mode selected_collections
  wrapped_key: string
  sealed: string                // the mode, the letter, the ticks for science and AI, names and contacts of those outside Vestigia
  updated_at: Time
}
interface Death {               // the word of a keeper that a person has died
  _id: Id
  user_id: Id
  by: Id
  status: 'open' | 'false' | 'withdrawn' | 'verified'
  at: Time
  told_at: Time
  closed_at: Time | null
  document: { id: Id; mime: string; size: number; sha256: string; wrapped_key: string; at: Time } | null   // destroyed when the report ends
  checks: Id[]
}
interface Use { _id: string; user_id: Id; sent: number; dropped: number; expires_at: Time }   // how much was sent in a day, and how much was deleted soon after it had become text; kept for a week
interface Ask {
  _id: Id
  from: Id
  to: Id
  about: Id | null              // a memory the question is about
  circle?: Id                   // asked in a family conversation: everyone there sees it
  answer: Id | null             // the memory with the answer; the asker learns of it only after it is opened to them
  voice?: { mime: string; size: number; duration_ms: number; sha256: string }   // asked with the voice; the file is encrypted with the key of the question
  wrapped_key: string
  sealed: string                // the text
  created_at: Time
}
```

## Memories

```ts
interface Memory {
  _id: Id
  owner_id: Id
  client_id: string             // made on the device: one recording, one memory
  status: 'draft' | 'processing' | 'review' | 'saved' | 'deleted'
  title: string
  description: string
  language: string              // the language of the story
  type: 'memory' | 'reflection' | 'dream' | 'guidance' | 'diary'
  when_sealed?: string | null   // when it happened, in the words of the author; encrypted with the key of the memory
  participants_sealed?: string | null   // who else speaks in the recording: { name, person_id, relative_id }[]; encrypted with the key of the memory
  themes_sealed?: string | null         // themes by which the author finds the story: string[]; seen only by the author; encrypted with the key of the memory
  photos?: MemoryPhoto[]        // up to 5 photographs of the story; seen by those to whom the story is open
  circle?: Id                   // the family conversation in which it is a reply
  linked?: Id[]                 // stories of the same author linked with this one; written in both
  access: {
    level: 'private' | 'selected'
    people: { id: Id; at: Time; heard_at: Time | null; sign?: Sign | null }[]   // works only while the bond exists
  }
  reply_to: Id | null           // a memory told in reply to another
  keep: { conversation: boolean; summary: boolean; analysis: boolean }
  wrapped_key: string | null    // null after deletion: files become unreadable
  version: number
  recorded_at: Time
  created_at: Time
  updated_at: Time
  deleted_at: Time | null
}

interface MemoryPhoto { id: Id; path: string; mime: 'image/jpeg' | 'image/png' | 'image/webp'; size: number; sha256: string; meta_sealed: string; created_at: Time; copies?: Record<string, { checked_at: Date; ok: boolean }> }   // the file at memories/{id}/photos/{photo} and its caption and year are encrypted with the key of the story

interface Fact {
  id: Id
  kind: 'person' | 'place' | 'date'
  value: string
  note: string                  // who a person is to the storyteller
  source: 'author' | 'ai'
  confirmed_by_author: boolean
  quote: { media_id: Id; start_ms: number; end_ms: number } | null
}

interface Collection { _id: Id; owner_id: Id; title: string; description?: string; memory_ids: Id[]; people: Id[]; created_at: Time }   // whoever a collection is open to hears its stories; access.people of the story itself still decides
interface Circle {             // a family conversation; its replies are stories of their authors with this id in `circle`
  _id: Id
  owner_id: Id                 // who invites; when they leave, the next one in the list takes over
  title: string
  people: { id: Id; added_at: Time; tint: number; closed?: Id[] }[]   // `closed`: those to whom this person does not open what was said before they came
  apart?: string[]             // pairs who are no longer close: here they do not hear each other
  created_at: Time
  updated_at: Time
}
interface Person     { _id: Id; owner_id: Id; name: string; relation: string | null }
interface Mention    { _id: Id; memory_id: Id; person_id: Id; linked_user_id: Id | null; link_confirmed_by: 'author' | 'person' | 'heir' | null }
```

`Mention.linked_user_id` is never filled in automatically.

Titles and descriptions of stories and collections are plain text in the database: they are protected by access to the database and not by the key of the memory. Those who took part, “when it happened”, transcripts, and facts are encrypted.

## Files and transcripts

```ts
interface MediaFile {
  _id: Id
  stories: { id: Id; part: number }[]   // the stories this recording is in, with its place in each; none of them owns it
  wrapped_key: string           // its own key, encrypted with the master key
  folder?: string               // only for recordings made before 2027: they lie in the folder of a story
  owner_id: Id
  client_id: string             // made on the device: one recording is added once
  question_sealed: string | null // the question this recording answers
  ask?: Id                      // which question of someone close this recording answers
  question_voice?: { ask: Id; from: Id }   // the question was asked with the voice and can be heard by the two
  role: 'original'
  kind: 'audio' | 'video'
  mime: string
  size: number
  duration_ms: number | null
  sha256: string                // of the file before encryption
  derived_from: Id | null       // null for originals
  copies: { provider: string; path: string; checked_at: Time; ok: boolean }[]
  // the copy for listening: it can always be made again
  listening?: { version: number; mime: 'audio/mpeg'; size: number; duration_ms: number; pauses: [from_ms: number, to_ms: number][] }
  storage_version: number
  created_at: Time
}

interface Upload {
  _id: Id                       // becomes the id of the original
  client_id: string
  question_id: Id | null
  memory_id: Id
  owner_id: Id
  kind: 'audio' | 'video'
  mime: string
  parts: { n: number; size: number; sha256: string }[]
  talk?: string                 // for the beginning of a conversation: its first question and subject, encrypted
  closing_at: Time | null       // the parts are being put together
  created_at: Time
  updated_at: Time
}

interface Note {   // words spoken instead of being typed. The voice stays until the person has agreed with the text, or for good if it is to remain a voice
  _id: Id; owner_id: Id; kind: 'memory' | 'collection' | 'person' | 'legacy' | 'dictate'; of: string; place?: string /* for `dictate`, the page and the field it was said for; never any content */; home?: { at: 'memory' | 'collection' | 'self' | 'tree' | 'circle' | 'legacy'; of: Id; field: string } /* the voice stays beside the text for good and counts towards the quota */; mode: 'append' | 'replace'
  state: 'waiting' | 'written' | 'unclear' | 'kept'; language: string; mime: string; size: number; duration_ms: number; sha256: string
  wrapped_key: string; sealed: string | null; copies?: Record<string, { checked_at: Time; ok: boolean }>; created_at: Time; asked_at: Time
}
interface Erasure { _id: string; here?: boolean }  // a file whose key is destroyed and which still has to be removed; here: gone from the server, still in the second copy

interface Transcript {
  _id: Id
  owner_id: Id
  media_id: Id
  kind: 'machine' | 'corrected'
  language: string
  engine: { name: string; version: string } | null
  sealed: string                // { start_ms, end_ms, text }[]
  version: number
  created_at: Time
}

interface Insight {             // one for a memory
  _id: Id                       // the id of the memory
  owner_id: Id
  sealed: string                // title, facts, the current question, questions already asked; during a conversation also the model's own notes
  engine: { name: string; version: string } | null
  confirmed_at: Time | null
  updated_at: Time
}

interface Job {                 // work for the assistant; holds no content
  _id: Id
  memory_id: Id
  owner_id: Id
  kind: 'follow' | 'listen' | 'read' | 'think' | 'note' | 'ask' | 'dictate' | 'topic' | 'wake' /* belongs to no story: the models get ready for a conversation */
  urgent?: boolean              // someone is waiting for it in a conversation
  media_id: Id | null
  ticket: string
  attempts: number
  run_at: Time
  locked_until: Time | null
}
```

`sealed` of a transcript is encrypted with the key of its recording, and `sealed` of facts with the key of the story, so they become unreadable together with them. A recording may be in several stories: its voice and text are kept once and erased together with the last of them. A correction creates a new transcript version; the machine version remains.

## Consents

The latest record for a purpose applies. If there is none, there is no consent.

```ts
interface Consent {
  _id: Id
  user_id: Id
  memory_id: Id
  purpose: 'ai_transcription' | 'ai_structuring' | 'science' | 'ai_training' | 'external_ai'
         | 'research' | 'ai_training' | 'research_transfer'
  granted: boolean
  recipient: string | null      // the company, for external_ai
  conditions: { non_commercial: boolean; after_death: boolean; anonymized_text_only: boolean }
  text_version: string          // which wording the person agreed to
  created_at: Time
}
```

## Governance

```ts
type Category = 'important' | 'technical' | 'policy' | 'finance' | 'archive' | 'features'
type RuleType = 'interface' | 'feature' | 'ordinary_rule' | 'protected_rule'

interface Initiative {
  _id: Id
  author_id: Id
  title: string
  description: string
  rationale: string
  costs: string
  risks: string
  alternatives: string
  category: Category
  rule_type: RuleType
  status: 'IDEA' | 'SUPPORT' | 'DISCUSSION' | 'FINAL_DRAFT'
        | 'REFLECTION' | 'VOTE' | 'DECIDED' | 'WITHDRAWN'
  support_count: number
  final_version: { text: string; sha256: string; frozen_at: Time } | null
  voting_params: {
    quorum: number              // 0.15 = 15% of eligible voters
    threshold: number           // share of "for" among "for" and "against"
    mode: 'UNIVERSAL' | 'DEFAULT' | 'OPTIONAL' | 'PARALLEL'
    advisory: boolean
    starts_at: Time
    ends_at: Time
    eligible_count: number
  } | null
  created_at: Time
}

interface Support { initiative_id: Id; user_id: Id; created_at: Time }

interface Comment {
  _id: Id
  initiative_id: Id
  author_id: Id
  kind: 'for' | 'against' | 'risk' | 'question' | 'answer'
  area: 'technical' | 'legal' | 'financial' | 'security' | 'other'
  risk_status: 'OPEN' | 'UNDER_REVIEW' | 'CONFIRMED' | 'MITIGATED' | 'REJECTED' | null
  text: string
  reply_to: Id | null
  created_at: Time
}

interface Vote {
  _id: Id
  initiative_id: Id
  participant_id: Id
  choice: 'for' | 'against' | 'abstain'
  reason: string | null
  revision: number              // 1, 2, 3...; earlier revisions are kept
  created_at: Time
}

interface Decision {
  _id: Id
  initiative_id: Id
  eligible: number
  for: number
  against: number
  abstain: number
  did_not_vote: number
  quorum_reached: boolean
  result: 'accepted' | 'rejected' | 'no_quorum'
  mode: 'UNIVERSAL' | 'DEFAULT' | 'OPTIONAL' | 'PARALLEL' | 'REJECTED'
  implementation: string | null
  review_date: string | null
  created_at: Time
}

interface Parameter { _id: string; value: number; level: 'ordinary' | 'protected'; decision_id: Id | null; updated_at: Time }
```

`Parameter` stores quorums, thresholds, and periods separately from the code. A vote uses a copy frozen in `voting_params`.

## Safety and trust

```ts
interface DeathReport {
  _id: Id
  user_id: Id
  reporter_id: Id
  level: 0 | 1 | 2 | 3
  status: 'OPEN' | 'FALSE_DEATH_REPORT' | 'VERIFIED' | 'CLOSED'
  reviewed_by: Id[]             // two different people are required
  created_at: Time
}
```

## Events

```ts
interface Event {
  _id: Id
  chain: string                 // "public", "staff", or "user:<id>"
  seq: number
  type: string                  // MemoryCreated, VoteCast, AdminAccessed...
  actor: { kind: 'user' | 'system' | 'admin' | 'agent'; id: Id | null }
  subject: { kind: string; id: Id }
  data: object                  // no titles, names, or transcripts
  at: Time
  prev_hash: string
  hash: string                  // SHA-256 of prev_hash and this event
}

interface Chain { _id: string; seq: number; hash: string }   // the last event of each chain
```

The public chain holds governance events. Each person’s chain is visible only to them. The `staff` chain holds everything the operator and the reviewers have done; each such action also stands in the chain of the person it concerns. `prev_hash` links the records, so a missing or altered event is noticeable.

## Service collections

```ts
interface Job {
  _id: Id
  kind: 'transcribe' | 'clean_audio' | 'extract' | 'export' | 'erase' | 'verify_copy'
  subject_id: Id
  status: 'waiting' | 'running' | 'done' | 'failed'
  attempts: number
  error_code: string | null
  run_after: Time
}

interface Export { _id: Id; owner_id: Id; status: 'waiting' | 'ready' | 'expired'; size: number | null; expires_at: Time | null }
interface IssuedInvite { _id: Id; hash: string; note: string; by: Id; at: Time; expires_at: Time; used_at: Time | null; revoked_at: Time | null }   // from the project; who came with it is not kept here
interface Counter { _id: string; name: string; hour: Time | null; count: number; ms: number; expires_at?: Time }   // how often something happened, never to whom; kept for 8 days
interface FundingEntry { _id: Id; kind: 'income' | 'expense'; category: string; amount_cents: number; currency: string; month: string }
```

## Indexes

| Collection | Fields | Purpose |
|---|---|---|
| `users` | `email` | unique if set |
| `identities` | `provider, subject` | one outside account opens one Vestigia account |
| `identities` | `user_id, provider` | one account of each kind per person |
| `cards` | `user_id`, `token_hash`, `number_hash` | each is unique |
| `identities` | `label` | finding an account with the same address |
| `sessions, sign_in_codes, provider_requests, pending_joins` | `expires_at` | removed automatically when they expire |
| `memories` | `owner_id, client_id` | one recording is one memory |
| `uploads` | `memory_id` | unique |
| `memories` | `owner_id, status, recorded_at` | personal archive |
| `media_files` | `stories.id` | |
| `consents` | `memory_id, purpose, created_at` | the latest record applies |
| `supports` | `initiative_id, user_id` | unique |
| `votes` | `initiative_id, participant_id, revision` | unique |
| `events` | `chain, seq` | unique |
| `jobs` | `status, run_after` | queue |

## Encryption and deletion

1. Each memory has its own random 256-bit key; files, transcripts, and extracted details are encrypted with symmetric **AES-256-GCM** (considered resistant to quantum computers under current NIST/CNSA 2.0 standards). Each memory's key is stored encrypted with a master key kept outside the database. Network transport is protected by TLS. Modern browsers agree on TLS 1.3 with hybrid post-quantum key exchange (X25519MLKEM768); with older ones the connection is protected in the ordinary way, so we cannot promise this protection to everyone.
2. A deleted memory disappears for everyone at once and can be restored for 14 days.
3. Then its files, transcripts, facts, and key are destroyed. Old backups become unreadable without the key; the keys’ own backups are kept for no more than 30 days.
4. If an account is deleted, its votes and comments remain without a name ([question 6](OPEN_QUESTIONS.md)).
5. After an account is deleted, only two things are left. The others go on with a shared memory under the same title, but without the voice and the name of the one who has left. The personal logs of other people keep a number that leads nowhere any more: nobody may rewrite the log of another person. A test checks that there is no third thing.

The periods are provisional parameters.
