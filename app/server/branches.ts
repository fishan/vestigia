import { MongoServerError } from 'mongodb'
import { z } from 'zod'
import { keepFromAgents, readersOf } from './agents.ts'
import { branchOff, donationsOf, letOut, notMeantFor, takeBack, takeIn, withdrawDonations } from './assistant.ts'
import { together } from './circles.ts'
import { newId } from './crypto.ts'
import type { MediaFile, Memory } from './db.ts'
import { record, userChain } from './events.ts'
import { mustBeHere } from './farewell.ts'
import { ApiError, isConfirmed, limit, type Member, type Route } from './http.ts'
import { keyOf, letGo, openMemory, participantsOf, showOne } from './memories.ts'
import { areClose } from './people.ts'
import { keptElsewhere, lineOf, linesOf, partIn } from './recordings.ts'
import { newKey, openKey, seal } from './vault.ts'

/** Another story in which the same recording is. `starts`: it begins with this recording. The description is for the author alone, as everywhere. */
export type Also = { id: string; title: string; description?: string; recorded_at: Date; starts: boolean }

const MAX_LINKS = 100
/** In how many stories one recording may be. */
const MAX_PLACES = 100
/** Every change is written into the log of the person, which only grows. */
const often = (s: Member) => limit(s, 'threads', s.auth.user._id, 1000, 24 * 3_600_000)

/** The stories beside this one, as far as this person may hear them. Of the rest nothing is said, not even that they are there. */
async function openOf(s: Member, memory: Memory, ids: string[]): Promise<Memory[]> {
  if (!ids.length) return []
  const me = s.auth.user._id
  const mine = memory.owner_id === me
  const others = await s.db.memories.find({ _id: { $in: ids }, owner_id: memory.owner_id, status: 'saved', ...(mine ? {} : { 'access.people.id': me }) }).sort({ _id: 1 }).toArray()
  if (mine || !others.length || (await areClose(s, me, memory.owner_id))) return others
  const open = await Promise.all(others.map((m) => together(s, m.circle, me, memory.owner_id)))
  return others.filter((_, i) => open[i])
}

/** The stories that the author has linked with this one. */
export const linkedWith = async (s: Member, memory: Memory) => (await openOf(s, memory, memory.linked ?? [])).map((m) => ({ id: m._id, title: m.title, recorded_at: m.recorded_at }))

/** For every recording of a story: the other stories it is in. */
export async function alsoIn(s: Member, memory: Memory, line: MediaFile[]): Promise<Map<string, Also[]>> {
  const others = await openOf(s, memory, [...new Set(line.flatMap((f) => f.stories.map((x) => x.id)))].filter((x) => x !== memory._id))
  const lines = await linesOf(s, others.map((m) => m._id))
  return new Map(line.map((f) => [f._id, others.filter((m) => f.stories.some((x) => x.id === m._id)).map((m) => ({ id: m._id, title: m.title, ...(m.owner_id === s.auth.user._id ? { description: m.description } : {}), recorded_at: m.recorded_at, starts: lines.get(m._id)![0]?._id === f._id }))]))
}

/** A new story that begins with a recording of this one. Nothing is copied: the recording is in both from now on. */
async function branch(s: Member) {
  const body = z.strictObject({ client_id: z.uuid(), media: z.uuid() }).parse(s.req.body)
  const from = await openMemory(s, s.req.params.id)
  const file = await s.db.media.findOne({ _id: body.media, 'stories.id': from._id })
  if (!file) throw new ApiError('not_found', 'Not found.')
  const owner_id = from.owner_id
  await limit(s, 'memory-new', owner_id, 1000, 24 * 3_600_000)
  const at = s.now()
  const _id = newId(at.getTime())
  const wrapped_key = newKey(s.config.masterKey, _id)
  // Whoever could hear the answer goes on hearing it. Those known only from a family conversation hear what is in that conversation.
  const close = await Promise.all((from.access.people ?? []).map((p) => areClose(s, owner_id, p.id)))
  const people = (from.access.people ?? []).filter((_, i) => close[i]).map((p) => ({ id: p.id, at, heard_at: p.heard_at && p.heard_at > file.created_at ? p.heard_at : null }))
  const participants = participantsOf(s, from)
  const memory: Memory = {
    _id, owner_id, client_id: body.client_id, status: 'saved', title: '', description: '', language: from.language, access: { level: 'private', ...(people.length ? { people } : {}) }, wrapped_key, version: 1,
    // Others speak in the recording wherever it is, so it cannot be given to science from here either.
    ...(participants.length ? { participants_sealed: seal(openKey(s.config.masterKey, _id, wrapped_key), 'participants', participants) } : {}),
    recorded_at: file.created_at, created_at: at, updated_at: at, deleted_at: null,
  }
  try {
    await s.db.transaction(async (tx) => {
      await s.db.memories.insertOne(memory, { session: tx })
      const { matchedCount } = await s.db.media.updateOne({ _id: file._id, 'stories.id': from._id }, { $push: { stories: { id: _id, part: 1 } } }, { session: tx })
      if (!matchedCount) throw new ApiError('not_found', 'Not found.')
      await branchOff(s, tx, from, memory, file._id)
      await keepFromAgents(s, tx, memory, from)
      await record(s.db, tx, { chain: userChain(owner_id), type: 'MemoryCreated', actor: { kind: 'user', id: owner_id }, subject: { kind: 'memory', id: _id }, data: { from: from._id, sha256: file.sha256 }, at })
    })
  } catch (error) {
    const same = error instanceof MongoServerError && error.code === 11000 && (await s.db.memories.findOne({ owner_id, client_id: body.client_id, status: 'saved' }))
    if (!same) throw error
    return { memory: await showOne(s, same) }
  }
  return { memory: await showOne(s, memory) }
}

/** Two ready stories lead to each other. Neither is the main one, and who may hear them stays as it was. */
async function link(s: Member, on: boolean) {
  const memory = await openMemory(s, s.req.params.id)
  const other = await openMemory(s, s.req.params.memory)
  if (memory._id === other._id) throw new ApiError('invalid_request', 'A story cannot be linked with itself.')
  const both = [memory, other]
  if (both.every((m, i) => Boolean(m.linked?.includes(both[1 - i]!._id)) === on)) return { memory: await showOne(s, memory) }
  if (on && both.some((m) => (m.linked?.length ?? 0) >= MAX_LINKS)) throw new ApiError('too_many_links', 'This story is already linked with very many others.')
  await often(s)
  await s.db.transaction(async (tx) => {
    for (const [i, m] of both.entries()) {
      const to = { linked: both[1 - i]!._id }
      // The version stays: it guards the words of the story, and somebody may be writing them on the same page.
      const { matchedCount } = await s.db.memories.updateOne({ _id: m._id, status: 'saved' }, on ? { $addToSet: to } : { $pull: to }, { session: tx })
      if (!matchedCount) throw new ApiError('not_found', 'Not found.')
      await record(s.db, tx, { chain: userChain(m.owner_id), type: 'MemoryUpdated', actor: { kind: 'user', id: m.owner_id }, subject: { kind: 'memory', id: m._id }, data: { fields: ['linked'] }, at: s.now() })
    }
  })
  return { memory: await showOne(s, await openMemory(s, memory._id)) }
}

/** The recording and the two stories, all of them the author's own. */
async function places(s: Member) {
  const from = await openMemory(s, s.req.params.id)
  const to = await openMemory(s, s.req.params.memory)
  const file = await s.db.media.findOne({ _id: z.uuid().parse(s.req.params.media), 'stories.id': from._id })
  if (!file) throw new ApiError('not_found', 'Not found.')
  return { from, to, file, there: file.stories.some((x) => x.id === to._id) }
}
/** Who will hear and read the recording in the other story, and what that story will no longer be given for. Asked before, so that nothing opens unseen. */
async function foresee(s: Member) {
  const { from, to } = await places(s)
  const people = await s.db.users.find({ _id: { $in: (to.access.people ?? []).map((p) => p.id) } }, { projection: { display_name: 1 } }).toArray()
  const others = [from, to].some((m) => participantsOf(s, m).length)
  const withdrawn = others ? (await donated(s, to)) || (await donated(s, from)) : (await notMeantFor(s, from, to)).length > 0
  return { people: people.map((p) => p.display_name), ...(await readersOf(s, from, to)), withdrawn }
}
const donated = async (s: Member, m: Memory) => Object.values(await donationsOf(s, m)).some(Boolean)

/** A recording of one story takes its place at the end of another that is already there. It is in both from now on. */
async function place(s: Member) {
  const { from, to, file, there } = await places(s)
  if (there) return { memory: await showOne(s, to) }
  const { owner_id } = to
  // The same as for opening a story to an AI or making a link: whoever picks up an open telephone must not do it.
  const readers = await readersOf(s, from, to)
  if ((readers.agents.length || readers.links) && !isConfirmed(s)) throw new ApiError('confirmation_required', 'Please confirm that it is you.')
  if (file.stories.length >= MAX_PLACES) throw new ApiError('too_many_links', 'This recording is already in very many stories.')
  await often(s)
  await s.db.transaction(async (tx) => {
    const now = await s.db.memories.findOne({ _id: to._id, status: 'saved' }, { session: tx })
    if (!now) throw new ApiError('not_found', 'Not found.')
    // Those who speak in the recording besides the author are named in this story too, so it can no longer be given to science.
    const here = participantsOf(s, now)
    const more = participantsOf(s, from).filter((p) => !here.some((x) => (p.person_id ? x.person_id === p.person_id : p.relative_id ? x.relative_id === p.relative_id : x.name === p.name)))
    const participants = [...here, ...more].slice(0, 30)
    const line = await lineOf(s, to._id, tx)
    const { matchedCount } = await s.db.media.updateOne(
      { _id: file._id, $and: [{ 'stories.id': from._id }, { 'stories.id': { $ne: to._id } }] },
      { $push: { stories: { id: to._id, part: Math.max(0, ...line.map((f) => partIn(f, to._id))) + 1 } } }, { session: tx },
    )
    if (!matchedCount) throw new ApiError('not_found', 'Not found.')
    await s.db.memories.updateOne({ _id: to._id }, { $set: { updated_at: s.now(), ...(more.length ? { participants_sealed: seal(keyOf(s, to), 'participants', participants) } : {}) }, $inc: { version: 1 } }, { session: tx })
    const notMeant = await notMeantFor(s, from, to, tx)
    if (notMeant.length) await takeBack(s, tx, to, notMeant)
    if (participants.length) await withdrawDonations(s, tx, to)
    await takeIn(s, tx, now, file)
    await record(s.db, tx, { chain: userChain(owner_id), type: 'MemoryExtended', actor: { kind: 'user', id: owner_id }, subject: { kind: 'memory', id: to._id }, data: { from: from._id, sha256: file.sha256 }, at: s.now() })
  })
  return { memory: await showOne(s, await openMemory(s, to._id)) }
}

/** Takes a recording out of one story. It must stay in another: this is not a way to erase a voice. */
async function takeOut(s: Member) {
  const memory = await openMemory(s, s.req.params.id)
  await mustBeHere(s)
  const media = z.uuid().parse(s.req.params.media)
  const { owner_id } = memory
  await often(s)
  await s.db.transaction(async (tx) => {
    const line = await lineOf(s, memory._id, tx)
    const file = line.find((f) => f._id === media)
    if (!file) throw new ApiError('not_found', 'Not found.')
    // A deleted story will be erased, so a recording that is only there would be lost with it.
    if (line.length < 2 || !(await keptElsewhere(s, [file], memory._id, tx)).get(media)!.length) throw new ApiError('invalid_request', 'This recording is nowhere else.')
    await letGo(s, tx, file, memory._id)
    await letOut(s, tx, memory, media)
    await s.db.memories.updateOne({ _id: memory._id }, { $set: { updated_at: s.now() }, $inc: { version: 1 } }, { session: tx })
    await record(s.db, tx, { chain: userChain(owner_id), type: 'MemoryUpdated', actor: { kind: 'user', id: owner_id }, subject: { kind: 'memory', id: memory._id }, data: { fields: ['recordings'], sha256: file.sha256 }, at: s.now() })
  })
  return { memory: await showOne(s, await openMemory(s, memory._id)) }
}

export const branchRoutes: Route[] = [
  { method: 'get', path: '/memories/:id/media/:media/stories/:memory', who: 'member', run: foresee },
  { method: 'put', path: '/memories/:id/media/:media/stories/:memory', who: 'member', run: place },
  { method: 'delete', path: '/memories/:id/media/:media', who: 'member', run: takeOut },
  { method: 'post', path: '/memories/:id/branches', who: 'member', run: branch },
  { method: 'put', path: '/memories/:id/links/:memory', who: 'member', run: (s) => link(s, true) },
  { method: 'delete', path: '/memories/:id/links/:memory', who: 'member', run: (s) => link(s, false) },
]
