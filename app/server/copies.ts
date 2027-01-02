import { createHash, hkdfSync } from 'node:crypto'
import { pipeline, Readable, type Transform } from 'node:stream'
import { createGunzip, createGzip } from 'node:zlib'
import { BSON } from 'mongodb'
import type { Cloud } from './cloud.ts'
import { aboutKey, greetingPath } from './about.ts'
import type { About, Ask, Db, MediaFile, Note } from './db.ts'
import { mishap } from './mishap.ts'
import { noteKey, notePath } from './notes.ts'
import { keyOf } from './memories.ts'
import { askKey, askPath } from './people.ts'
import { mediaKey, originalPath, untie } from './recordings.ts'
import type { LocalStorage, Storage } from './storage.ts'
import { getFile, plainSize, putFile } from './vault.ts'
import type { Config } from './config.ts'

/**
 * The second copy, in another place. It holds the same encrypted files as this computer and a sealed copy of the database.
 * The master key is never there: without it nobody, including the owner of that place, can open anything.
 */
export type Copying = { db: Db; storage: LocalStorage; cloud: Cloud; config: Pick<Config, 'masterKey'>; now(): Date }
const HOUR = 3_600_000
const DAY = 24 * HOUR
/** A key destroyed today is gone from the last copy of the database after this time. */
const DATABASE_KEPT = 30 * DAY
const CHECK_AFTER = 30 * DAY
export const AT_ONCE = 50
/** What serves for minutes or belongs to a device. After a return people simply sign in again. */
const FLEETING = ['sessions', 'sign_in_codes', 'limits', 'provider_requests', 'pending_joins', 'agent_requests', 'hearings', 'devices']

const databaseKey = (master: Buffer) => Buffer.from(hkdfSync('sha256', master, '', 'copy of the database', 32))
const complain = (what: string, error: unknown) => console.error(`${what}:`, mishap(error))

/** Unlike `pipe`, a failure at the beginning reaches the one who reads at the end. */
const through = (source: AsyncIterable<unknown>, change: Transform) => pipeline(Readable.from(source), change, () => {}) as unknown as AsyncIterable<Buffer>
async function* linesOf(source: AsyncIterable<Buffer>) {
  let rest: Buffer = Buffer.alloc(0)
  for await (const piece of source) {
    rest = rest.length ? Buffer.concat([rest, piece]) : piece
    for (let end = rest.indexOf(10); end >= 0; end = rest.indexOf(10)) {
      yield rest.toString('utf8', 0, end)
      rest = rest.subarray(end + 1)
    }
  }
}

/** A recording that is kept as a file: an answer, a story, a question asked with the voice, or a greeting. */
type Kept = { path: string; key: Buffer; size: number; sha256: string; mark(provider: string, ok: boolean): Promise<boolean> }

function ofMedia(s: Pick<Copying, 'db' | 'config' | 'now'>, f: MediaFile): Kept | null {
  // Its story was erased before recordings had keys of their own.
  if (!f.wrapped_key) return null
  return {
    path: originalPath(f), key: mediaKey(s, f), size: f.size, sha256: f.sha256,
    async mark(provider, ok) {
      const at = s.now()
      const { matchedCount } = await s.db.media.updateOne({ _id: f._id, 'copies.provider': provider }, { $set: { 'copies.$.checked_at': at, 'copies.$.ok': ok } })
      return Boolean(matchedCount || (await s.db.media.updateOne({ _id: f._id }, { $push: { copies: { provider, path: originalPath(f), checked_at: at, ok } } })).matchedCount)
    },
  }
}
function ofAsk(s: Pick<Copying, 'db' | 'config' | 'now'>, a: Ask): Kept {
  return {
    path: askPath(a), key: askKey(s as never, a), size: a.voice!.size, sha256: a.voice!.sha256,
    async mark(provider, ok) {
      return Boolean((await s.db.asks.updateOne({ _id: a._id }, { $set: { [`voice.copies.${provider}`]: { checked_at: s.now(), ok } } })).matchedCount)
    },
  }
}

function ofGreeting(s: Pick<Copying, 'db' | 'config' | 'now'>, a: About): Kept {
  const { size, sha256 } = a.greeting!
  return {
    path: greetingPath(a), key: aboutKey(s as never, a), size, sha256,
    async mark(provider, ok) {
      // Another greeting may have taken its place in the meantime.
      return Boolean((await s.db.abouts.updateOne({ _id: a._id, 'greeting.sha256': sha256, 'greeting.path': a.greeting!.path ?? { $exists: false } }, { $set: { [`greeting.copies.${provider}`]: { checked_at: s.now(), ok } } })).matchedCount)
    },
  }
}
function ofMemoryPhoto(s: Pick<Copying, 'db' | 'config' | 'now'>, m: import('./db.ts').Memory, p: NonNullable<import('./db.ts').Memory['photos']>[number]): Kept {
  return {
    path: p.path, key: keyOf(s as never, m), size: p.size, sha256: p.sha256,
    async mark(provider, ok) {
      return Boolean((await s.db.memories.updateOne({ _id: m._id, 'photos.id': p.id }, { $set: { [`photos.$.copies.${provider}`]: { checked_at: s.now(), ok } } })).matchedCount)
    },
  }
}
function ofAboutPhoto(s: Pick<Copying, 'db' | 'config' | 'now'>, a: About, p: NonNullable<About['photos']>[number]): Kept {
  return {
    path: p.path, key: aboutKey(s as never, a), size: p.size, sha256: p.sha256,
    async mark(provider, ok) {
      return Boolean((await s.db.abouts.updateOne({ _id: a._id, 'photos.id': p.id }, { $set: { [`photos.$.copies.${provider}`]: { checked_at: s.now(), ok } } })).matchedCount)
    },
  }
}
function ofNote(s: Pick<Copying, 'db' | 'config' | 'now'>, n: Note): Kept {
  return {
    path: notePath(n), key: noteKey(s as never, n), size: n.size, sha256: n.sha256,
    async mark(provider, ok) {
      return Boolean((await s.db.notes.updateOne({ _id: n._id }, { $set: { [`copies.${provider}`]: { checked_at: s.now(), ok } } })).matchedCount)
    },
  }
}
const GREETED = { greeting: { $type: 'object' as const } }

/** Reads the whole recording and compares it with the hash taken when it was made. */
async function isWhole(storage: Storage, f: Kept) {
  const hash = createHash('sha256')
  for await (const piece of getFile(storage, f.key, f.path, f.size)) hash.update(piece)
  return hash.digest('hex') === f.sha256
}

/** New recordings go to the second place; what was erased here is erased there. Returns how many were sent. */
export async function sendNew(s: Copying) {
  for (const { _id: path } of await s.db.erasures.find({ here: true }).toArray()) {
    await s.cloud.remove(path)
    await s.db.erasures.deleteOne({ _id: path })
  }
  const waiting = [
    ...(await s.db.media.find({ 'copies.provider': { $ne: 'cloud' } }).sort({ _id: 1 }).limit(AT_ONCE).toArray()).map((f) => async () => ofMedia(s, f)),
    ...(await s.db.memories.find({ photos: { $elemMatch: { 'copies.cloud': { $exists: false } } } }).sort({ _id: 1 }).limit(AT_ONCE).toArray()).flatMap((m) => (m.photos ?? []).filter((p) => !p.copies?.cloud).map((p) => async () => ofMemoryPhoto(s, m, p))),
    ...(await s.db.asks.find({ voice: { $exists: true }, 'voice.copies.cloud': { $exists: false } }).sort({ _id: 1 }).limit(AT_ONCE).toArray()).map((a) => async () => ofAsk(s, a)),
    ...(await s.db.abouts.find({ ...GREETED, 'greeting.copies.cloud': { $exists: false } }).sort({ _id: 1 }).limit(AT_ONCE).toArray()).map((a) => async () => ofGreeting(s, a)),
    ...(await s.db.abouts.find({ photos: { $elemMatch: { 'copies.cloud': { $exists: false } } } }).sort({ _id: 1 }).limit(AT_ONCE).toArray()).flatMap((a) => (a.photos ?? []).filter((p) => !p.copies?.cloud).map((p) => async () => ofAboutPhoto(s, a, p))),
    ...(await s.db.notes.find({ 'copies.cloud': { $exists: false } }).sort({ _id: 1 }).limit(AT_ONCE).toArray()).map((n) => async () => ofNote(s, n)),
  ]
  let sent = 0
  for (const one of waiting) {
    const f = await one()
    if (!f) continue
    try {
      await s.cloud.send(f.path, await s.storage.file(f.path))
      // Erased while it was on its way.
      if (await f.mark('cloud', true)) sent++
      else await s.cloud.remove(f.path)
    } catch (error) {
      // One file that cannot be read must not keep the others waiting; a cloud that does not answer stops everything until the next time.
      if ((error as NodeJS.ErrnoException).code !== 'ENOENT') throw error
      console.error(`A recording is missing on this computer: ${f.path}`)
    }
  }
  return sent
}

const stamp = (at: Date) => at.toISOString().replace(/[-:]|\.\d+/g, '')
const timeOf = (path: string) => { const t = path.match(/^database\/(\d{4})(\d\d)(\d\d)T(\d\d)(\d\d)(\d\d)Z$/); return t ? Date.UTC(+t[1]!, +t[2]! - 1, +t[3]!, +t[4]!, +t[5]!, +t[6]!) : NaN }

/** The database as it was at one moment. Without it the files are of no use: it holds their keys, wrapped with the master key. */
export async function copyDatabase(s: Copying, last = '') {
  const hash = createHash('sha256')
  async function* lines() {
    for await (const { name, doc } of s.db.everything(FLEETING)) {
      const line = `${BSON.EJSON.stringify({ name, doc }, { relaxed: false })}\n`
      hash.update(line)
      yield line
    }
  }
  const path = `database/${stamp(s.now())}`
  try {
    await putFile(s.storage, databaseKey(s.config.masterKey), path, through(lines(), createGzip()))
    const mark = hash.digest('hex')
    if (mark !== last) await s.cloud.send(path, await s.storage.file(path))
    return mark
  } finally {
    await s.storage.remove(path)
  }
}

/** The newest comes first. `time` is its name for "npm run restore". */
export async function copiesOfDatabase(cloud: Cloud) {
  return (await cloud.list('database/')).map((f) => ({ ...f, time: f.path.slice('database/'.length), at: new Date(timeOf(f.path)) }))
    .filter((f) => !Number.isNaN(f.at.getTime())).sort((a, b) => b.at.getTime() - a.at.getTime())
}

/** Every copy of the last two days, then one for each day, and nothing older than a month. The newest always stays. */
export async function thinOut(s: Copying) {
  const all = await copiesOfDatabase(s.cloud)
  const days = new Set<string>()
  for (const { path } of all.slice(1)) {
    const age = s.now().getTime() - timeOf(path)
    const day = path.slice(0, 'database/20260101'.length)
    if (age > DATABASE_KEPT || (age > 2 * DAY && days.has(day))) await s.cloud.remove(path)
    else if (age > 2 * DAY) days.add(day)
  }
}

/** Reads copies that have not been looked at for a month, in both places. A damaged one is made anew from the good one. */
export async function checkOld(s: Copying) {
  const before = new Date(s.now().getTime() - CHECK_AFTER)
  const old = { $elemMatch: { checked_at: { $lt: before } } }
  const media = await s.db.media.find({ copies: old, 'copies.provider': 'cloud' }).sort({ _id: 1 }).limit(10).toArray()
  const memPhotoDocs = await s.db.memories.find({ photos: { $elemMatch: { 'copies.cloud.checked_at': { $lt: before } } } }).sort({ _id: 1 }).limit(10).toArray()
  const asks = await s.db.asks.find({ 'voice.copies.cloud.checked_at': { $lt: before } }).sort({ _id: 1 }).limit(10).toArray()
  const greetings = await s.db.abouts.find({ 'greeting.copies.cloud.checked_at': { $lt: before } }).sort({ _id: 1 }).limit(10).toArray()
  const photoDocs = await s.db.abouts.find({ photos: { $elemMatch: { 'copies.cloud.checked_at': { $lt: before } } } }).sort({ _id: 1 }).limit(10).toArray()
  const notes = await s.db.notes.find({ 'copies.cloud.checked_at': { $lt: before } }).sort({ _id: 1 }).limit(10).toArray()
  let healed = 0
  const memPhotos = memPhotoDocs.flatMap((m) => (m.photos ?? []).filter((p) => p.copies?.cloud && p.copies.cloud.checked_at < before).map((p) => ofMemoryPhoto(s, m, p)))
  const aboutPhotos = photoDocs.flatMap((a) => (a.photos ?? []).filter((p) => p.copies?.cloud && p.copies.cloud.checked_at < before).map((p) => ofAboutPhoto(s, a, p)))
  for (const f of [...media.map((m) => ofMedia(s, m)), ...memPhotos, ...asks.map((a) => ofAsk(s, a)), ...greetings.map((a) => ofGreeting(s, a)), ...aboutPhotos, ...notes.map((n) => ofNote(s, n))]) {
    if (!f) continue
    const here = await isWhole(s.storage, f).catch(() => false)
    // A line that is down says nothing about the copy.
    const listed = await s.cloud.list(f.path)
    const there = listed.length > 0 && (await isWhole(s.cloud, f).catch((error: Error) => { if (/fetch failed|timeout|answered 5/i.test(error.message)) throw error; return false }))
    if (here && !there) await s.cloud.send(f.path, await s.storage.file(f.path))
    if (!here && there) await s.storage.write(f.path, s.cloud.read(f.path, 0, listed[0]!.size - 1))
    if (here !== there) {
      healed++
      console.error(`A damaged copy ${here ? 'in the cloud' : 'on this computer'} was made anew: ${f.path}`)
    }
    if (!here && !there) console.error(`BOTH COPIES ARE DAMAGED: ${f.path}. Look for it on the device where it was recorded.`)
    await f.mark('local', here || there)
    await f.mark('cloud', here || there)
  }
  return { checked: media.length + asks.length + greetings.length + notes.length, healed }
}

/** Brings everything back into an empty database and an empty folder, and checks every recording. */
export async function bringBack(s: Copying, chosen?: string) {
  const copies = await copiesOfDatabase(s.cloud)
  const copy = chosen ? copies.find((c) => c.time === chosen) : copies[0]
  if (!copy) throw new Error(chosen ? `There is no copy with the time ${chosen}` : 'There is no copy of the database in the cloud')
  if (await s.db.users.countDocuments()) throw new Error('The database is not empty')
  const plain = through(getFile(s.cloud, databaseKey(s.config.masterKey), copy.path, plainSize(copy.size)), createGunzip())
  const waiting = new Map<string, object[]>()
  for await (const line of linesOf(plain)) {
    const { name, doc } = BSON.EJSON.parse(line, { relaxed: false }) as { name: string; doc: object }
    const list = waiting.get(name) ?? []
    list.push(doc)
    waiting.set(name, list)
    if (list.length >= 500) await s.db.fill(name, list.splice(0))
  }
  for (const [name, list] of waiting) if (list.length) await s.db.fill(name, list)
  // A copy may be older than the day when recordings got keys of their own.
  await untie(s.db, s.config.masterKey)
  // Copies for listening are not kept there and are made anew.
  await s.db.media.updateMany({}, { $unset: { listening: true, listening_tries: true, listening_error: true } })
  const lost: string[] = []
  let whole = 0
  async function one(f: Kept) {
    try {
      const [found] = await s.cloud.list(f.path)
      if (!found) throw new Error('not in the cloud')
      await s.storage.write(f.path, s.cloud.read(f.path, 0, found.size - 1))
      if (!(await isWhole(s.storage, f))) throw new Error('its hash differs')
      whole++
    } catch (error) {
      complain(`A recording did not come back (${f.path})`, error)
      lost.push(f.path)
    }
  }
  for await (const m of s.db.media.find()) { const f = ofMedia(s, m); if (f) await one(f) }
  for await (const a of s.db.asks.find({ voice: { $exists: true } })) await one(ofAsk(s, a))
  for await (const m of s.db.memories.find({ 'photos.0': { $exists: true } })) for (const p of m.photos ?? []) await one(ofMemoryPhoto(s, m, p))
  for await (const a of s.db.abouts.find(GREETED)) await one(ofGreeting(s, a))
  for await (const a of s.db.abouts.find({ 'photos.0': { $exists: true } })) for (const p of a.photos ?? []) await one(ofAboutPhoto(s, a, p))
  for await (const n of s.db.notes.find()) await one(ofNote(s, n))
  return { from: new Date(timeOf(copy.path)), whole, lost, people: await s.db.users.countDocuments(), stories: await s.db.memories.countDocuments() }
}
