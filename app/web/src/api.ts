export type User = {
  /** What is turned on at this server. */
  features: { video: boolean; /** For those who look after the server. */ panel: 'moderator' | 'admin' | null; /** Closed-beta tester: sees the footer feedback bar, proposals, and developer notices. */ tester: boolean; /** The operator has closed the account: only the archive can be taken away. */ blocked: boolean; /** Whether the assistant can write down what this person says. */ understood: boolean; speech: string[] }
  id: string
  email: string | null
  name: string | null
  display_name: string
  language: 'en' | 'ru'
  /** The language the person tells their stories in. */
  speech_language: string
  archive_preferences: { default_access: 'private'; external_ai: boolean; assistant: 'ask' | 'always' | 'never' }
  governance_preferences: { mode: string; categories: string[]; email: 'off' | 'important' | 'weekly' }
  version: number
}
export type Sign = 'heart' | 'hug' | 'smile' | 'flowers' | 'bravo' | 'thanks'
export type Participant = { name: string; person_id?: string | null; relative_id?: string | null }
export type StoryPhoto = { id: string; caption: string; year: string; size: number; created_at: string }
/** `starts`: that story begins with this recording. The description is there only for the author. */
export type Also = { id: string; title: string; description?: string; recorded_at: string; starts: boolean }
/** A story that the author has linked with this one. */
export type Linked = Omit<Also, 'starts' | 'description'>
export type Memory = {
  id: string
  status: 'draft' | 'saved' | 'deleted'
  title: string
  /** What the story is about, in the owner's words; absent for listeners. */
  description?: string
  /** When it happened, in the words of the author; absent for listeners. */
  when?: string
  /** Other people who spoke in this recording. */
  participants?: Participant[]
  /** Words by which the author finds the story; absent for listeners. */
  themes?: string[]
  /** True when the current close-person listener is marked as a participant in this story. */
  participated?: boolean
  language: string
  version: number
  recorded_at: string
  updated_at?: string
  erased_after: string | null
  /** How many people the owner has opened it to; absent for listeners. */
  access?: { level: 'private' | 'selected'; people: number; signs: Sign[] }
  /** The family conversation in which this story is a reply; absent for listeners. */
  circle?: string | null
  /** Only in a memory of someone else. */
  owner?: { id: string; name: string }
  heard?: boolean
  heard_at?: string | null
  sign?: Sign | null
  photos?: StoryPhoto[]
  /** Only on the page of a story, and only those this person may hear. */
  linked?: Linked[]
  media: { id: string; kind: 'audio' | 'video'; mime: string; size: number; duration_ms: number | null; question: string | null; /** The name at the beginning of the question. */ question_by?: string | null; /** The question can also be heard. */ question_voice?: string | null; listening?: Listening; /** Only in a memory of someone else; the author has it from the assistant. */ words?: Words | null; /** Other stories with the same recording; only on the page of a story. */ also?: Also[] }[]
}
export type CirclePerson = { id: string; name: string; me: boolean; tint: number }
type CircleQuestion = { id: string; from: CirclePerson; to: CirclePerson; text: string; voice: { duration_ms: number } | null }
/** `heard_by` is only in one's own replies. */
export type CircleReply = { kind: 'reply'; id: string; at: string; person: CirclePerson; heard: boolean; sign: Sign | null; heard_by: { name: string; sign: Sign | null }[]; question: CircleQuestion | null; media: Memory['media'] }
export type Circle = {
  id: string
  title: string
  mine: boolean
  begun_by: CirclePerson
  people: CirclePerson[]
  /** Those who will hear my next reply. */
  hear: CirclePerson[]
  newcomers: CirclePerson[]
  items: (CircleReply | (CircleQuestion & { kind: 'question'; at: string }))[]
}
/** The copy for listening. Its long pauses may be skipped. */
export type Listening = { duration_ms: number; pauses: [from_ms: number, to_ms: number][] } | null
export type Person = { id: string; name: string; since: string; note?: string }
/** With what has passed between the two. */
export type Close = Person & { avatar?: string | null; stories: number; fresh: number; open: number; waiting: number; asks: number }
/** One profile photo stored in "About me". */
export type AboutPhoto = { id: string; main: boolean; caption: string; year: string; size: number; created_at: string }
/** What people tell about themselves, line by line. */
export type AboutLine = { kind: 'born' | 'parents' | 'grew' | 'lived' | 'family' | 'studied' | 'worked' | 'served' | 'languages' | 'loves' | 'travelled' | 'proud' | 'dream' | 'other'; text: string; when: string; /** A voice beside the line holds on to it. */ id?: string }
export type About = { shown: boolean; items: AboutLine[] }
export type RelativeRole =
  | 'great_great_grandparent'
  | 'great_grandparent'
  | 'grandparent'
  | 'grand_uncle_aunt'
  | 'parent'
  | 'aunt_uncle'
  | 'in_law_parent'
  | 'spouse'
  | 'sibling'
  | 'cousin'
  | 'in_law_peer'
  | 'child'
  | 'nephew_niece'
  | 'in_law_child'
  | 'grandchild'
  | 'great_grandchild'
  | 'other'
export type Relative = {
  id: string
  role: RelativeRole
  label: string
  name: string
  years: string
  note: string
  person_ids: string[]
  parent_ids?: string[]
  partner_ids?: string[]
  sibling_ids?: string[]
}
export type PersonPage = {
  person: Person
  about: AboutLine[]
  tree?: Relative[]
  greeting?: { duration_ms: number } | null
  photos?: AboutPhoto[]
  stories: Memory[]
  mine: { id: string; title: string; recorded_at: string; open: boolean; heard_at: string | null; sign: Sign | null }[]
  from_me: AskState['from_me']
  answered: { id: string; text: string; voice: Spoken; answer: { id: string; title: string }; open: boolean }[]
}
export type Listener = { id: string; name: string; open: boolean; heard_at: string | null; sign: Sign | null; waiting: boolean }
export type Agent = { id: string; name: string; host: string; company: string | null; here: boolean; memories: string[]; fresh_from: string | null; created_at: string; last_at: string | null }
type Spoken = { duration_ms: number } | null
/** The text of a question asked with the voice is empty until the program has written it down. */
export type Ask = { id: string; own: boolean; ai: { sees_new: boolean } | null; text: string; voice: Spoken; person: { id: string; name: string }; about: { id: string; title: string } | null; at: string }
export type AskAnswered = Ask & { answer: { id: string; title: string; heard?: boolean } | null }
export type AskState = { to_me: Ask[]; answered_to_me?: AskAnswered[]; from_me: AskAnswered[] }
/** One question on a page of its own. The recording is there if this person may hear the answer. */
export type AskOne = AskState['from_me'][number] & { mine: boolean; answered: boolean; recording: { id: string; kind: 'audio' | 'video'; duration_ms: number | null; listening: Listening; words: Words | null } | null }
export type Segment = { start_ms: number; end_ms: number; text: string }
/** What was said in a recording. */
export type Words = { corrected: boolean; segments: Segment[] }
export type Fact = { id: string; kind: 'person' | 'place' | 'date'; value: string; note: string; confirmed_by_author: boolean }
export type Assistant = {
  available: boolean
  asked_before: boolean
  allowed: boolean
  state: 'listening' | 'thinking' | 'failed' | 'idle'
  question: { id: string; text: string } | null
  /** A conversation is going on: one question follows another. */
  talk: boolean
  title: string
  facts: Fact[]
  confirmed_at: string | null
  transcript: (Words & { media_id: string; version: number })[]
}
export type LogEntry = { id: string; seq: number; type: string; data: { device?: string; agent?: string; fields?: string[]; /** Why the operator did it. */ reason?: string }; at: string }
export type Device = { id: string; device: string; created_at: string; current: boolean }

export type Provider = 'google' | 'microsoft' | 'facebook' | 'telegram' | 'yahoo'
export type CardSecrets = { token: string; number: string }
export type CardState = { state: 'none' | 'unsaved' | 'saved' | 'lost'; ready_at: string | null; only: boolean; secret: boolean; entry_at: string | null }
export type Methods = { email: string | null; card: CardState; providers: { name: Provider; available: boolean; linked: boolean; label: string | null }[] }

export class ApiFailure extends Error {
  code: string
  constructor(code: string) {
    super(code)
    this.code = code
  }
}

export async function api<T = { ok: true }>(method: 'GET' | 'POST' | 'PUT' | 'PATCH' | 'DELETE', path: string, body?: object, headers: Record<string, string> = {}): Promise<T> {
  let reply: Response
  try {
    reply = await fetch(`/api/v1${path}`, {
      method,
      ...(method === 'GET' ? {} : body instanceof Blob ? { headers, body } : { headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body ?? {}) }),
    })
  } catch {
    throw new ApiFailure('offline')
  }
  const data = await reply.json().catch(() => null)
  if (!reply.ok) throw new ApiFailure(data?.error?.code ?? 'internal')
  return data as T
}

/** Leaves for the page of Google or Microsoft. The person comes back to `/?sign_in=...`. */
export async function go(path: string, body?: object) {
  location.assign((await api<{ url: string }>('POST', path, body)).url)
}
