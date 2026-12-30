import { createHash } from 'node:crypto'
import { pipeline } from 'node:stream/promises'
import type { Request } from 'express'
import { MongoServerError, type ClientSession } from 'mongodb'
import { z } from 'zod'
import { afterRecording, allowListening, answerQuestion, beginTalk, followRecording, plan, textsOf, withdrawDonations, type Opening } from './assistant.ts'
import { circleFor, circlesOf, enterCircle, together } from './circles.ts'
import { newId, sha256 } from './crypto.ts'
import { SPEECH } from './ai/speech.ts'
import { SIGNS, type MediaFile, type Memory, type Upload } from './db.ts'
import { record, userChain } from './events.ts'
import { countDropped, countUse, sentToday } from './fair.ts'
import { mustBeHere } from './farewell.ts'
import { ApiError, limit, type Core, type Member, type Route, type Services } from './http.ts'
import { knock, tell, untell } from './news.ts'
import { answerAsk, areClose, dropAnswered } from './people.ts'
import { getFile, newKey, open, openKey, putFile, seal } from './vault.ts'

const HOUR = 3_600_000
export const RESTORE_MS = 14 * 24 * HOUR
/** A story with no news for this long is finished by the server from what has arrived. */
const ABANDONED_MS = 24 * HOUR
const CLOSING_MS = HOUR / 4
const MAX_PART = 8 * 1024 ** 2
const MAX_PARTS = 5000
// The type is chosen from this list and never taken from the file, so a file cannot pretend to be a web page.
export const TYPES = { audio: ['audio/webm', 'audio/mp4', 'audio/ogg'], video: ['video/webm', 'video/mp4'] } as const
export const EXTENSIONS: Record<string, string> = { webm: 'webm', mp4: 'mp4', ogg: 'ogg' }

const id = z.uuid()
const title = z.string().trim().max(200)
const missing = () => new ApiError('not_found', 'Not found.')
export const originalPath = (m: { _id: string; memory_id: string }) => `memories/${m.memory_id}/original/${m._id}`
export const listeningPath = (m: { _id: string; memory_id: string }) => `memories/${m.memory_id}/listening/${m._id}`
export const partPath = (u: Pick<Upload, '_id'>, n: number, hash: string) => `uploads/${u._id}/${n}-${hash}`
const uniqueViolation = (error: unknown) => error instanceof MongoServerError && error.code === 11000

/** Everything about a memory except listening to it belongs to its owner alone. */
export async function openMemory(s: Member, memoryId: unknown, statuses: Memory['status'][] = ['saved']) {
  const parsed = id.safeParse(memoryId)
  const memory = parsed.success && (await s.db.memories.findOne({ _id: parsed.data, owner_id: s.auth.user._id, status: { $in: statuses } }))
  if (!memory) throw missing()
  return memory
}

/** The only place that decides who may listen: the owner, and those the owner has opened the memory to, while they are close or take part in the same family conversation. */
async function openToHear(s: Member, memoryId: unknown, statuses: Memory['status'][] = ['saved']) {
  const me = s.auth.user._id
  const parsed = id.safeParse(memoryId)
  const memory = parsed.success && (await s.db.memories.findOne({ _id: parsed.data, $or: [{ owner_id: me, status: { $in: statuses } }, { 'access.people.id': me, status: 'saved' }] }))
  if (!memory || (memory.owner_id !== me && !(await areClose(s, me, memory.owner_id)) && !(await together(s, memory.circle, me, memory.owner_id)))) throw missing()
  return memory
}

export type Participant = { name: string; person_id: string | null; relative_id: string | null }
const participantInput = z.strictObject({
  name: z.string().trim().min(1).max(120),
  person_id: z.uuid().nullable().default(null),
  relative_id: z.string().min(1).max(80).nullable().default(null),
})

/** Other people who spoke in this recording, encrypted with the memory's key. */
export const participantsOf = (s: Core, m: Memory): Participant[] =>
  m.participants_sealed ? (open(keyOf(s, m), 'participants', m.participants_sealed) as Participant[]) : []

/** What a listener sees. Descriptions and facts stay with the owner. */
export async function showShared(s: Member, list: Memory[]) {
  const owners = await s.db.users.find({ _id: { $in: list.map((m) => m.owner_id) } }, { projection: { display_name: 1 } }).toArray()
  const media = await s.db.media.find({ memory_id: { $in: list.map((m) => m._id) } }).sort({ part: 1, _id: 1 }).toArray()
  return list.map((m) => {
    const owned = media.filter((f) => f.memory_id === m._id)
    const { id: memoryId, title, recorded_at, language, media: files, status, version, participants } = show(s, m, owned)
    const masked = files.map((f, i) => (owned[i]!.question_voice?.from === s.auth.user._id ? f : { ...f, question_voice: null }))
    const access = m.access.people?.find((p) => p.id === s.auth.user._id)
    const participated = participants.some((p) => p.person_id === s.auth.user._id)
    return {
      id: memoryId, status, version, title, recorded_at, updated_at: m.updated_at, language, media: masked,
      participants: participants.map((p) => ({ name: p.name })), participated,
      owner: { id: m.owner_id, name: owners.find((o) => o._id === m.owner_id)?.display_name ?? '' },
      heard: Boolean(access?.heard_at), heard_at: access?.heard_at ?? null, sign: access?.sign ?? null,
    }
  })
}

/** Which question a recording answers. */
export const questionOf = (s: Core, m: Memory, f: MediaFile) => (f.question_sealed ? open(keyOf(s, m), f._id, f.question_sealed) as string : null)

/** Who asked it: the name stands before the question. The assistant has no name. */
const askedBy = (f: MediaFile, question: string | null) => {
  if (!question) return null
  if (f.ask || f.question_voice) return question.match(/^([^:?\n]{1,80}): /)?.[1] ?? null
  // Older recordings created before `ask` was stored on media still keep `Name: question` in `question_sealed`.
  return question.match(/^([^\s:?!.,;«»"()]{1,40}(?:\s+[^\s:?!.,;«»"()]{1,40}){0,2}): /)?.[1] ?? null
}

/** The copy for listening, if it is ready. */
export const listeningOf = (f: MediaFile) => (f.listening ? { duration_ms: f.listening.duration_ms, pauses: f.listening.pauses } : null)

/** When it happened, in the words of the author. */
export const whenOf = (s: Core, m: Memory) => (m.when_sealed ? open(keyOf(s, m), 'when', m.when_sealed) as string : '')

const show = (s: Core, m: Memory, media: MediaFile[]) => ({
  id: m._id,
  status: m.status,
  title: m.title,
  description: m.description,
  description_pending: Boolean(m.description_voice),
  when: whenOf(s, m),
  participants: participantsOf(s, m),
  circle: m.circle ?? null,
  language: m.language,
  access: { level: m.access.people?.length ? 'selected' : 'private', people: m.access.people?.length ?? 0, signs: m.access.people?.flatMap((p) => p.sign ?? []) ?? [] },
  version: m.version,
  recorded_at: m.recorded_at,
  deleted_at: m.deleted_at,
  erased_after: m.deleted_at && new Date(m.deleted_at.getTime() + RESTORE_MS),
  media: media.map((f) => ({ question_by: askedBy(f, questionOf(s, m, f)), id: f._id, kind: f.kind, mime: f.mime, size: f.size, duration_ms: f.duration_ms, sha256: f.sha256, question: questionOf(s, m, f), question_voice: f.question_voice?.ask ?? null, listening: listeningOf(f) })),
})
const showOne = async (s: Services, m: Memory) => show(s, m, await s.db.media.find({ memory_id: m._id }).sort({ part: 1, _id: 1 }).toArray())

export const keyOf = (s: Core, m: Memory) => openKey(s.config.masterKey, m._id, m.wrapped_key)
export const memoryNotePath = (memoryId: string) => `notes/memory_${memoryId}`

/** A dictated note is a file only until it has become text. If that never happens, the file goes all the same. */
export const NOTE_MS = 3 * 24 * HOUR
export const eraseLater = (s: Core, path: string, ms = NOTE_MS) => s.db.erasures.updateOne({ _id: path }, { $set: { after: new Date(s.now().getTime() + ms) } }, { upsert: true })
export const eraseNow = (s: Core, tx: ClientSession | undefined, paths: string[]) =>
  paths.length ? s.db.erasures.bulkWrite(paths.map((_id) => ({ updateOne: { filter: { _id }, update: { $unset: { after: true as const } }, upsert: true } })), { session: tx }) : undefined


/** The header holds the SHA-256 of the body, so damage on the way is noticed at once. */
export function checkSent(req: Request, body: Buffer) {
  if (!body.length) throw new ApiError('invalid_request', 'This part is empty.')
  const hash = createHash('sha256').update(body).digest('hex')
  if (hash !== req.headers['x-part-sha256']) throw new ApiError('hash_mismatch', 'The part was damaged on the way. Please send it again.')
  return hash
}

export async function readBody(req: Request, max: number) {
  const pieces: Buffer[] = []
  let size = 0
  try {
    for await (const piece of req as AsyncIterable<Buffer>) {
      size += piece.length
      if (size > max) break
      pieces.push(piece)
    }
  } catch {
    throw new ApiError('invalid_request', 'The connection was lost.')
  }
  if (size > max) throw new ApiError('invalid_request', 'This part is too large.')
  return Buffer.concat(pieces)
}

/** Any part of a recording can be asked for, so playback can begin anywhere. With a `name` it is saved as a file. */
export async function sendRecording(s: Member, key: Buffer, path: string, file: { mime: string; size: number }, name?: string) {
  const { res } = s
  res.set({
    'Content-Type': file.mime, 'Accept-Ranges': 'bytes', 'Cache-Control': 'private, no-store',
    'Content-Security-Policy': "default-src 'none'; media-src 'self'; sandbox", 'Cross-Origin-Resource-Policy': 'same-origin',
    'Content-Disposition': name ? `attachment; filename="${name}"` : 'inline',
  })
  const range = s.req.range(file.size, { combine: true })
  if (range === -1) {
    res.status(416).set('Content-Range', `bytes */${file.size}`).end()
    return
  }
  const one = Array.isArray(range) && range.type === 'bytes' && range.length === 1 ? range[0]! : null
  const { start, end } = one ?? { start: 0, end: file.size - 1 }
  if (one) res.status(206).set('Content-Range', `bytes ${start}-${end}/${file.size}`)
  res.set('Content-Length', String(end - start + 1))
  try {
    await pipeline(getFile(s.storage, key, path, file.size, start, end), res)
  } catch (error) {
    // People close the player all the time; anything else is worth knowing about.
    if ((error as NodeJS.ErrnoException).code !== 'ERR_STREAM_PREMATURE_CLOSE') console.error('A recording could not be read:', error instanceof Error ? error.message : 'unknown error')
    res.destroy()
  }
}

async function ownUpload(s: Member) {
  const parsed = id.safeParse(s.req.params.id)
  const upload = parsed.success && (await s.db.uploads.findOne({ _id: parsed.data, owner_id: s.auth.user._id }))
  return upload || null
}

/**
 * Puts the parts together into the original and only then lets go of them.
 * Can be repeated after any failure: nothing is removed before the original is written and checked.
 */
export async function finishUpload(s: Services, uploadId: string, expected?: { parts: number; duration_ms: number | null }): Promise<Memory | null> {
  const now = s.now()
  const upload = await s.db.uploads.findOneAndUpdate(
    { _id: uploadId, $or: [{ closing_at: null }, { closing_at: { $lt: new Date(now.getTime() - CLOSING_MS) } }] },
    { $set: { closing_at: now } },
    { returnDocument: 'after' },
  )
  if (!upload) return null
  const reopen = () => s.db.uploads.updateOne({ _id: uploadId, closing_at: now }, { $set: { closing_at: null } })
  try {
    const parts = [...upload.parts].sort((a, b) => a.n - b.n)
    // A recording cannot be played past a gap, so only the parts before the first gap are taken.
    const whole = parts.filter((p, i) => p.n === i + 1)
    if (expected ? whole.length !== expected.parts : whole.length === 0) {
      throw new ApiError('parts_missing', 'Not all parts have arrived yet.')
    }
    const memory = (await s.db.memories.findOne({ _id: upload.memory_id }))!
    const secret = keyOf(s, memory)
    const media: MediaFile = {
      _id: upload._id, client_id: upload.client_id, question_sealed: null, memory_id: memory._id, owner_id: upload.owner_id, role: 'original', part: 1, kind: upload.kind, mime: upload.mime,
      size: 0, duration_ms: expected?.duration_ms ?? null, sha256: '', derived_from: null, copies: [], storage_version: 1, created_at: now,
    }
    const path = originalPath(media)
    async function* pieces() {
      for (const p of whole) yield* getFile(s.storage, secret, partPath(upload!, p.n, p.sha256), p.size)
    }
    Object.assign(media, await putFile(s.storage, secret, path, pieces()))
    const check = createHash('sha256')
    for await (const piece of getFile(s.storage, secret, path, media.size)) check.update(piece)
    if (check.digest('hex') !== media.sha256) throw new Error('The stored original differs from what was received')
    media.copies = [{ provider: s.storage.name, path, checked_at: s.now(), ok: true }]

    let knockFor: string[] = []
    const saved = await s.db.transaction(async (tx) => {
      const { deletedCount } = await s.db.uploads.deleteOne({ _id: uploadId, closing_at: now }, { session: tx })
      if (!deletedCount) throw new Error('Another process is finishing this recording')
      const others = await s.db.media.countDocuments({ memory_id: memory._id }, { session: tx })
      media.part = others + 1
      const own = upload.question_id ? await answerQuestion(s, tx, memory, upload.question_id) : null
      const ask = upload.question_id && !own ? await answerAsk(s, tx, memory, upload.question_id) : null
      const question = own ?? ask?.text
      if (question) media.question_sealed = seal(secret, media._id, question)
      if (ask) media.ask = upload.question_id!
      if (ask?.voice) media.question_voice = ask.voice
      const talk = upload.talk ? (open(secret, `talk:${upload._id}`, upload.talk) as Opening) : null
      if (!question && talk?.opening) media.question_sealed = seal(secret, media._id, talk.opening)
      await s.db.media.insertOne(media, { session: tx })
      if (talk) await beginTalk(s, tx, memory)
      await afterRecording(s, tx, memory, media)
      // Parts that arrived after a gap are not used, so they do not take up the person's space.
      const unused = parts.reduce((sum, p) => sum + p.size, 0) - media.size
      if (unused) await s.db.users.updateOne({ _id: upload.owner_id }, { $inc: { used_bytes: -unused } }, { session: tx })
      await record(s.db, tx, { chain: userChain(upload.owner_id), type: others ? 'MemoryExtended' : 'MemoryCreated', actor: { kind: expected ? 'user' : 'system', id: expected ? upload.owner_id : null }, subject: { kind: 'memory', id: memory._id }, data: { kind: media.kind, sha256: media.sha256 }, at: s.now() })
      const done = await s.db.memories.findOneAndUpdate({ _id: memory._id, status: { $ne: 'deleted' } }, { $set: { status: 'saved', updated_at: s.now(), ...(talk?.title && !memory.title ? { title: talk.title } : {}) } }, { returnDocument: 'after', session: tx })
      knockFor = done?.circle && !others ? await enterCircle(s, tx, done) : []
      return done && s.db.memories.findOne({ _id: done._id }, { session: tx })
    })
    for (const person of knockFor) knock(s, person)
    await s.storage.remove(`uploads/${uploadId}`).catch((e) => console.error('Leftover parts were not removed:', e instanceof Error ? e.message : ''))
    return saved
  } catch (error) {
    await reopen()
    // The memory was erased meanwhile; what has just been written must not stay behind.
    if (!(await s.db.memories.countDocuments({ _id: upload.memory_id }))) await s.storage.remove(`memories/${upload.memory_id}`)
    throw error
  }
}

/** Destroys the key first: from that moment the files cannot be read, even if removing them fails. */
export async function eraseMemory(s: Services, memory: Memory) {
  await s.db.transaction(async (tx) => {
    const files = await s.db.media.find({ memory_id: memory._id }, { session: tx }).toArray()
    const uploads = await s.db.uploads.find({ memory_id: memory._id }, { session: tx }).toArray()
    const size = [...files, ...uploads.flatMap((u) => u.parts)].reduce((sum, f) => sum + f.size, 0)
    const { deletedCount } = await s.db.memories.deleteOne({ _id: memory._id }, { session: tx })
    if (!deletedCount) return
    await s.db.media.deleteMany({ memory_id: memory._id }, { session: tx })
    await s.db.uploads.deleteMany({ memory_id: memory._id }, { session: tx })
    await s.db.transcripts.deleteMany({ memory_id: memory._id }, { session: tx })
    await s.db.hearings.deleteMany({ memory_id: memory._id }, { session: tx })
    await s.db.consents.deleteMany({ memory_id: memory._id }, { session: tx })
    await s.db.jobs.deleteMany({ memory_id: memory._id }, { session: tx })
    await s.db.insights.deleteOne({ _id: memory._id }, { session: tx })
    await dropAnswered(s, tx, memory._id)
    await s.db.collections.updateMany({ owner_id: memory.owner_id, memory_ids: memory._id }, { $pull: { memory_ids: memory._id } }, { session: tx })
    await s.db.asks.updateMany({ about: memory._id }, { $set: { about: null } }, { session: tx })
    await s.db.users.updateOne({ _id: memory.owner_id }, { $inc: { used_bytes: -size } }, { session: tx })
    if (memory.status !== 'draft') await record(s.db, tx, { chain: userChain(memory.owner_id), type: 'MemoryErased', actor: { kind: 'system', id: null }, subject: { kind: 'memory', id: memory._id }, at: s.now() })
    for (const u of uploads) await s.db.erasures.insertOne({ _id: `uploads/${u._id}` }, { session: tx })
    await s.db.erasures.insertOne({ _id: `memories/${memory._id}` }, { session: tx })
    if (memory.description_voice) await eraseNow(s, tx, [memoryNotePath(memory._id)])
  })
}

/** An answer of which nothing usable has arrived. The memory itself stays. */
async function dropUpload(s: Services, upload: Upload) {
  await s.db.transaction(async (tx) => {
    const { deletedCount } = await s.db.uploads.deleteOne({ _id: upload._id }, { session: tx })
    if (!deletedCount) return
    await s.db.users.updateOne({ _id: upload.owner_id }, { $inc: { used_bytes: -upload.parts.reduce((sum, p) => sum + p.size, 0) } }, { session: tx })
    await s.db.hearings.deleteOne({ _id: upload._id }, { session: tx })
    await s.db.erasures.insertOne({ _id: `uploads/${upload._id}` }, { session: tx })
  })
}

/** What server/copies.ts sends to the second place. */
const COPIED = /^(memories|asks|about_greeting)\//

/** The note was never turned into text. The page must not wait for it forever. */
async function stopWaiting(s: Services, path: string) {
  const [, kind, one] = path.match(/^notes\/(memory|collection)_(.+)$/) ?? []
  if (kind === 'memory') await s.db.memories.updateOne({ _id: one! }, { $set: { description_voice: null } })
  if (kind === 'collection') await s.db.collections.updateOne({ _id: one! }, { $set: { description_voice: null } })
  const [, bond, person] = path.match(/^notes\/([\w-]+)\/([\w-]+)$/) ?? []
  if (bond) await s.db.bonds.updateOne({ _id: bond.replace('_', ':'), [`notes.${person}`]: { $exists: true } }, { $set: { [`notes.${person}.pending`]: false, [`notes.${person}.voice`]: null } })
}

/** Removes files that no longer have a key. The list is kept until each one is really gone. */
export async function removeErasedFiles(s: Services) {
  for await (const { _id: path, after } of s.db.erasures.find({ here: { $ne: true }, $or: [{ after: { $exists: false } }, { after: { $lte: s.now() } }] })) {
    try {
      if (after) await stopWaiting(s, path)
      await s.storage.remove(path)
      // The second copy goes next; server/copies.ts takes care of it. Parts of unfinished recordings and documents of keepers are only here.
      if (s.config.secondCopy && COPIED.test(path)) await s.db.erasures.updateOne({ _id: path }, { $set: { here: true } })
      else await s.db.erasures.deleteOne({ _id: path })
    } catch (error) {
      console.error('An erased file was not removed yet:', error instanceof Error ? error.message : 'unknown error')
    }
  }
}

/** Regular work: saves unfinished stories, and erases what was deleted two weeks ago. */
export async function tidyUp(s: Services) {
  const now = s.now().getTime()
  for (const u of await s.db.uploads.find({ updated_at: { $lt: new Date(now - ABANDONED_MS) } }).toArray()) {
    const memory = await s.db.memories.findOne({ _id: u.memory_id })
    try {
      if (u.parts.some((p) => p.n === 1)) await finishUpload(s, u._id)
      else if (memory?.status === 'draft') await eraseMemory(s, memory)
      else await dropUpload(s, u)
    } catch (error) {
      console.error('An unfinished recording could not be saved:', error instanceof Error ? error.message : 'unknown error')
    }
  }
  const empty = await s.db.memories.find({ status: 'draft', created_at: { $lt: new Date(now - ABANDONED_MS) } }).toArray()
  for (const m of empty) if (!(await s.db.uploads.countDocuments({ memory_id: m._id }))) await eraseMemory(s, m)
  for (const m of await s.db.memories.find({ status: 'deleted', deleted_at: { $lt: new Date(now - RESTORE_MS) } }).toArray()) await eraseMemory(s, m)
  await removeErasedFiles(s)
}

async function changeStatus(s: Member, memory: Memory, to: 'saved' | 'deleted') {
  const userId = s.auth.user._id
  const at = s.now()
  const changed = await s.db.transaction(async (tx) => {
    const m = await s.db.memories.findOneAndUpdate(
      { _id: memory._id, status: memory.status },
      { $set: { status: to, deleted_at: to === 'deleted' ? at : null, updated_at: at }, $inc: { version: 1 } },
      { returnDocument: 'after', session: tx },
    )
    if (m) await countDropped(s, tx, m, to === 'deleted' ? at : memory.deleted_at ?? at, to === 'saved')
    if (m) await record(s.db, tx, { chain: userChain(userId), type: to === 'deleted' ? 'MemoryDeleted' : 'MemoryRestored', actor: { kind: 'user', id: userId }, subject: { kind: 'memory', id: m._id }, at })
    return m
  })
  if (!changed) throw missing()
  return showOne(s, changed)
}

export const memoryRoutes: Route[] = [
  {
    // `client_id` is made on the device, so a repeated request after a lost answer does not create a second memory.
    method: 'post', path: '/memories', who: 'member',
    async run(s) {
      const body = z.object({ client_id: id, language: z.enum(SPEECH), recorded_at: z.coerce.date(), title: title.default(''), circle: id.optional() }).parse(s.req.body)
      const at = s.now()
      const owner_id = s.auth.user._id
      const _id = newId(at.getTime())
      // A reply in a family conversation is a story like any other, named after its subject.
      const reply = body.circle ? await circleFor(s, body.circle) : null
      const memory: Memory = {
        _id, owner_id, client_id: body.client_id, status: 'draft', title: body.title || (reply?.title ?? ''), ...(reply ? { circle: reply.circle } : {}), description: '', language: body.language,
        access: { level: 'private' }, wrapped_key: newKey(s.config.masterKey, _id), version: 1,
        recorded_at: body.recorded_at < at ? body.recorded_at : at, created_at: at, updated_at: at, deleted_at: null,
      }
      try {
        await s.db.memories.insertOne(memory)
      } catch (error) {
        const same = uniqueViolation(error) && (await s.db.memories.findOne({ owner_id, client_id: body.client_id }))
        if (!same) throw error
        return { memory: await showOne(s, same) }
      }
      return { memory: show(s, memory, []) }
    },
  },
  {
    method: 'get', path: '/memories', who: 'member',
    async run(s) {
      const q = z.object({ limit: z.coerce.number().int().min(1).max(100).default(30), cursor: id.optional(), deleted: z.literal('true').optional(), shared: z.literal('true').optional() }).parse(s.req.query)
      const me = s.auth.user._id
      const list = await s.db.memories
        .find({ ...(q.shared ? { 'access.people.id': me, status: 'saved' as const, circle: { $nin: await circlesOf(s, me) } } : { owner_id: me, status: q.deleted ? 'deleted' as const : 'saved' as const }), ...(q.cursor ? { _id: { $lt: q.cursor } } : {}) })
        .sort({ _id: -1 }).limit(q.limit + 1).toArray()
      const items = list.slice(0, q.limit)
      if (q.shared) return { items: await showShared(s, items), next_cursor: list.length > q.limit ? items.at(-1)!._id : null }
      const media = await s.db.media.find({ memory_id: { $in: items.map((m) => m._id) } }).sort({ part: 1, _id: 1 }).toArray()
      return { items: items.map((m) => show(s, m, media.filter((f) => f.memory_id === m._id))), next_cursor: list.length > q.limit ? items.at(-1)!._id : null }
    },
  },
  {
    method: 'get', path: '/memories/:id', who: 'member',
    async run(s) {
      const memory = await openToHear(s, s.req.params.id, ['saved', 'deleted'])
      if (memory.owner_id === s.auth.user._id) return { memory: await showOne(s, memory) }
      const [[shared], words] = await Promise.all([showShared(s, [memory]), textsOf(s, memory)])
      return { memory: { ...shared!, media: shared!.media.map((f) => ({ ...f, words: words.get(f.id) ?? null })) } }
    },
  },
  {
    method: 'patch', path: '/memories/:id', who: 'member',
    async run(s) {
      const { version, when, participants, ...rest } = z.strictObject({
        version: z.number().int(),
        title: title.optional(),
        description: z.string().trim().max(5000).optional(),
        when: z.string().trim().max(60).optional(),
        participants: z.array(participantInput).max(30).optional(),
      }).parse(s.req.body)
      const memory = await openMemory(s, s.req.params.id)
      const key = keyOf(s, memory)
      const change = {
        ...rest,
        ...(when === undefined ? {} : { when_sealed: when ? seal(key, 'when', when) : null }),
        ...(participants === undefined ? {} : { participants_sealed: participants.length ? seal(key, 'participants', participants) : null }),
      }
      const { _id: userId } = s.auth.user
      const updated = await s.db.transaction(async (tx) => {
        const m = await s.db.memories.findOneAndUpdate({ _id: memory._id, status: 'saved', version }, { $set: { ...change, updated_at: s.now() }, $inc: { version: 1 } }, { returnDocument: 'after', session: tx })
        if (!m) throw new ApiError('version_conflict', 'This memory was changed on another device. Please reload it.')
        const fields = [...Object.keys(rest), ...(when === undefined ? [] : ['when']), ...(participants === undefined ? [] : ['participants'])].sort()
        if (participants?.length) await withdrawDonations(s, tx, m)
        await record(s.db, tx, { chain: userChain(userId), type: 'MemoryUpdated', actor: { kind: 'user', id: userId }, subject: { kind: 'memory', id: m._id }, data: { fields }, at: s.now() })
        return m
      })
      return { memory: await showOne(s, updated) }
    },
  },
  {
    // A spoken description of a story: transcribed by the assistant and either appended or replacing the current text.
    method: 'post', path: '/memories/:id/description/voice', who: 'member',
    async run(s) {
      const memory = await openMemory(s, s.req.params.id)
      const mode = z.object({ mode: z.enum(['append', 'replace']).default('replace') }).parse(s.req.query).mode
      const mime = z.enum(TYPES.audio).parse(s.req.headers['content-type'])
      const sound = await readBody(s.req, 4 * 1024 ** 2)
      checkSent(s.req, sound)
      if ((await s.storage.free()) - sound.length < s.config.minFreeBytes) throw new ApiError('quota_exceeded', 'There is no space left.')
      await eraseLater(s, memoryNotePath(memory._id))
      const file = await putFile(s.storage, keyOf(s, memory), memoryNotePath(memory._id), (async function* () { yield sound })())
      const updated = (await s.db.memories.findOneAndUpdate(
        { _id: memory._id, status: 'saved' },
        { $set: { description_voice: s.config.assistant ? { size: file.size, mime, mode } : null, updated_at: s.now() } },
        { returnDocument: 'after' },
      ))!
      if (s.config.assistant) await plan(s, undefined, { _id: memory._id, owner_id: memory.owner_id }, 'memory_note', null, true)
      return { memory: await showOne(s, updated) }
    },
  },
  {
    // No confirmation is asked for: everything can be brought back for two weeks.
    method: 'delete', path: '/memories/:id', who: 'member',
    async run(s) {
      await mustBeHere(s)
      return { memory: await changeStatus(s, await openMemory(s, s.req.params.id), 'deleted') }
    },
  },
  {
    method: 'post', path: '/memories/:id/restore', who: 'member',
    async run(s) {
      return { memory: await changeStatus(s, await openMemory(s, s.req.params.id, ['deleted']), 'saved') }
    },
  },
  {
    method: 'post', path: '/memories/:id/uploads', who: 'member',
    async run(s) {
      const media = z.discriminatedUnion('kind', [
        z.object({ kind: z.literal('audio'), mime: z.enum(TYPES.audio) }),
        z.object({ kind: z.literal('video'), mime: z.enum(TYPES.video) }),
      ]).parse(s.req.body)
      if (media.kind === 'video' && !s.config.video) throw new ApiError('video_off', 'Video is turned off here for now.')
      // A saved memory accepts more recordings: answers and additions.
      const { client_id, question_id, talk } = z.object({
        client_id: id, question_id: id.nullable().default(null),
        // The first words of a conversation. The page says beforehand that the assistant will listen.
        talk: z.strictObject({ opening: z.string().trim().min(3).max(2000).nullable(), title }).nullable().default(null),
      }).parse(s.req.body)
      const memory = await openMemory(s, s.req.params.id, ['draft', 'saved'])
      const known = await s.db.media.findOne({ memory_id: memory._id, client_id })
      if (known) return { id: known._id, received: [], done: true, max_part: MAX_PART }
      const at = s.now()
      const upload: Upload = { _id: newId(at.getTime()), client_id, question_id, memory_id: memory._id, owner_id: memory.owner_id, ...media, parts: [], closing_at: null, created_at: at, updated_at: at }
      if (talk && memory.status === 'draft' && s.config.assistant) upload.talk = seal(keyOf(s, memory), `talk:${upload._id}`, talk satisfies Opening)
      try {
        await s.db.transaction(async (tx) => {
          await s.db.uploads.insertOne(upload, { session: tx })
          if (upload.talk) await allowListening(s, tx, memory)
        })
        return { id: upload._id, received: [], done: false, max_part: MAX_PART }
      } catch (error) {
        const same = uniqueViolation(error) && (await s.db.uploads.findOne({ memory_id: memory._id, client_id }))
        if (!same) throw error
        return { id: same._id, received: same.parts.map((p) => p.n), done: false, max_part: MAX_PART }
      }
    },
  },
  {
    // The part is the raw body; the header holds its SHA-256, so damage on the way is noticed at once.
    method: 'put', path: '/uploads/:id/parts/:n', who: 'member',
    async run(s) {
      const n = z.coerce.number().int().min(1).max(MAX_PARTS).parse(s.req.params.n)
      const upload = await ownUpload(s)
      if (!upload) throw missing()
      const body = await readBody(s.req, MAX_PART)
      const hash = checkSent(s.req, body)
      const known = upload.parts.find((p) => p.n === n)
      if (known) {
        if (known.sha256 !== hash) throw new ApiError('part_differs', 'A different part with this number is already here.')
        return
      }
      const memory = await openMemory(s, upload.memory_id, ['draft', 'saved'])
      const path = partPath(upload, n, hash)
      async function* once() { yield body }
      const space = { _id: upload.owner_id, $expr: { $lte: [{ $add: ['$used_bytes', body.length] }, '$quota_bytes'] } }
      if (!(await s.db.users.countDocuments(space))) throw new ApiError('quota_exceeded', 'There is no space left.')
      // More than a whole day of speech. The rest waits on the device until tomorrow.
      if ((await sentToday(s, upload.owner_id)) + body.length > s.config.dayBytes) throw new ApiError('enough_today', 'The rest will be sent tomorrow.')
      // The story stays on the device and is sent when there is space again.
      if ((await s.storage.free()) - body.length < s.config.minFreeBytes) throw new ApiError('quota_exceeded', 'There is no space left.')
      await putFile(s.storage, keyOf(s, memory), path, once())
      const accepted = await s.db.transaction(async (tx) => {
        const { matchedCount } = await s.db.uploads.updateOne(
          { _id: upload._id, closing_at: null, 'parts.n': { $ne: n } },
          { $push: { parts: { n, size: body.length, sha256: hash } }, $set: { updated_at: s.now() } },
          { session: tx },
        )
        if (!matchedCount) {
          const current = await s.db.uploads.findOne({ _id: upload._id }, { session: tx })
          // The same part was sent twice at the same moment.
          if (current?.parts.some((p) => p.n === n && p.sha256 === hash)) return true
          if (!current) return false
          throw new ApiError('part_differs', 'This recording no longer accepts this part.')
        }
        const { matchedCount: fits } = await s.db.users.updateOne(space, { $inc: { used_bytes: body.length } }, { session: tx })
        if (!fits) throw new ApiError('quota_exceeded', 'There is no space left.')
        await countUse(s, tx, upload.owner_id, { sent: body.length })
        return true
      })
      if (!accepted) {
        await s.storage.remove(path)
        throw missing()
      }
      // Listening while the person speaks only saves time later, so a failure here must not disturb the recording.
      if (n > 1) await followRecording(s, memory, upload).catch((e) => console.error('Could not follow a recording:', e instanceof Error ? e.message : ''))
    },
  },
  {
    method: 'post', path: '/uploads/:id/complete', who: 'member',
    async run(s) {
      const body = z.object({ parts: z.number().int().min(1).max(MAX_PARTS), duration_ms: z.number().int().min(0).max(48 * HOUR).nullable() }).parse(s.req.body)
      const upload = await ownUpload(s)
      if (upload) {
        const memory = await finishUpload(s, upload._id, body)
        if (memory) return { memory: await showOne(s, memory) }
      }
      // Finished already, and the answer was lost, or it is being finished right now.
      const done = await s.db.media.findOne({ _id: String(s.req.params.id), owner_id: s.auth.user._id })
      if (done) return { memory: await showOne(s, await openMemory(s, done.memory_id, ['saved', 'deleted'])) }
      if (upload) throw new ApiError('parts_missing', 'The recording is being put together. Please ask again in a moment.')
      throw missing()
    },
  },
  {
    // Sent when a listener presses "play": the storyteller is glad to know that they were heard.
    method: 'post', path: '/memories/:id/heard', who: 'member',
    async run(s) {
      const memory = await openToHear(s, s.req.params.id)
      const { modifiedCount } = await s.db.memories.updateOne({ _id: memory._id, 'access.people': { $elemMatch: { id: s.auth.user._id, heard_at: null } } }, { $set: { 'access.people.$.heard_at': s.now() } })
      if (!modifiedCount) return
      await untell(s, undefined, { to: s.auth.user._id, subject: memory._id })
      // In a conversation of many this would be news without end; the author sees it there.
      if (memory.circle) return
      await tell(s, undefined, memory.owner_id, 'heard', s.auth.user._id, memory._id)
      knock(s, memory.owner_id)
    },
  },
  {
    // A sign of warmth from a listener. Only the storyteller sees it; there are no totals and no lists of the best.
    method: 'put', path: '/memories/:id/sign', who: 'member',
    async run(s) {
      const { sign } = z.strictObject({ sign: z.enum(SIGNS).nullable() }).parse(s.req.body)
      const memory = await openToHear(s, s.req.params.id)
      const me = s.auth.user._id
      if (memory.owner_id === me) throw missing()
      await limit(s, 'sign', me, 200, 24 * 3_600_000)
      const before = await s.db.memories.findOneAndUpdate({ _id: memory._id, 'access.people.id': me }, { $set: { 'access.people.$.sign': sign } })
      const had = before?.access.people?.find((p) => p.id === me)
      if (!had || (had.sign ?? null) === sign) return { sign }
      await untell(s, undefined, { to: memory.owner_id, from: me, subject: memory._id })
      if (sign) await tell(s, undefined, memory.owner_id, 'sign', me, memory._id, sign)
      // Choosing another sign is not worth one more knock.
      if (sign && !had.sign) knock(s, memory.owner_id)
      return { sign }
    },
  },
  {
    method: 'get', path: '/memories/:id/media/:media', who: 'member',
    async run(s) {
      const memory = await openToHear(s, s.req.params.id)
      const file = await s.db.media.findOne({ _id: String(s.req.params.media), memory_id: memory._id })
      if (!file) throw missing()
      const name = `vestigia-${memory.recorded_at.toISOString().slice(0, 10)}-${sha256(file._id).slice(0, 6)}.${EXTENSIONS[file.mime.split('/')[1]!]}`
      await sendRecording(s, keyOf(s, memory), originalPath(file), file, s.req.query.download === undefined ? undefined : name)
    },
  },
  {
    // Easier to play than the original, and for the same listeners.
    method: 'get', path: '/memories/:id/media/:media/listening', who: 'member',
    async run(s) {
      const memory = await openToHear(s, s.req.params.id)
      const file = await s.db.media.findOne({ _id: String(s.req.params.media), memory_id: memory._id })
      if (!file?.listening) throw missing()
      await sendRecording(s, keyOf(s, memory), listeningPath(file), file.listening)
    },
  },
]
