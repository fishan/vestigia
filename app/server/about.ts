import type { ClientSession } from 'mongodb'
import { z } from 'zod'
import { plan } from './assistant.ts'
import { newId } from './crypto.ts'
import type { About } from './db.ts'
import { record, userChain } from './events.ts'
import { ApiError, limit, type Core, type Member, type Route } from './http.ts'
import { checkSent, eraseLater, readBody, removeErasedFiles, sendRecording, TYPES } from './memories.ts'
import { areClose } from './people.ts'
import { newKey, open, openKey, putFile, seal } from './vault.ts'

/** What people tell about themselves, line by line: only the lines they have chosen, with a time beside any of them. */
export const ABOUT = ['born', 'parents', 'grew', 'lived', 'family', 'studied', 'worked', 'served', 'languages', 'loves', 'travelled', 'proud', 'dream', 'other'] as const
export type AboutLine = { kind: (typeof ABOUT)[number]; text: string; when: string }

/** Simple generation roles for the family tree so older and younger eyes can read it at a glance. */
export const RELATIVE_ROLES = ['great_grandparent', 'grandparent', 'parent', 'aunt_uncle', 'spouse', 'sibling', 'child', 'grandchild', 'other'] as const
export type RelativeRole = (typeof RELATIVE_ROLES)[number]
export type Relative = {
  id: string
  role: RelativeRole
  label: string
  name: string
  years: string
  note: string
  person_id: string | null
}

const MAX_GREETING = 4 * 1024 ** 2
const MAX_DICTATE = 4 * 1024 ** 2
const HOUR = 3_600_000

export const greetingPath = (about: Pick<About, '_id' | 'greeting'>) => about.greeting?.path ?? `about_greeting/${about._id}`
export const aboutKey = (s: Core, about: Pick<About, '_id' | 'wrapped_key'>) => openKey(s.config.masterKey, about._id, about.wrapped_key)
/** The file goes from this computer and from the second copy. */
export const dropGreeting = async (s: Core, tx: ClientSession, about: About | null) => {
  if (about?.greeting) await s.db.erasures.updateOne({ _id: greetingPath(about) }, { $set: { _id: greetingPath(about) } }, { upsert: true, session: tx })
}
export const dictatePath = (id: string) => `notes/dictate_${id}`

const page = z.strictObject({
  shown: z.boolean(),
  items: z.array(z.strictObject({ kind: z.enum(ABOUT), text: z.string().trim().min(1).max(500), when: z.string().trim().max(60).default('') })).max(60),
})

const treeInput = z.strictObject({
  items: z.array(z.strictObject({
    id: z.string().min(1).max(80),
    role: z.enum(RELATIVE_ROLES),
    label: z.string().trim().max(60).default(''),
    name: z.string().trim().min(1).max(120),
    years: z.string().trim().max(60).default(''),
    note: z.string().trim().max(500).default(''),
    person_id: z.uuid().nullable().default(null),
  })).max(120),
})

async function ensureAbout(s: Member) {
  const me = s.auth.user._id
  const existing = await s.db.abouts.findOne({ _id: me })
  if (existing) return existing
  const wrapped_key = newKey(s.config.masterKey, me)
  const doc = { _id: me, shown: false, wrapped_key, sealed: seal(openKey(s.config.masterKey, me, wrapped_key), 'about', []), tree_sealed: null, greeting: null, updated_at: s.now() }
  await s.db.abouts.insertOne(doc)
  return doc
}

/** `forOthers`: nothing at all until the person has allowed it. */
export async function aboutOf(s: Core, userId: string, forOthers = false): Promise<AboutLine[]> {
  const about = await s.db.abouts.findOne({ _id: userId, ...(forOthers ? { shown: true } : {}) })
  return about ? (open(openKey(s.config.masterKey, userId, about.wrapped_key), 'about', about.sealed) as AboutLine[]) : []
}

/** Family tree entries for the owner, or for close people once `shown` is on. */
export async function treeOf(s: Core, userId: string, forOthers = false): Promise<Relative[]> {
  const about = await s.db.abouts.findOne({ _id: userId, ...(forOthers ? { shown: true } : {}) })
  return about?.tree_sealed ? (open(openKey(s.config.masterKey, userId, about.wrapped_key), 'tree', about.tree_sealed) as Relative[]) : []
}

/** Voice greeting metadata, if recorded (and shared when `forOthers`). */
export async function greetingOf(s: Core, userId: string, forOthers = false): Promise<{ duration_ms: number } | null> {
  const about = await s.db.abouts.findOne({ _id: userId, ...(forOthers ? { shown: true } : {}) })
  return about?.greeting ? { duration_ms: about.greeting.duration_ms } : null
}

export const aboutRoutes: Route[] = [
  {
    method: 'get', path: '/me/about', who: 'member',
    async run(s) {
      const me = s.auth.user._id
      return { shown: (await s.db.abouts.findOne({ _id: me }))?.shown ?? false, items: await aboutOf(s, me) }
    },
  },
  {
    method: 'put', path: '/me/about', who: 'member',
    async run(s) {
      const { shown, items } = page.parse(s.req.body)
      const me = s.auth.user._id
      await s.db.transaction(async (tx) => {
        const existing = await s.db.abouts.findOne({ _id: me }, { session: tx })
        // Keep the existing key when greeting or tree already uses it, so encrypted voice greeting stays readable.
        const wrapped_key = existing?.wrapped_key ?? newKey(s.config.masterKey, me)
        const sealed = seal(openKey(s.config.masterKey, me, wrapped_key), 'about', items)
        await s.db.abouts.updateOne(
          { _id: me },
          { $set: { shown, wrapped_key, sealed, updated_at: s.now() } },
          { upsert: true, session: tx },
        )
        await record(s.db, tx, { chain: userChain(me), type: 'AboutChanged', actor: { kind: 'user', id: me }, subject: { kind: 'user', id: me }, data: { shown }, at: s.now() })
      })
      return { shown, items }
    },
  },
  {
    method: 'get', path: '/me/tree', who: 'member',
    async run(s) {
      return { items: await treeOf(s, s.auth.user._id) }
    },
  },
  {
    method: 'put', path: '/me/tree', who: 'member',
    async run(s) {
      const { items } = treeInput.parse(s.req.body)
      const me = s.auth.user._id
      await s.db.transaction(async (tx) => {
        const existing = await s.db.abouts.findOne({ _id: me }, { session: tx })
        const wrapped_key = existing?.wrapped_key ?? newKey(s.config.masterKey, me)
        const key = openKey(s.config.masterKey, me, wrapped_key)
        const tree_sealed = seal(key, 'tree', items)
        if (existing) {
          await s.db.abouts.updateOne({ _id: me }, { $set: { tree_sealed, updated_at: s.now() } }, { session: tx })
        } else {
          await s.db.abouts.insertOne({ _id: me, shown: false, wrapped_key, sealed: seal(key, 'about', []), tree_sealed, greeting: null, updated_at: s.now() }, { session: tx })
        }
        await record(s.db, tx, { chain: userChain(me), type: 'AboutChanged', actor: { kind: 'user', id: me }, subject: { kind: 'user', id: me }, data: { tree: items.length }, at: s.now() })
      })
      return { items }
    },
  },
  {
    method: 'get', path: '/me/about/greeting/meta', who: 'member',
    async run(s) {
      return { greeting: await greetingOf(s, s.auth.user._id) }
    },
  },
  {
    method: 'post', path: '/me/about/greeting', who: 'member',
    async run(s) {
      const me = s.auth.user._id
      const { duration_ms } = z.object({ duration_ms: z.coerce.number().int().min(300).max(2 * 60_000) }).parse(s.req.query)
      const mime = z.enum(TYPES.audio).parse(s.req.headers['content-type'])
      const sound = await readBody(s.req, MAX_GREETING)
      checkSent(s.req, sound)
      if ((await s.storage.free()) - sound.length < s.config.minFreeBytes) throw new ApiError('quota_exceeded', 'There is no space left.')
      // A new name every time: the old file may be on its way to the second copy, or out of it.
      const path = `about_greeting/${newId(s.now().getTime())}`
      const file = await putFile(s.storage, aboutKey(s, await ensureAbout(s)), path, (async function* () { yield sound })())
      const greeting = { path, mime, duration_ms, size: file.size, sha256: file.sha256 }
      await s.db.transaction(async (tx) => {
        await dropGreeting(s, tx, await s.db.abouts.findOneAndUpdate({ _id: me }, { $set: { greeting, updated_at: s.now() } }, { returnDocument: 'before', session: tx }))
      })
      await removeErasedFiles(s)
      return { greeting: { duration_ms } }
    },
  },
  {
    method: 'delete', path: '/me/about/greeting', who: 'member',
    async run(s) {
      const me = s.auth.user._id
      await s.db.transaction(async (tx) => {
        await dropGreeting(s, tx, await s.db.abouts.findOneAndUpdate({ _id: me }, { $set: { greeting: null, updated_at: s.now() } }, { returnDocument: 'before', session: tx }))
      })
      await removeErasedFiles(s)
      return { greeting: null }
    },
  },
  {
    method: 'get', path: '/me/about/greeting', who: 'member',
    async run(s) {
      const me = s.auth.user._id
      const about = await s.db.abouts.findOne({ _id: me })
      if (!about?.greeting) throw new ApiError('not_found', 'Not found.')
      await sendRecording(s, aboutKey(s, about), greetingPath(about), about.greeting)
    },
  },
  {
    method: 'get', path: '/people/:person/about/greeting', who: 'member',
    async run(s) {
      const person = z.uuid().parse(s.req.params.person)
      const me = s.auth.user._id
      if (person !== me && !(await areClose(s, me, person))) throw new ApiError('not_found', 'Not found.')
      const about = await s.db.abouts.findOne({ _id: person, ...(person === me ? {} : { shown: true }) })
      if (!about?.greeting) throw new ApiError('not_found', 'Not found.')
      await sendRecording(s, aboutKey(s, about), greetingPath(about), about.greeting)
    },
  },
  {
    // Short voice-to-text dictation for "About me" lines and family tree notes. Stored temporarily and erased once transcribed.
    method: 'post', path: '/me/dictate', who: 'member',
    async run(s) {
      if (!s.config.assistant) throw new ApiError('not_found', 'The assistant is not available here.')
      const me = s.auth.user._id
      await limit(s, 'dictate', me, 120, 24 * HOUR)
      const mime = z.enum(TYPES.audio).parse(s.req.headers['content-type'])
      const sound = await readBody(s.req, MAX_DICTATE)
      checkSent(s.req, sound)
      if ((await s.storage.free()) - sound.length < s.config.minFreeBytes) throw new ApiError('quota_exceeded', 'There is no space left.')
      const _id = newId(s.now().getTime())
      const wrapped_key = newKey(s.config.masterKey, _id)
      const key = openKey(s.config.masterKey, _id, wrapped_key)
      await eraseLater(s, dictatePath(_id), HOUR)
      const file = await putFile(s.storage, key, dictatePath(_id), (async function* () { yield sound })())
      const language = s.auth.user.speech_language ?? s.auth.user.language
      await s.db.topics.insertOne({
        _id, owner_id: me, language, wrapped_key,
        sealed: seal(key, 'dictate', { ready: false, text: '', size: file.size, mime }),
        expires_at: new Date(s.now().getTime() + HOUR),
      })
      await plan(s, undefined, { _id, owner_id: me }, 'dictate', null, true)
      return { id: _id }
    },
  },
  {
    method: 'get', path: '/me/dictate/:id', who: 'member',
    async run(s) {
      const topic = await s.db.topics.findOne({ _id: String(s.req.params.id), owner_id: s.auth.user._id })
      if (!topic) throw new ApiError('not_found', 'Not found.')
      const data = open(openKey(s.config.masterKey, topic._id, topic.wrapped_key), 'dictate', topic.sealed) as { ready: boolean; text: string }
      return { ready: data.ready, text: data.text }
    },
  },
]
