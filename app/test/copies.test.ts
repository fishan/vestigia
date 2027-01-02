import assert from 'node:assert/strict'
import { createHash, randomBytes, randomUUID } from 'node:crypto'
import { existsSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs'
import { createServer, type Server } from 'node:http'
import type { AddressInfo } from 'node:net'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { after, before, beforeEach, test } from 'node:test'
import { dropGreeting, greetingPath } from '../server/about.ts'
import { dropNotes } from '../server/notes.ts'
import { createCloud } from '../server/cloud.ts'
import { readConfig } from '../server/config.ts'
import { bringBack, checkOld, copiesOfDatabase, copyDatabase, sendNew, thinOut, type Copying } from '../server/copies.ts'
import { newId } from '../server/crypto.ts'
import { openDb, type Db } from '../server/db.ts'
import type { Services } from '../server/http.ts'
import { eraseMemory, removeErasedFiles } from '../server/memories.ts'
import { untie } from '../server/recordings.ts'
import { localStorage } from '../server/storage.ts'
import { newKey, open, openKey, plainSize, putFile, seal } from '../server/vault.ts'
import { startMongo } from '../scripts/mongo.ts'

/** A storage with the manners of S3: it checks hashes, gives lists in pages, and answers with XML. */
const kept = new Map<string, Buffer>()
let down = false
let requests: string[] = []
function startCloud() {
  return new Promise<Server>((done) => {
    const server = createServer(async (req, res) => {
      const { pathname, searchParams } = new URL(req.url!, 'http://x')
      const path = decodeURIComponent(pathname).replace(/^\/bucket\/?/, '')
      requests.push(`${req.method} ${path}`)
      const refuse = (status: number, code: string) => res.writeHead(status).end(`<Error><Code>${code}</Code></Error>`)
      const body: Buffer[] = []
      for await (const piece of req) body.push(piece)
      if (down) return refuse(400, 'Down')
      if (!/^AWS4-HMAC-SHA256 Credential=id\/\d{8}\/auto\/s3\/aws4_request, SignedHeaders=.*, Signature=[0-9a-f]{64}$/.test(req.headers.authorization ?? '')) return refuse(403, 'AccessDenied')
      const data = Buffer.concat(body)
      if (req.method === 'PUT') {
        const md5 = createHash('md5').update(data).digest()
        // R2 does not accept a body of unknown length.
        if (Number(req.headers['content-length']) !== data.length) return refuse(411, 'MissingContentLength')
        if (req.headers['content-md5'] !== md5.toString('base64')) return refuse(400, 'BadDigest')
        kept.set(path, data)
        return res.writeHead(200, { ETag: `"${md5.toString('hex')}"` }).end()
      }
      if (req.method === 'DELETE') { kept.delete(path); return res.writeHead(204).end() }
      if (!path) {
        const all = [...kept.keys()].filter((k) => k.startsWith(searchParams.get('prefix')!)).sort()
        const from = Number(searchParams.get('continuation-token') ?? 0)
        const page = all.slice(from, from + 2)
        const more = from + 2 < all.length
        return res.end(`<ListBucketResult><IsTruncated>${more}</IsTruncated>${more ? `<NextContinuationToken>${from + 2}</NextContinuationToken>` : ''}${page.map((k) => `<Contents><Key>${k}</Key><Size>${kept.get(k)!.length}</Size></Contents>`).join('')}</ListBucketResult>`)
      }
      const file = kept.get(path)
      if (!file) return refuse(404, 'NoSuchKey')
      const [, a, b] = req.headers.range!.match(/^bytes=(\d+)-(\d+)$/)!
      res.writeHead(206).end(file.subarray(Number(a), Number(b) + 1))
    }).listen(0, '127.0.0.1', () => done(server))
  })
}

const folder = mkdtempSync(join(tmpdir(), 'vestigia-copies-'))
const files = join(folder, 'files')
const config = { ...readConfig({ NODE_ENV: 'test' }), secondCopy: true }
let mongo: Awaited<ReturnType<typeof startMongo>>, server: Server, db: Db, s: Copying, clock = Date.now()
before(async () => {
  ;[mongo, server] = await Promise.all([startMongo(join(folder, 'mongo'), 27943), startCloud()])
  db = await openDb({ mongoUrl: mongo.url, mongoDb: 'here' })
  s = { db, config, storage: localStorage(files), cloud: createCloud({ url: `http://127.0.0.1:${(server.address() as AddressInfo).port}/bucket`, keyId: 'id', secret: 'secret' }), now: () => new Date(clock) }
})
after(async () => {
  server?.close()
  await db?.close()
  await mongo?.stop()
  rmSync(folder, { recursive: true, force: true, maxRetries: 5, retryDelay: 200 })
})
beforeEach(async () => {
  down = false
  requests = []
  clock = Date.now()
  kept.clear()
  await Promise.all([db.memories, db.media, db.asks, db.abouts, db.users, db.erasures, db.sessions, db.notes].map((c) => (c as unknown as Db['users']).deleteMany({})))
})

const DAY = 24 * 3_600_000
async function* once(data: Buffer) { yield data }
async function story(size = 200_000, old = false) {
  const _id = newId(clock), at = new Date(clock), sound = randomBytes(size)
  const wrapped_key = newKey(config.masterKey, _id)
  // As it was before 2027: the recording lies in the folder of its story and is locked with its key.
  const media = newId(clock), path = `memories/${_id}/original/${media}`
  const file = await putFile(s.storage, openKey(config.masterKey, _id, wrapped_key), path, once(sound))
  await db.memories.insertOne({ _id, owner_id: 'mary', client_id: randomUUID(), status: 'saved', title: 'Сад', description: '', language: 'ru', access: { level: 'private' }, wrapped_key, version: 1, recorded_at: at, created_at: at, updated_at: at, deleted_at: null })
  await db.media.insertOne({ _id: media, memory_id: _id, owner_id: 'mary', role: 'original', part: 1, kind: 'audio', mime: 'audio/webm', ...file, duration_ms: 1000, derived_from: null, copies: [{ provider: 'local', path, checked_at: at, ok: true }], storage_version: 1, created_at: at } as never)
  if (!old) await untie(db, config.masterKey)
  return { _id, media, path, sound, key: openKey(config.masterKey, _id, wrapped_key) }
}
async function question() {
  const _id = newId(clock), sound = randomBytes(5000), wrapped_key = newKey(config.masterKey, _id), key = openKey(config.masterKey, _id, wrapped_key)
  const file = await putFile(s.storage, key, `asks/${_id}`, once(sound))
  await db.asks.insertOne({ _id, from: 'peter', to: 'mary', about: null, answer: null, voice: { mime: 'audio/webm', duration_ms: 900, ...file }, wrapped_key, sealed: seal(key, 'ask', 'Каким был сад?'), created_at: new Date(clock) })
  return `asks/${_id}`
}
async function greeting(userId = 'mary', old = false) {
  const sound = randomBytes(4000), wrapped_key = newKey(config.masterKey, userId), key = openKey(config.masterKey, userId, wrapped_key)
  const path = `about_greeting/${old ? userId : newId(clock)}`
  const file = await putFile(s.storage, key, path, once(sound))
  await db.abouts.insertOne({ _id: userId, shown: false, wrapped_key, sealed: seal(key, 'about', []), greeting: { ...(old ? {} : { path }), mime: 'audio/webm', duration_ms: 900, ...file }, updated_at: new Date(clock) })
  return path
}
async function note() {
  const sound = randomBytes(3000), _id = newId(clock), wrapped_key = newKey(config.masterKey, _id)
  const file = await putFile(s.storage, openKey(config.masterKey, _id, wrapped_key), `notes/${_id}`, once(sound))
  await db.notes.insertOne({ _id, owner_id: 'mary', kind: 'dictate', of: '', mode: 'append', state: 'kept', language: 'und', mime: 'audio/webm', duration_ms: 900, ...file, wrapped_key, sealed: null, created_at: new Date(clock), asked_at: new Date(clock) })
  return `notes/${_id}`
}
const here = (path: string) => join(files, path)
const spoil = (data: Buffer) => { const copy = Buffer.from(data); copy[1000]! ^= 1; return copy }

test('new recordings go to the cloud once, encrypted as they are here', async () => {
  const one = await story(), asked = await question(), empty = await story(65_536)
  assert.equal(await sendNew(s), 3)
  for (const path of [one.path, asked, empty.path]) assert.ok(kept.get(path)!.equals(readFileSync(here(path))))
  assert.ok(![...kept.values()].some((f) => f.includes(one.sound.subarray(0, 40))))
  assert.deepEqual((await db.media.findOne({ _id: one.media }))!.copies.map((c) => [c.provider, c.ok]), [['local', true], ['cloud', true]])
  assert.equal((await db.asks.findOne())!.voice!.copies!.cloud!.ok, true)
  requests = []
  assert.deepEqual([await sendNew(s), requests], [0, []], 'nothing to do, nothing to ask')
  assert.deepEqual([0, 1, 65_536, 65_537, 200_000].map((n) => plainSize(n ? 16 + n + Math.ceil(n / 65_536) * 16 : 16)), [0, 1, 65_536, 65_537, 200_000])
})

test('what is erased here is erased there, and only that', async () => {
  const [one, two] = [await story(), await story()]
  await sendNew(s)
  await eraseMemory(s as unknown as Services, (await db.memories.findOne({ _id: one._id }))!)
  await removeErasedFiles(s as unknown as Services)
  assert.deepEqual([existsSync(here(one.path)), kept.has(one.path)], [false, true])
  down = true
  await assert.rejects(sendNew(s), /400 Down/)
  assert.equal(await db.erasures.countDocuments(), 1, 'it is not forgotten while the cloud is silent')
  down = false
  await sendNew(s)
  assert.deepEqual([[...kept.keys()], await db.erasures.countDocuments()], [[two.path], 0])
  // An empty database, for example after a failure of the disk, is not a reason to erase anything.
  await Promise.all([db.memories.deleteMany({}), db.media.deleteMany({})])
  await sendNew(s)
  assert.equal(kept.size, 1)
})

test('greetings, spoken questions, and spoken notes have a second copy too, and it goes when they go', async () => {
  const [mine, first, asked, said] = [await greeting(), await greeting('peter', true), await question(), await note()]
  assert.equal(await sendNew(s), 4)
  for (const path of [mine, first, asked, said]) assert.ok(kept.get(path)!.equals(readFileSync(here(path))))
  assert.deepEqual((await db.abouts.find().sort({ _id: 1 }).toArray()).map((a) => [greetingPath(a), a.greeting!.copies!.cloud!.ok]), [[mine, true], [first, true]])
  assert.equal(await sendNew(s), 0)

  // A damaged copy is made anew, wherever it is.
  clock += 31 * DAY
  kept.set(mine, spoil(kept.get(mine)!))
  writeFileSync(here(first), spoil(readFileSync(here(first))))
  assert.deepEqual(await checkOld(s), { checked: 4, healed: 2 })
  for (const path of [mine, first]) assert.ok(kept.get(path)!.equals(readFileSync(here(path))))

  await db.transaction(async (tx) => {
    for (const about of await db.abouts.find().toArray()) await dropGreeting(s as unknown as Services, tx, about)
    await db.erasures.insertOne({ _id: asked }, { session: tx })
    await dropNotes(s as unknown as Services, tx, { owner_id: 'mary' })
    await db.abouts.deleteMany({}, { session: tx })
    await db.asks.deleteMany({}, { session: tx })
  })
  await removeErasedFiles(s as unknown as Services)
  await sendNew(s)
  assert.deepEqual([[...kept.keys()], [mine, first, asked, said].some((p) => existsSync(here(p))), await db.erasures.countDocuments()], [[], false, 0])
})

test('one missing recording does not keep the others', async () => {
  const [one, two] = [await story(), await story()]
  rmSync(here(one.path))
  assert.equal(await sendNew(s), 1)
  assert.deepEqual([...kept.keys()], [two.path])
})

test('a copy from the time when a recording belonged to one story comes back too, with its photographs', async () => {
  const one = await story(200_000, true)
  const photo = `memories/${one._id}/photos/p1`, picture = randomBytes(900)
  const file = await putFile(s.storage, one.key, photo, once(picture))
  await db.memories.updateOne({ _id: one._id }, { $set: { photos: [{ id: 'p1', path: photo, mime: 'image/png', ...file, created_at: new Date(clock) } as never] } })
  const text = newId(clock)
  await db.transcripts.insertOne({ _id: text, memory_id: one._id, owner_id: 'mary', media_id: one.media, kind: 'machine', language: 'ru', engine: null, sealed: seal(one.key, text, [{ start_ms: 0, end_ms: 900, text: 'Сад у реки' }]), version: 1, created_at: new Date(clock) } as never)
  await db.users.insertOne({ _id: 'mary', display_name: 'Мария', used_bytes: 0, version: 1, created_at: new Date(clock) } as never)
  await Promise.all([one.path, photo].map(async (path) => s.cloud.send(path, await s.storage.file(path))))
  await copyDatabase(s)
  const other = await openDb({ mongoUrl: mongo.url, mongoDb: 'older' })
  const back = await bringBack({ ...s, db: other, storage: localStorage(join(folder, 'older')) })
  assert.deepEqual([back.whole, back.lost], [2, []])
  const media = (await other.media.findOne())!
  assert.deepEqual([media.stories, media.folder, 'memory_id' in media, 'part' in media], [[{ id: one._id, part: 1 }], `memories/${one._id}`, false, false])
  const words = (await other.transcripts.findOne())!
  assert.equal('memory_id' in words, false)
  assert.deepEqual(open(openKey(config.masterKey, media._id, media.wrapped_key), text, words.sealed), [{ start_ms: 0, end_ms: 900, text: 'Сад у реки' }])
  assert.equal(await untie(other, config.masterKey), 0, 'once is enough')
  await db.transcripts.deleteMany({})
  await other.close()
})

test('everything comes back into an empty place from the cloud and the master key', async () => {
  const [one, two] = [await story(), await story()]
  const [asked, hello, said] = [await question(), await greeting(), await note()]
  await db.users.insertOne({ _id: 'mary', display_name: 'Мария', used_bytes: 5_000_000_000, version: 1, created_at: new Date(clock) } as never)
  await db.sessions.insertOne({ _id: 'x', token_hash: 'x' } as never)
  await sendNew(s)
  const listening = { version: 1, mime: 'audio/mpeg', size: 1, duration_ms: 1, pauses: [] }
  await db.media.updateMany({}, { $set: { listening } })
  const mark = await copyDatabase(s)
  const name = [...kept.keys()].find((k) => k.startsWith('database/'))!
  assert.ok(!/Мария|mary|Сад/.test(kept.get(name)!.toString()))
  assert.ok(!existsSync(here(name)))
  clock += 3_600_000
  assert.equal(await copyDatabase(s, mark), mark)
  assert.equal([...kept.keys()].filter((k) => k.startsWith('database/')).length, 1, 'the same is not sent twice')

  const [copy] = await copiesOfDatabase(s.cloud)
  assert.equal(`database/${copy!.time}`, name)
  const other = await openDb({ mongoUrl: mongo.url, mongoDb: 'there' })
  const storage = localStorage(join(folder, 'back'))
  const back = await bringBack({ ...s, db: other, storage })
  assert.deepEqual([back.whole, back.lost, back.people, back.stories], [5, [], 1, 2])
  // The copy for listening is made anew: its file was never sent.
  assert.deepEqual(await other.media.find().sort({ _id: 1 }).toArray(), (await db.media.find().sort({ _id: 1 }).toArray()).map(({ listening: _, ...m }) => m))
  assert.deepEqual([(await other.users.findOne())!.used_bytes, await other.sessions.countDocuments()], [5_000_000_000, 0])
  for (const path of [one.path, two.path, asked, hello, said]) assert.ok(readFileSync(join(folder, 'back', path)).equals(readFileSync(here(path))))
  await assert.rejects(bringBack({ ...s, db: other, storage }), /not empty/)
  await assert.rejects(bringBack({ ...s, db: other, storage }, '20200101T000000Z'), /no copy with the time/)
  const third = await openDb({ mongoUrl: mongo.url, mongoDb: 'third' })
  await assert.rejects(bringBack({ ...s, db: third, storage, config: { masterKey: randomBytes(32) } }), 'another key opens nothing')
  kept.set(name, kept.get(name)!.subarray(0, 400))
  await assert.rejects(bringBack({ ...s, db: third, storage }), 'a copy that was cut off is noticed')
  assert.equal(await third.users.countDocuments(), 0)
  await third.close()
  await other.close()
})

test('a damaged copy is made anew from the good one, wherever it is', async () => {
  const [one, two, three] = [await story(), await story(), await story()]
  const asked = await question()
  await sendNew(s)
  assert.deepEqual(await checkOld(s), { checked: 0, healed: 0 }, 'not every day')
  const good = readFileSync(here(one.path))
  writeFileSync(here(one.path), spoil(good))
  const there = kept.get(two.path)!
  kept.set(two.path, spoil(there))
  kept.delete(asked)
  clock += 31 * DAY
  down = true
  await assert.rejects(checkOld(s))
  down = false
  assert.deepEqual(await checkOld(s), { checked: 4, healed: 3 })
  assert.ok(readFileSync(here(one.path)).equals(good) && kept.get(two.path)!.equals(there) && kept.has(asked) && kept.has(three.path))
  assert.deepEqual(await checkOld(s), { checked: 0, healed: 0 })
  // Two damaged copies are said aloud, and nothing is written over.
  clock += 31 * DAY
  writeFileSync(here(one.path), spoil(good))
  kept.set(one.path, spoil(good))
  await checkOld(s)
  assert.deepEqual((await db.media.findOne({ _id: one.media }))!.copies.map((c) => c.ok), [false, false])
})

test('old copies of the database go away in time, but never the last one', async () => {
  const at = (days: number) => `database/${new Date(clock - days * DAY).toISOString().replace(/[-:]|\.\d+/g, '')}`
  clock = Date.UTC(2026, 11, 29, 12)
  const names = [0.1, 0.2, 1.5, 5, 5.1, 5.2, 29, 31, 40].map(at)
  for (const n of names) kept.set(n, Buffer.from('x'))
  await thinOut(s)
  assert.deepEqual([...kept.keys()], [0.1, 0.2, 1.5, 5, 29].map(at))
  kept.clear()
  kept.set(at(90), Buffer.from('x'))
  await thinOut(s)
  assert.equal(kept.size, 1)
})

test('what was brought back on one port is opened by the application on another, and again after that', async () => {
  const place = join(folder, 'moved')
  const first = await startMongo(place, 27944)
  const made = await openDb({ mongoUrl: first.url, mongoDb: 'vestigia' })
  await made.erasures.insertOne({ _id: 'x', here: true } as never)
  await made.close()
  await first.stop()
  for (const port of [27945, 27945]) {
    const again = await startMongo(place, port)
    const opened = await openDb({ mongoUrl: again.url, mongoDb: 'vestigia' })
    assert.equal(await opened.erasures.countDocuments(), 1)
    await opened.close()
    await again.stop()
  }
})
