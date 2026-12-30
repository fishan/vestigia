import type { ClientSession } from 'mongodb'
import { z } from 'zod'
import { plan } from './assistant.ts'
import { newId } from './crypto.ts'
import type { Collected } from './db.ts'
import { record, userChain } from './events.ts'
import { ApiError, type Core, type Member, type Route } from './http.ts'
import { checkSent, eraseLater, eraseNow, openMemory, readBody, showShared, TYPES, whenOf } from './memories.ts'
import { knock, tell, untell } from './news.ts'
import { together } from './circles.ts'
import { areClose, peopleOf, setAccess } from './people.ts'
import { newKey, openKey, putFile } from './vault.ts'

/**
 * Stories put together: "for the grandchildren", "our house". One rule for access: whoever a collection is open to hears the stories in it.
 * It is carried out by opening every story, so who may listen is still decided in one place, by the story itself.
 */
const MAX_COLLECTIONS = 100
const MAX_STORIES = 1000
const id = z.uuid()
const title = z.string().trim().min(1).max(100)
const description = z.string().trim().max(2000)
const missing = () => new ApiError('not_found', 'Not found.')

export const collectionNoteKey = (s: Core, collectionId: string, wrapped: string) => openKey(s.config.masterKey, `collection-note:${collectionId}`, wrapped)
export const collectionNotePath = (collectionId: string) => `notes/collection_${collectionId}`

async function own(s: Member) {
  const parsed = id.safeParse(s.req.params.id)
  const one = parsed.success && (await s.db.collections.findOne({ _id: parsed.data, owner_id: s.auth.user._id }))
  if (!one) throw missing()
  return one
}

/** The stories of a collection in the order in which they were added, without those deleted meanwhile. */
async function storiesOf(s: Member, c: Collected, listener = false) {
  const found = await s.db.memories.find({ _id: { $in: c.memory_ids }, owner_id: c.owner_id, status: 'saved', ...(listener ? { 'access.people.id': s.auth.user._id } : {}) }).toArray()
  return c.memory_ids.flatMap((x) => found.find((m) => m._id === x) ?? [])
}

async function showOwn(s: Member, c: Collected) {
  const [stories, people] = await Promise.all([storiesOf(s, c), peopleOf(s, c.owner_id)])
  return {
    id: c._id, title: c.title, description: c.description ?? '', description_pending: Boolean(c.description_voice), owner: null, stories: stories.map((m) => ({ id: m._id, title: m.title, recorded_at: m.recorded_at, when: whenOf(s, m), heard: true })),
    people: people.map((p) => ({ id: p.id, name: p.name, open: c.people.includes(p.id) })),
  }
}

async function list(s: Member) {
  const me = s.auth.user._id
  const [mine, shared, people] = await Promise.all([
    s.db.collections.find({ owner_id: me }).sort({ _id: 1 }).toArray(), s.db.collections.find({ people: me }).sort({ _id: -1 }).toArray(), peopleOf(s, me),
  ])
  const saved = new Set(await s.db.memories.distinct('_id', { _id: { $in: mine.flatMap((c) => c.memory_ids) }, status: 'saved' }))
  const theirs = await Promise.all(shared.map(async (c) => ({ c, stories: await storiesOf(s, c, true), owner: people.find((p) => p.id === c.owner_id) })))
  return {
    mine: mine.map((c) => ({ id: c._id, title: c.title, memories: c.memory_ids.filter((m) => saved.has(m)), people: people.filter((p) => c.people.includes(p.id)).map((p) => p.name) })),
    shared: theirs.flatMap(({ c, stories, owner }) => (owner ? [{ id: c._id, title: c.title, owner: { id: owner.id, name: owner.name }, stories: stories.length }] : [])),
  }
}

/** Closes stories to one person, except those that another open collection or a family conversation holds. */
async function closeTo(s: Member, tx: ClientSession, person: string, c: Collected, memories: string[]) {
  const others = await s.db.collections.find({ _id: { $ne: c._id }, owner_id: c.owner_id, people: person }, { session: tx }).toArray()
  // A reply in a family conversation stays open to those who take part in it.
  const replies = await s.db.memories.find({ _id: { $in: memories }, circle: { $exists: true } }, { projection: { circle: 1 }, session: tx }).toArray()
  for (const m of memories) {
    if (others.some((o) => o.memory_ids.includes(m)) || (await together(s, replies.find((r) => r._id === m)?.circle, c.owner_id, person, tx))) continue
    await setAccess(s, tx, m, person, false)
  }
}

const log = (s: Member, tx: ClientSession, type: string, c: Collected, data = {}) =>
  record(s.db, tx, { chain: userChain(c.owner_id), type, actor: { kind: 'user', id: c.owner_id }, subject: { kind: 'collection', id: c._id }, data, at: s.now() })

/** Changes the collection inside a transaction, so that nobody gets a story that is being taken out at the same moment. */
async function change(s: Member, update: object, then: (tx: ClientSession, before: Collected) => Promise<void>) {
  const { _id } = await own(s)
  return s.db.transaction(async (tx) => {
    const before = await s.db.collections.findOneAndUpdate({ _id, owner_id: s.auth.user._id }, update, { session: tx })
    if (!before) throw missing()
    await then(tx, before)
    return (await s.db.collections.findOne({ _id }, { session: tx }))!
  })
}

export const collectionRoutes: Route[] = [
  { method: 'get', path: '/collections', who: 'member', run: list },
  {
    method: 'post', path: '/collections', who: 'member',
    async run(s) {
      const body = z.strictObject({ title, memory: id.optional() }).parse(s.req.body)
      const owner_id = s.auth.user._id
      if ((await s.db.collections.countDocuments({ owner_id })) >= MAX_COLLECTIONS) throw new ApiError('too_many_requests', 'There are too many collections.')
      const memory = body.memory && (await openMemory(s, body.memory))
      const at = s.now()
      const one: Collected = { _id: newId(at.getTime()), owner_id, title: body.title, memory_ids: memory ? [memory._id] : [], people: [], created_at: at }
      await s.db.collections.insertOne(one)
      return showOwn(s, one)
    },
  },
  {
    method: 'get', path: '/collections/:id', who: 'member',
    async run(s) {
      const me = s.auth.user._id
      const parsed = id.safeParse(s.req.params.id)
      const c = parsed.success && (await s.db.collections.findOne({ _id: parsed.data, $or: [{ owner_id: me }, { people: me }] }))
      if (!c || (c.owner_id !== me && !(await areClose(s, me, c.owner_id)))) throw missing()
      if (c.owner_id === me) return showOwn(s, c)
      await untell(s, undefined, { to: me, subject: c._id })
      const stories = await showShared(s, await storiesOf(s, c, true))
      const owner = await s.db.users.findOne({ _id: c.owner_id }, { projection: { display_name: 1 } })
      return { id: c._id, title: c.title, description: c.description ?? '', description_pending: false, owner: { id: c.owner_id, name: owner!.display_name }, stories: stories.map((m) => ({ id: m.id, title: m.title, recorded_at: m.recorded_at, when: '', heard: m.heard })), people: [] }
    },
  },
  {
    method: 'patch', path: '/collections/:id', who: 'member',
    async run(s) {
      const body = z.strictObject({ title: title.optional(), description: description.optional() }).refine((x) => x.title !== undefined || x.description !== undefined).parse(s.req.body)
      return showOwn(s, await change(s, { $set: body }, async () => {}))
    },
  },
  {
    // A spoken description of a collection: transcribed by the assistant and appended or saved in place.
    method: 'post', path: '/collections/:id/description/voice', who: 'member',
    async run(s) {
      const c = await own(s)
      const mode = z.object({ mode: z.enum(['append', 'replace']).default('replace') }).parse(s.req.query).mode
      const mime = z.enum(TYPES.audio).parse(s.req.headers['content-type'])
      const sound = await readBody(s.req, 4 * 1024 ** 2)
      checkSent(s.req, sound)
      if ((await s.storage.free()) - sound.length < s.config.minFreeBytes) throw new ApiError('quota_exceeded', 'There is no space left.')
      const wrapped_key = c.description_voice?.wrapped_key ?? newKey(s.config.masterKey, `collection-note:${c._id}`)
      await eraseLater(s, collectionNotePath(c._id))
      const file = await putFile(s.storage, collectionNoteKey(s, c._id, wrapped_key), collectionNotePath(c._id), (async function* () { yield sound })())
      const updated = (await s.db.collections.findOneAndUpdate(
        { _id: c._id, owner_id: s.auth.user._id },
        { $set: { description_voice: s.config.assistant ? { wrapped_key, size: file.size, mime, mode } : null } },
        { returnDocument: 'after' },
      ))!
      if (s.config.assistant) await plan(s, undefined, { _id: c._id, owner_id: c.owner_id }, 'collection_note', null, true)
      return showOwn(s, updated)
    },
  },
  {
    // The stories stay with their author. Those who heard them only through this collection no longer do.
    method: 'delete', path: '/collections/:id', who: 'member',
    async run(s) {
      const c = await own(s)
      await s.db.transaction(async (tx) => {
        const gone = await s.db.collections.findOneAndDelete({ _id: c._id }, { session: tx })
        if (!gone) return
        await s.db.jobs.deleteMany({ memory_id: c._id, kind: 'collection_note' }, { session: tx })
        if (gone.description_voice) await eraseNow(s, tx, [collectionNotePath(c._id)])
        for (const person of gone.people) await closeTo(s, tx, person, gone, gone.memory_ids)
        await untell(s, tx, { subject: c._id })
        if (gone.people.length) await log(s, tx, 'CollectionUnshared', gone)
      })
    },
  },
  {
    method: 'put', path: '/collections/:id/memories/:memory', who: 'member',
    async run(s) {
      const memory = await openMemory(s, s.req.params.memory)
      const told: string[] = []
      const c = await change(s, { $addToSet: { memory_ids: memory._id } }, async (tx, before) => {
        told.length = 0
        if (before.memory_ids.length >= MAX_STORIES) throw new ApiError('too_many_requests', 'There are too many stories in this collection.')
        if (!before.memory_ids.includes(memory._id)) for (const person of before.people) if (await setAccess(s, tx, memory._id, person, true)) told.push(person)
      })
      for (const person of told) knock(s, person)
      return showOwn(s, c)
    },
  },
  {
    method: 'delete', path: '/collections/:id/memories/:memory', who: 'member',
    async run(s) {
      const memory = id.parse(s.req.params.memory)
      return showOwn(s, await change(s, { $pull: { memory_ids: memory } }, async (tx, before) => {
        if (before.memory_ids.includes(memory)) for (const person of before.people) await closeTo(s, tx, person, before, [memory])
      }))
    },
  },
  {
    method: 'put', path: '/collections/:id/people/:person', who: 'member',
    async run(s) {
      const person = id.parse(s.req.params.person)
      let news = false
      const c = await change(s, { $addToSet: { people: person } }, async (tx, before) => {
        if (!(await areClose(s, before.owner_id, person, tx))) throw missing()
        news = !before.people.includes(person)
        if (!news) return
        // One piece of news about the whole collection instead of one about every story.
        for (const m of before.memory_ids) await setAccess(s, tx, m, person, true, false)
        await tell(s, tx, person, 'collection', before.owner_id, before._id)
        await log(s, tx, 'CollectionShared', before, { person })
      })
      if (news) knock(s, person)
      return showOwn(s, c)
    },
  },
  {
    method: 'delete', path: '/collections/:id/people/:person', who: 'member',
    async run(s) {
      const person = id.parse(s.req.params.person)
      return showOwn(s, await change(s, { $pull: { people: person } }, async (tx, before) => {
        if (!before.people.includes(person)) return
        await closeTo(s, tx, person, before, before.memory_ids)
        await untell(s, tx, { to: person, subject: before._id })
        await log(s, tx, 'CollectionUnshared', before, { person })
      }))
    },
  },
]
