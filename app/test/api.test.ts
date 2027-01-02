import { spawnSync } from 'node:child_process'
import { createRequire } from 'node:module'
import { get as httpGet, request as httpRequest } from 'node:http'
import assert from 'node:assert/strict'
import { createHash, createPublicKey, randomBytes, verify as checkSignature, randomUUID, generateKeyPairSync } from 'node:crypto'
import { existsSync, mkdtempSync, readdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs'
import type { AddressInfo } from 'node:net'
import { tmpdir } from 'node:os'
import { crc32 } from 'node:zlib'
import { join } from 'node:path'
import { after, before, beforeEach, test } from 'node:test'
import { createApp } from '../server/app.ts'
import { branchRoutes } from '../server/branches.ts'
import { closeDoors, readNotice, tellEveryone } from '../server/alarm.ts'
// @ts-expect-error The website is plain JavaScript.
import { relay } from '../../site/worker.js'
import { peopleRoutes } from '../server/people.ts'
import { SPEECH, speechHere, wordsOf } from '../server/ai/speech.ts'
import type { Since } from '../server/ai/ears.ts'
import { fitting, QUESTIONS } from '../server/ai/questions.ts'
import { gistOf, goodNote, goodReply, TALK, tooMuch, turnsOf } from '../server/ai/talk.ts'
import { longPauses, prepareOne } from '../server/listening.ts'
import { assistantRoutes, checkFacts, thoughtsOf, workOnce } from '../server/assistant.ts'
import { readConfig } from '../server/config.ts'
import { newId } from '../server/crypto.ts'
import { openDb, type Db, type Segment } from '../server/db.ts'
import { findDamage, record, STAFF, userChain } from '../server/events.ts'
import { addressOf, type Services } from '../server/http.ts'
import { longestOf } from '../server/ai/sound.ts'
import type { Mail } from '../server/mail.ts'
import { mishap } from '../server/mishap.ts'
import { shelfRoutes } from '../server/shelf.ts'
import { noteRoutes } from '../server/notes.ts'
import { eraseMemory, memoryRoutes, removeErasedFiles, tidyUp } from '../server/memories.ts'
import { adminRoutes } from '../server/admin.ts'
import { FRESH_MS, IDLE_MS } from '../server/panel.ts'
import { counted } from '../server/tally.ts'
import { agentRoutes } from '../server/agents.ts'
import { inParts, readingRoutes } from '../server/reading.ts'
import { overviewRoutes } from '../server/overview.ts'
import { aboutKey, aboutRoutes } from '../server/about.ts'
import { exportRoutes } from '../server/export.ts'
import { circleRoutes } from '../server/circles.ts'
import { collectionRoutes } from '../server/collections.ts'
import { AGREEMENT_VERSION, TERMS_VERSION } from '../server/agreements.ts'
import { askAgain, farewellRoutes, WAIT_MS } from '../server/farewell.ts'
import { countUse, recount } from '../server/fair.ts'
import { legacyRoutes } from '../server/legacy.ts'
import { lifeRoutes, yearsOf } from '../server/life.ts'
import { newsRoutes } from '../server/news.ts'
import { createProviders } from '../server/providers.ts'
import { createPush, isPushAddress } from '../server/push.ts'
import { routes as accountRoutes } from '../server/routes.ts'
import { listeningPath, mediaKey, originalPath, untie } from '../server/recordings.ts'
import { localStorage } from '../server/storage.ts'
import { getFile, open as unseal, openKey, putFile, seal } from '../server/vault.ts'
import { startMongo } from '../scripts/mongo.ts'
import { startProvider, type Person } from './provider.ts'

const ORIGIN = 'http://localhost:5173'
const routes = [...accountRoutes, ...memoryRoutes, ...branchRoutes, ...shelfRoutes, ...noteRoutes, ...assistantRoutes, ...peopleRoutes, ...newsRoutes, ...agentRoutes, ...readingRoutes, ...overviewRoutes, ...aboutRoutes, ...exportRoutes, ...collectionRoutes, ...circleRoutes, ...lifeRoutes, ...legacyRoutes, ...farewellRoutes, ...adminRoutes]
const folder = mkdtempSync(join(tmpdir(), 'vestigia-test-'))
const files = join(tmpdir(), `vestigia-files-${randomUUID()}`)
let services: Services
let mongo: Awaited<ReturnType<typeof startMongo>>
let provider: Awaited<ReturnType<typeof startProvider>>
let db: Db
let base: string
let server: ReturnType<ReturnType<typeof createApp>['listen']>
let letters: Mail[] = []
let mailWorks = true
let knocks: string[] = []
let clock = Date.now()

before(async () => {
  provider = await startProvider()
  mongo = await startMongo(folder, 27100 + Math.floor(Math.random() * 800))
  const config = readConfig({ NODE_ENV: 'test', MONGO_URL: mongo.url, MONGO_DB: 'test', AI_DIR: 'nowhere', MIN_FREE_GB: '0' })
  config.assistant = true
  for (const name of ['google', 'microsoft'] as const) config.providers[name] = { issuer: `${provider.url}/${name}`, clientId: 'client', clientSecret: 'secret' }
  db = await openDb(config)
  const mailer = async (m: Mail) => { if (!mailWorks) throw new Error('down'); letters.push(m) }
  services = counted({ db, config, mailer, providers: createProviders(config), push: { key: 'key', knock: async (e) => { knocks.push(e); return e.endsWith('gone') ? 'gone' : 'sent' } }, storage: localStorage(files), now: () => new Date(clock) })
  server = createApp(services).listen(0, '127.0.0.1')
  await new Promise((r) => server.once('listening', r))
  base = `http://127.0.0.1:${(server.address() as AddressInfo).port}/api/v1`
})
after(async () => {
  server?.close()
  await provider?.stop()
  await db?.close()
  await mongo?.stop()
  rmSync(files, { recursive: true, force: true })
  rmSync(folder, { recursive: true, force: true, maxRetries: 5, retryDelay: 200 })
})
beforeEach(async () => {
  letters = []
  knocks = []
  jars.clear()
  browser = 'own'
  mailWorks = true
  provider.setWorks(true)
  clock = Date.now()
  rmSync(files, { recursive: true, force: true })
  await Promise.all([db.users, db.sessions, db.codes, db.events, db.chains, db.limits, db.identities, db.providerRequests, db.joins, db.cards, db.memories, db.media, db.uploads, db.erasures, db.notes, db.transcripts, db.insights, db.consents, db.jobs, db.bonds, db.invites, db.asks, db.abouts, db.collections, db.circles, db.legacies, db.deaths, db.uses, db.friendCards, db.friendRequests, db.news, db.devices, db.agents, db.agentClients, db.agentRequests, db.agentKeys, db.readings, db.treeLinks, db.feedbacks, db.ideas, db.testerNotes, db.counters, db.issued].map((c) => (c as unknown as Db['users']).deleteMany({})))
})

type Reply = { status: number; body: any; cookie: string; headers: Headers }
/** What a browser keeps between requests: the secret of the code it has asked for. A test may pretend to be another browser. */
const jars = new Map<string, string>()
let browser = 'own'
async function call(method: string, path: string, body?: unknown, cookie = '', origin: string | null = ORIGIN): Promise<Reply> {
  const kept = jars.get(browser)
  const r = await fetch(base + path, {
    method,
    headers: { ...(body === undefined ? {} : { 'Content-Type': 'application/json' }), ...(cookie || kept ? { Cookie: [cookie, kept].filter(Boolean).join('; ') } : {}), ...(origin ? { Origin: origin } : {}), 'User-Agent': 'Mozilla/5.0 (Windows NT 10.0) Chrome/140 Safari/537' },
    ...(body === undefined ? {} : { body: typeof body === 'string' ? body : JSON.stringify(body) }),
  })
  const asked = /^(__Host-)?asked=/
  for (const set of r.headers.getSetCookie()) if (asked.test(set)) { const value = set.split(';')[0]!; if (value.endsWith('=')) jars.delete(browser); else jars.set(browser, value) }
  return { status: r.status, body: await r.json(), cookie: r.headers.getSetCookie().find((c) => !asked.test(c))?.split(';')[0] ?? '', headers: r.headers }
}
const lastCode = () => letters.at(-1)!.text.match(/\d{6}/)![0]
async function signIn(email = 'anna@example.com') {
  assert.equal((await call('POST', '/auth/code', { email, language: 'en' })).status, 200)
  const reply = await call('POST', '/auth/verify', { email, code: lastCode(), language: 'en' })
  assert.equal(reply.status, 200)
  return reply
}
const wrongFor = (code: string) => (code === '000000' ? '111111' : '000000')

test('every protected route refuses a visitor without a session', async () => {
  const open = routes.filter((r) => r.who === 'anyone').map((r) => r.path)
  assert.deepEqual(open, ['/auth/code', '/auth/verify', '/auth/start', '/auth/card/sign-in', '/auth/card/look', '/auth/card/forgot', '/auth/join', '/auth/join/separate', '/auth/providers', '/auth/providers/:provider', '/auth/:provider/callback', '/invites/look', '/friends/look', '/tree/:token'])
  for (const r of routes.filter((r) => r.who !== 'anyone')) {
    for (const cookie of ['', 'session=made-up']) {
      const reply = await call(r.method.toUpperCase(), r.path.replace(':id', 'x').replace(':provider', 'google').replace(':n', '1').replace(':media', 'x').replace(':person', 'x').replace(':memory', 'x').replace(':photo', 'x'), r.method === 'get' ? undefined : {}, cookie)
      assert.deepEqual([reply.status, reply.body.error.code], [401, 'sign_in_required'], `${r.method} ${r.path}`)
    }
  }
})

test('a new person registers with a code and stays signed in', async () => {
  const first = await signIn(' Anna@Example.com ')
  assert.equal(first.body.is_new, true)
  assert.equal(first.body.user.email, 'anna@example.com')
  assert.match(first.headers.get('set-cookie')!, /HttpOnly/i)
  assert.match(first.headers.get('set-cookie')!, /SameSite=Lax/i)
  assert.equal((await call('GET', '/me', undefined, first.cookie)).body.user.id, first.body.user.id)
  const second = await signIn()
  assert.deepEqual([second.body.is_new, second.body.user.id], [false, first.body.user.id])
})

test('secrets are not stored in readable form', async () => {
  await call('POST', '/auth/code', { email: 'anna@example.com', language: 'en' })
  const code = lastCode()
  assert.ok(!JSON.stringify(await db.codes.find().toArray()).includes(code))
  const { cookie } = await call('POST', '/auth/verify', { email: 'anna@example.com', code, language: 'en' })
  assert.ok(!JSON.stringify(await db.sessions.find().toArray()).includes(cookie.split('=')[1]!))
  assert.ok(!JSON.stringify(await db.limits.find().toArray()).match(/anna|127\.0\.0\.1/))
})

test('a code works once, for its own address, and for 10 minutes', async () => {
  const email = 'anna@example.com'
  await call('POST', '/auth/code', { email, language: 'en' })
  const code = lastCode()
  assert.equal((await call('POST', '/auth/verify', { email: 'other@example.com', code, language: 'en' })).status, 401)
  assert.equal((await call('POST', '/auth/verify', { email, code, language: 'en' })).status, 200)
  assert.equal((await call('POST', '/auth/verify', { email, code, language: 'en' })).status, 401)
  await call('POST', '/auth/code', { email, language: 'en' })
  clock += 10 * 60_000 + 1
  assert.equal((await call('POST', '/auth/verify', { email, code: lastCode(), language: 'en' })).status, 401)
})

test('guessing a code stops after three attempts, even if they arrive together', async () => {
  const email = 'anna@example.com'
  await call('POST', '/auth/code', { email, language: 'en' })
  const code = lastCode()
  await Promise.all(Array.from({ length: 8 }, () => call('POST', '/auth/verify', { email, code: wrongFor(code), language: 'en' })))
  assert.equal((await call('POST', '/auth/verify', { email, code, language: 'en' })).status, 401)
})

test('somebody who knows the address can neither spoil the code that has just arrived nor hold the letters back for long', async () => {
  const email = 'anna@example.com'
  await call('POST', '/auth/code', { email, language: 'en' })
  const mine = lastCode()
  // Somebody else asks for codes to the same address and guesses, in another browser and from another network.
  browser = 'stranger'
  const away = (path: string, body: object) => fetch(base + path, { method: 'POST', headers: { 'Content-Type': 'application/json', Origin: ORIGIN, Cookie: jars.get('stranger') ?? '' }, body: JSON.stringify(body) })
  await call('POST', '/auth/code', { email, language: 'en' })
  const theirs = lastCode()
  for (let i = 0; i < 5; i++) await away('/auth/verify', { email, code: wrongFor(mine), language: 'en' })
  assert.equal((await call('POST', '/auth/verify', { email, code: mine, language: 'en' })).status, 401, 'my code does not open the other browser')
  // In my own browser the code still works.
  browser = 'own'
  assert.equal((await call('POST', '/auth/verify', { email, code: theirs === mine ? mine : theirs, language: 'en' })).status, 401, 'their code does not open mine')
  assert.equal((await call('POST', '/auth/verify', { email, code: mine, language: 'en' })).status, 200)
  // Without the secret of a browser no code is checked at all.
  assert.equal((await fetch(base + '/auth/verify', { method: 'POST', headers: { 'Content-Type': 'application/json', Origin: ORIGIN }, body: JSON.stringify({ email, code: mine, language: 'en' }) })).status, 401)
  assert.ok(!JSON.stringify(await db.codes.find().toArray()).includes((jars.get('own') ?? 'x').split('=')[1]!))
})

test('one code used twice at the same moment opens only one session', async () => {
  const email = 'anna@example.com'
  await call('POST', '/auth/code', { email, language: 'en' })
  const code = lastCode()
  const replies = await Promise.all([1, 2, 3].map(() => call('POST', '/auth/verify', { email, code, language: 'en' })))
  assert.equal(replies.filter((r) => r.status === 200).length, 1)
  assert.equal(await db.sessions.countDocuments(), 1)
})

test('codes cannot be requested endlessly', async () => {
  const ask = () => call('POST', '/auth/code', { email: 'anna@example.com', language: 'ru' })
  clock = Math.floor(clock / 3_600_000) * 3_600_000
  assert.deepEqual([(await ask()).status, (await ask()).status, (await ask()).status], [200, 200, 429])
  assert.equal(letters.length, 2)
  assert.match(letters[0]!.subject, /ваш код/)
  assert.match(letters[0]!.text, /в том же браузере/)
  // From one network four letters an hour; the next one comes after the hour.
  clock += 61_000
  assert.deepEqual([(await ask()).status, (await ask()).status], [200, 200])
  clock += 61_000
  assert.equal((await ask()).status, 429)
  clock += 3_600_000
  assert.equal((await ask()).status, 200)
})

test('an undelivered letter is reported', async () => {
  mailWorks = false
  assert.equal((await call('POST', '/auth/code', { email: 'anna@example.com', language: 'en' })).body.error.code, 'letter_not_sent')
})

test('requests from other sites are refused', async () => {
  const { cookie } = await signIn()
  for (const origin of ['https://evil.example', null]) {
    assert.equal((await call('PATCH', '/me', { version: 1, display_name: 'X' }, cookie, origin)).body.error.code, 'wrong_origin')
  }
})

test('the profile accepts only its own fields and notices parallel edits', async () => {
  const { cookie, body } = await signIn()
  const saved = await call('PATCH', '/me', { version: 1, display_name: ' Анна ', language: 'ru', name: '' }, cookie)
  assert.deepEqual([saved.status, saved.body.user.display_name, saved.body.user.name, saved.body.user.version], [200, 'Анна', null, 2])
  assert.equal((await call('PATCH', '/me', { version: 1, display_name: 'Old' }, cookie)).status, 409)
  for (const extra of [{ role: 'admin' }, { email: 'x@example.com' }, { quota_bytes: 1e15 }, { identity_status: 'verified' }, { display_name: ' ' }, { display_name: { $gt: '' } }]) {
    assert.equal((await call('PATCH', '/me', { version: 2, ...extra }, cookie)).status, 400, JSON.stringify(extra))
  }
  assert.equal((await db.users.findOne({ _id: body.user.id }))!.role, 'participant')
})

test('malformed input is refused without revealing internals', async () => {
  for (const body of ['{', { email: { $ne: null }, language: 'en' }, { email: 'no', language: 'en' }, { email: 'a@b.co', language: 'xx' }]) {
    const reply = await call('POST', '/auth/code', body)
    assert.deepEqual([reply.status, reply.body.error.code], [400, 'invalid_request'])
  }
  assert.equal((await call('GET', '/nothing')).status, 404)
})

test('people see and end only their own sessions', async () => {
  const anna = await signIn()
  const ivan = await signIn('ivan@example.com')
  const ivans = (await call('GET', '/auth/sessions', undefined, ivan.cookie)).body.items
  assert.deepEqual([ivans.length, ivans[0].current, ivans[0].device], [1, true, 'Chrome, Windows'])
  assert.equal((await call('DELETE', `/auth/sessions/${ivans[0].id}`, {}, anna.cookie)).status, 404)
  assert.equal((await call('GET', '/me', undefined, ivan.cookie)).status, 200)
  assert.equal((await call('DELETE', '/auth/sessions/current', {}, ivan.cookie)).status, 200)
  assert.equal((await call('GET', '/me', undefined, ivan.cookie)).status, 401)
})

test('a device in use stays signed in, a forgotten one does not', async () => {
  const { cookie } = await signIn()
  const day = 24 * 3_600_000
  for (let i = 0; i < 3; i++) {
    clock += 170 * day
    const reply = await call('GET', '/me', undefined, cookie)
    assert.deepEqual([reply.status, reply.cookie], [200, cookie])
  }
  assert.equal((await call('GET', '/me', undefined, cookie)).headers.get('set-cookie'), null)
  clock += 180 * day + 1
  assert.equal((await call('GET', '/me', undefined, cookie)).status, 401)
})

test('the event log is private, paged, and contains no personal data', async () => {
  const anna = await signIn()
  await signIn('ivan@example.com')
  await call('PATCH', '/me', { version: 1, display_name: 'Secret Name' }, anna.cookie)
  const page = await call('GET', '/me/events?limit=2', undefined, anna.cookie)
  assert.deepEqual(page.body.items.map((e: any) => e.type), ['ProfileChanged', 'SignedIn'])
  const rest = await call('GET', `/me/events?limit=2&cursor=${page.body.next_cursor}`, undefined, anna.cookie)
  assert.deepEqual([rest.body.items.map((e: any) => e.type), rest.body.next_cursor], [['UserJoined'], null])
  assert.doesNotMatch(JSON.stringify(await db.events.find().toArray()), /Secret Name|example\.com/)
})

test('identifiers keep the order in which they were made', () => {
  const at = Date.now()
  const ids = Array.from({ length: 2000 }, () => newId(at))
  assert.deepEqual([...ids].sort(), ids)
  assert.equal(new Set(ids).size, ids.length)
  assert.match(ids[0]!, /^[0-9a-f]{8}-[0-9a-f]{4}-7[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/)
})

test('a changed or missing event is noticed', async () => {
  const { body, cookie } = await signIn()
  const chain = userChain(body.user.id)
  await call('PATCH', '/me', { version: 1, display_name: 'A' }, cookie)
  assert.equal(await findDamage(db, chain), null)
  await db.events.updateOne({ chain, seq: 2 }, { $set: { type: 'Forged' } })
  assert.equal(await findDamage(db, chain), 2)
  await db.events.updateOne({ chain, seq: 2 }, { $set: { type: 'SignedIn' } })
  await db.events.deleteOne({ chain, seq: 3 })
  assert.equal(await findDamage(db, chain), 3)
})

test('simultaneous events form one unbroken chain', async () => {
  const add = () => db.transaction((tx) => record(db, tx, { chain: 'public', type: 'Test', actor: { kind: 'system', id: null }, subject: { kind: 'test', id: '1' }, at: new Date() }))
  await add()
  await Promise.all(Array.from({ length: 12 }, add))
  assert.equal(await db.events.countDocuments({ chain: 'public' }), 13)
  assert.equal(await findDamage(db, 'public'), null)
})

test('a failed change leaves no event behind', async () => {
  await assert.rejects(db.transaction(async (tx) => {
    await record(db, tx, { chain: 'public', type: 'Test', actor: { kind: 'system', id: null }, subject: { kind: 'test', id: '1' }, at: new Date() })
    throw new Error('stop')
  }))
  assert.equal(await db.events.countDocuments(), 0)
})

test('deleting an account needs a fresh confirmation and erases everything', async () => {
  const { cookie } = await signIn()
  await signIn('ivan@example.com')
  clock += 11 * 60_000
  assert.equal((await call('DELETE', '/me', {}, cookie)).body.error.code, 'confirmation_required')
  await call('POST', '/auth/code', { email: 'anna@example.com', language: 'en' })
  assert.equal((await call('POST', '/auth/confirm', { code: wrongFor(lastCode()) }, cookie)).status, 401)
  assert.equal((await call('POST', '/auth/confirm', { code: lastCode() }, cookie)).status, 200)
  assert.equal((await call('DELETE', '/me', {}, cookie)).status, 200)
  assert.equal((await call('GET', '/me', undefined, cookie)).status, 401)
  assert.deepEqual([await db.users.countDocuments(), await db.sessions.countDocuments(), await db.chains.countDocuments()], [1, 1, 1])
})

test('production refuses to start without its secrets', () => {
  const good = { NODE_ENV: 'production', APP_SECRET: 'x'.repeat(32), MASTER_KEY: Buffer.alloc(32, 7).toString('base64'), RESEND_API_KEY: 'key', APP_ORIGIN: 'https://app.example' }
  assert.equal(readConfig(good).production, true)
  for (const broken of [{ PHONE_ORIGIN: 'https://192.168.1.2:5174' }, { MASTER_KEY: undefined }, { MASTER_KEY: 'c2hvcnQ=' }, { APP_SECRET: undefined }, { RESEND_API_KEY: undefined }, { APP_ORIGIN: 'http://app.example' }]) assert.throws(() => readConfig({ ...good, ...broken }))
})

const GMAIL: Person = { sub: 'g-1', email: 'Anna@gmail.com', email_verified: true, name: 'Anna Petrova' }
const OUTLOOK: Person = { sub: 'm-1', email: 'anna@outlook.com', name: 'Anna' }
type Trip = { outcome: string | null; cookie: string; join: string; query: string; asked: string }
async function comeBack(name: string, query: string, sent: string): Promise<Pick<Trip, 'outcome' | 'cookie' | 'join'>> {
  const r = await fetch(`${base}/auth/${name}/callback${query}`, { redirect: 'manual', headers: { Cookie: sent } })
  assert.equal(r.status, 303)
  const target = new URL(r.headers.get('location')!)
  assert.equal(target.origin, ORIGIN)
  const cookies = r.headers.getSetCookie().map((c) => c.split(';')[0]!)
  const session = cookies.find((c) => /^session=./.test(c))
  return { outcome: target.searchParams.get('sign_in'), cookie: session ?? '', join: cookies.find((c) => /^join=./.test(c)) ?? '' }
}
async function through(name: 'google' | 'microsoft', person: Person, cookie = '', path = '/auth/providers/'): Promise<Trip> {
  const start = await call('POST', path + name, { language: 'ru' }, cookie)
  assert.equal(start.status, 200, JSON.stringify(start.body))
  const query = provider.agree(start.body.url, person)
  return { ...(await comeBack(name, query, `${cookie}; ${start.cookie}`)), query, asked: start.cookie }
}

test('a person signs in with Google without any letters', async () => {
  const first = await through('google', GMAIL)
  assert.equal(first.outcome, 'done')
  const { user } = (await call('GET', '/me', undefined, first.cookie)).body
  assert.deepEqual([user.email, user.name, user.language, user.display_name], ['anna@gmail.com', 'Anna Petrova', 'ru', ''])
  const again = await through('google', { ...GMAIL, email: 'renamed@gmail.com' })
  assert.equal((await call('GET', '/me', undefined, again.cookie)).body.user.id, user.id)
  assert.deepEqual([letters.length, await db.users.countDocuments()], [0, 1])
})

test('Google joins the account that already has the same mailbox', async () => {
  const byMail = await signIn('anna@gmail.com')
  const byGoogle = await through('google', GMAIL)
  assert.equal((await call('GET', '/me', undefined, byGoogle.cookie)).body.user.id, byMail.body.user.id)
  assert.deepEqual((await call('GET', '/auth/methods', undefined, byMail.cookie)).body.providers, [
    { name: 'google', available: true, linked: true, label: 'anna@gmail.com' },
    { name: 'microsoft', available: true, linked: false, label: null },
  ])
})

test('an address that is not beyond doubt never opens an existing account', async () => {
  await signIn('anna@example.com')
  for (const [name, person] of [
    ['google', { sub: 'x1', email: 'anna@example.com', email_verified: true }],
    ['google', { sub: 'x2', email: 'anna@example.com', email_verified: false, hd: 'example.com' }],
    ['microsoft', { sub: 'x3', email: 'Anna@Example.com', email_verified: true }],
  ] as const) {
    const trip = await through(name, person)
    assert.deepEqual([trip.outcome, trip.cookie], ['email_taken', ''])
  }
  assert.deepEqual([await db.users.countDocuments(), await db.identities.countDocuments()], [1, 0])
})

test('several people can have accounts without email', async () => {
  const one = await through('microsoft', OUTLOOK)
  const two = await through('microsoft', { sub: 'm-2' })
  assert.deepEqual([one.outcome, two.outcome], ['done', 'done'])
  assert.equal((await call('GET', '/me', undefined, one.cookie)).body.user.email, null)
  assert.equal((await call('POST', '/auth/confirm', { code: '123456' }, two.cookie)).body.error.code, 'wrong_code')
})

test('the answer of a provider works once, in the same browser, and for ten minutes', async () => {
  const start = await call('POST', '/auth/providers/google', { language: 'en' })
  const query = provider.agree(start.body.url, GMAIL)
  assert.equal((await comeBack('google', query, '')).outcome, 'failed')
  assert.equal((await comeBack('google', query, 'provider=someone-else')).outcome, 'failed')
  assert.equal((await comeBack('microsoft', query, start.cookie)).outcome, 'failed')
  assert.equal((await comeBack('google', query, start.cookie)).outcome, 'done')
  assert.equal((await comeBack('google', query, start.cookie)).outcome, 'failed')

  const late = await call('POST', '/auth/providers/google', { language: 'en' })
  clock += 10 * 60_000 + 1
  assert.equal((await comeBack('google', provider.agree(late.body.url, GMAIL), late.cookie)).outcome, 'failed')
})

test('forged answers are refused', async () => {
  for (const change of [{ nonce: 'other' }, { aud: 'another-site' }, { iss: 'https://evil.example' }, { exp: 1 }]) {
    const trip = await through('google', { ...GMAIL, ...change })
    assert.deepEqual([trip.outcome, trip.cookie], ['failed', ''], JSON.stringify(change))
  }
  assert.equal(await db.users.countDocuments(), 0)
})

test('changing your mind or a silent provider is not a disaster', async () => {
  const start = await call('POST', '/auth/providers/google', { language: 'en' })
  const state = new URL(start.body.url).searchParams.get('state')
  assert.equal((await comeBack('google', `?error=access_denied&state=${state}`, start.cookie)).outcome, 'cancelled')
  const next = await call('POST', '/auth/providers/google', { language: 'en' })
  provider.setWorks(false)
  assert.equal((await comeBack('google', provider.agree(next.body.url, GMAIL), next.cookie)).outcome, 'failed')
  assert.equal((await call('POST', '/auth/providers/unknown', { language: 'en' })).status, 400)
})

test('a sign-in service is added only by the owner, after confirmation, and to one account', async () => {
  const anna = await signIn()
  const ivan = await signIn('ivan@example.com')
  const add = '/auth/methods/'
  assert.equal((await through('microsoft', OUTLOOK, anna.cookie, add)).outcome, 'linked')
  assert.equal((await through('microsoft', OUTLOOK, ivan.cookie, add)).outcome, 'linked_elsewhere')
  assert.equal((await through('microsoft', { sub: 'm-9' }, anna.cookie, add)).outcome, 'linked_elsewhere')

  const start = await call('POST', `${add}google`, {}, anna.cookie)
  const query = provider.agree(start.body.url, GMAIL)
  assert.equal((await comeBack('google', query, `${ivan.cookie}; ${start.cookie}`)).outcome, 'failed')
  assert.equal(await db.identities.countDocuments(), 1)
  clock += 11 * 60_000
  assert.equal((await call('POST', `${add}google`, {}, anna.cookie)).body.error.code, 'confirmation_required')
})

test('confirmation through a provider needs the same account', async () => {
  const { cookie } = await through('microsoft', OUTLOOK)
  clock += 11 * 60_000
  const confirm = '/auth/confirm/'
  assert.equal((await call('POST', `${confirm}google`, {}, cookie)).status, 404)
  assert.equal((await through('microsoft', { sub: 'm-2' }, cookie, confirm)).outcome, 'other_account')
  assert.equal((await call('DELETE', '/me', {}, cookie)).status, 403)
  assert.equal((await through('microsoft', OUTLOOK, cookie, confirm)).outcome, 'confirmed')
  assert.equal((await call('DELETE', '/me', {}, cookie)).status, 200)
  assert.deepEqual([await db.users.countDocuments(), await db.identities.countDocuments(), await db.events.countDocuments()], [0, 0, 0])
})

test('the last way to sign in cannot be removed, even by two requests at once', async () => {
  const { cookie } = await through('microsoft', OUTLOOK)
  assert.equal((await call('DELETE', '/auth/methods/microsoft', {}, cookie)).body.error.code, 'last_method')
  assert.equal((await through('google', { sub: 'g-2' }, cookie, '/auth/methods/')).outcome, 'linked')
  const both = await Promise.all(['google', 'microsoft'].map((p) => call('DELETE', `/auth/methods/${p}`, {}, cookie)))
  assert.deepEqual(both.map((r) => r.status).sort(), [200, 409])
  assert.equal(await db.identities.countDocuments(), 1)
})

test('email can be added or changed with a code sent to the new address', async () => {
  await signIn('ivan@example.com')
  const { cookie } = await through('microsoft', OUTLOOK)
  await call('POST', '/auth/code', { email: 'new@example.com', language: 'en' })
  assert.equal((await call('POST', '/auth/email', { email: 'new@example.com', code: wrongFor(lastCode()) }, cookie)).status, 401)
  assert.equal((await call('POST', '/auth/email', { email: 'new@example.com', code: lastCode() }, cookie)).body.user.email, 'new@example.com')
  clock += 60_000
  await call('POST', '/auth/code', { email: 'ivan@example.com', language: 'en' })
  assert.equal((await call('POST', '/auth/email', { email: 'ivan@example.com', code: lastCode() }, cookie)).body.error.code, 'email_taken')
  assert.equal((await call('DELETE', '/auth/methods/microsoft', {}, cookie)).status, 200)
  const log = (await call('GET', '/me/events', undefined, cookie)).body.items.map((e: any) => e.type)
  assert.deepEqual(log, ['SignInMethodRemoved', 'EmailChanged', 'SignedIn', 'UserJoined'])
  assert.doesNotMatch(JSON.stringify(await db.events.find().toArray()), /example\.com|outlook/)
})

const YANDEX: Person = { sub: 'g-7', email: 'Anna@yandex.ru', email_verified: true, name: 'Anna' }
const verify = async (email: string, cookie = '') => {
  clock += 60_000
  await call('POST', '/auth/code', { email, language: 'en' })
  return call('POST', '/auth/verify', { email, code: lastCode(), language: 'en' }, cookie)
}

test('only exactly the same address joins accounts', async () => {
  const google = await through('google', { ...GMAIL, email: 'anna.petrova@gmail.com' })
  const id = (await call('GET', '/me', undefined, google.cookie)).body.user.id
  assert.equal((await verify('Anna.Petrova@gmail.com')).body.user.id, id)
  for (const email of ['annapetrova@gmail.com', 'anna.petrova+vestigia@gmail.com', 'anna.petrova@googlemail.com']) {
    const reply = await verify(email)
    assert.equal(reply.body.is_new, true, email)
    assert.notEqual(reply.body.user.id, id, email)
  }
})

test('email first, then an outside account on the same mailbox: a code joins them', async () => {
  const mail = await signIn('anna@yandex.ru')
  const trip = await through('google', YANDEX)
  assert.equal(trip.outcome, 'email_taken')
  assert.deepEqual((await call('GET', '/auth/join', undefined, trip.join)).body, { email: 'anna@yandex.ru', provider: 'google' })
  assert.deepEqual((await call('GET', '/auth/join')).body, { email: null, provider: null })
  const reply = await verify('anna@yandex.ru', trip.join)
  assert.deepEqual([reply.body.joined, reply.body.user.id], [true, mail.body.user.id])
  const next = await through('google', YANDEX)
  assert.deepEqual([next.outcome, await db.users.countDocuments()], ['done', 1])
})

test('an outside account first, then email: signing in there joins them', async () => {
  const first = await through('microsoft', { sub: 'm-1', email: 'anna@yandex.ru' })
  const id = (await call('GET', '/me', undefined, first.cookie)).body.user.id
  const reply = await verify('anna@yandex.ru')
  assert.deepEqual([reply.body.user, reply.body.join_with], [null, ['microsoft']])
  const join = reply.headers.getSetCookie().find((c) => c.startsWith('join='))!.split(';')[0]!
  const trip = await through('microsoft', { sub: 'm-1', email: 'anna@yandex.ru' }, join)
  const { user } = (await call('GET', '/me', undefined, trip.cookie)).body
  assert.deepEqual([trip.outcome, user.id, user.email], ['joined', id, 'anna@yandex.ru'])
  assert.deepEqual([(await verify('anna@yandex.ru')).body.user.id, await db.users.countDocuments()], [id, 1])
})

test('half of a proof gives nothing to a stranger', async () => {
  // A stranger claims Anna's address in an outside account; Anna can still have an account of her own.
  await through('microsoft', { sub: 'stranger', email: 'anna@yandex.ru' })
  const reply = await verify('anna@yandex.ru')
  const join = reply.headers.getSetCookie().find((c) => c.startsWith('join='))!.split(';')[0]!
  assert.equal(reply.headers.getSetCookie().some((c) => c.startsWith('session=')), false)
  assert.equal((await call('GET', '/me', undefined, join)).status, 401)
  const own = await call('POST', '/auth/join/separate', { language: 'en' }, join)
  assert.deepEqual([own.body.is_new, own.body.user.email], [true, 'anna@yandex.ru'])
  assert.equal((await call('POST', '/auth/join/separate', { language: 'en' }, join)).body.error.code, 'wrong_code')

  // The stranger's half cannot be attached with a code for another mailbox, or after a quarter of an hour.
  const claim = await through('google', { sub: 'stranger-2', email: 'anna@yandex.ru', email_verified: true })
  assert.equal(claim.outcome, 'email_taken')
  assert.equal((await verify('ivan@example.com', claim.join)).body.joined, false)
  const late = await through('google', { sub: 'stranger-2', email: 'anna@yandex.ru', email_verified: true })
  clock += 15 * 60_000
  assert.equal((await verify('anna@yandex.ru', late.join)).body.joined, false)
  assert.equal(await db.identities.countDocuments(), 1)
})

const DAY = 24 * 3_600_000
async function startWithCard(name = 'Мария') {
  const reply = await call('POST', '/auth/start', { language: 'ru' })
  assert.equal(reply.status, 200)
  assert.equal((await call('PATCH', '/me', { version: reply.body.user.version, display_name: name }, reply.cookie)).status, 200)
  return { cookie: reply.cookie, card: reply.body.card.number as string, token: reply.body.card.token as string, id: reply.body.user.id as string }
}
const cardOf = async (cookie: string) => (await call('GET', '/auth/methods', undefined, cookie)).body.card

test('a person without email gets an account and comes back with a card', async () => {
  const { cookie, card, token, id } = await startWithCard()
  assert.match(card, /^\d{12}$/)
  assert.deepEqual(await cardOf(cookie), { state: 'unsaved', ready_at: null, only: true, secret: false, entry_at: null })
  await call('POST', '/auth/card/saved', {}, cookie)
  assert.equal((await cardOf(cookie)).state, 'saved')
  const written = card.replace(/(.{4})(?=.)/g, '$1 - ')
  for (const shown of [{ number: written, name: 'мария' }, { token }]) {
    const back = await call('POST', '/auth/card/sign-in', shown)
    assert.equal((await call('GET', '/me', undefined, back.cookie)).body.user.id, id)
  }
  const stored = JSON.stringify([await db.cards.find().toArray(), await db.events.find().toArray()])
  assert.ok(!stored.includes(card) && !stored.includes(token))
})

test('nobody leaves without a way back', async () => {
  const { cookie } = await startWithCard()
  await startStory(cookie)
  assert.equal((await call('DELETE', '/auth/sessions/current', {}, cookie)).body.error.code, 'card_first')
  await call('POST', '/auth/card/saved', {}, cookie)
  assert.equal((await call('DELETE', '/auth/sessions/current', {}, cookie)).status, 200)
})

test('whoever only looked in without email leaves with one press, and nothing is left behind', async () => {
  const { cookie } = await startWithCard()
  // A story on the way from the device would be lost with the account.
  assert.equal((await call('DELETE', '/auth/sessions/current', { unsent: true }, cookie)).body.error.code, 'card_first')
  assert.equal((await call('DELETE', '/auth/sessions/current', {}, cookie)).status, 200)
  assert.equal((await call('GET', '/me', undefined, cookie)).status, 401)
  assert.deepEqual(await Promise.all([db.users, db.cards, db.sessions, db.events].map((c) => (c as unknown as Db['users']).countDocuments())), [0, 0, 0, 0])
})

test('a person may leave without the card if they insist, and their stories stay', async () => {
  const { cookie } = await startWithCard()
  await tell(cookie)
  assert.equal((await call('DELETE', '/auth/sessions/current', { without_card: true }, cookie)).status, 200)
  assert.equal((await call('GET', '/me', undefined, cookie)).status, 401)
  assert.deepEqual([await db.users.countDocuments(), await db.memories.countDocuments()], [1, 1])
})

test('card numbers cannot be guessed, and accounts cannot be made in bulk', async () => {
  clock = Math.floor(clock / 3_600_000) * 3_600_000
  const { card } = await startWithCard()
  const slip = card.slice(0, 11) + ((Number(card[11]) + 1) % 10)
  for (const wrong of [slip, '', '1234', '000000000000', 'x'.repeat(12)]) {
    assert.equal((await call('POST', '/auth/card/sign-in', { number: wrong, name: 'Мария' })).body.error.code, 'wrong_card', wrong)
  }
  for (let i = 0; i < 25; i++) await call('POST', '/auth/card/sign-in', { number: slip })
  assert.equal((await call('POST', '/auth/card/sign-in', { number: card, name: 'Мария' })).status, 429)
  for (let i = 0; i < 9; i++) await startWithCard()
  assert.equal((await call('POST', '/auth/start', { language: 'ru' })).status, 429)
})

test('the digits open an account only together with the present name', async () => {
  const { cookie, card, token, id } = await startWithCard('Алёна Петрова')
  await call('POST', '/auth/card/lost', {}, cookie)
  const enter = (shown: object) => call('POST', '/auth/card/sign-in', shown)
  const unknown = await enter({ number: '000000000000', name: 'Алёна' })
  for (const name of [undefined, '', ' - ', 'Мария', 'Алёна Мария', 'Ал', 'Мария Алёна Петрова']) {
    const reply = await enter({ number: card, name })
    assert.equal(reply.status, 401, String(name))
    assert.deepEqual([reply.body.error.code, reply.body.error.message], [unknown.body.error.code, unknown.body.error.message])
  }
  assert.equal((await cardOf(cookie)).state, 'lost')
  for (const name of ['Алёна', 'АЛЕНА', ' алена  петрова ', 'Петрова, Алёна', 'Алёна Петрова Ивановна']) assert.equal((await enter({ number: card, name })).body.user?.id, id, name)
  const { version } = (await call('GET', '/me', undefined, cookie)).body.user
  await call('PATCH', '/me', { version, display_name: 'Анна-Мария', name: 'Анна Соколова' }, cookie)
  assert.equal((await enter({ number: card, name: 'Алёна' })).status, 401)
  for (const name of ['анна мария', 'Соколова']) assert.equal((await enter({ number: card, name })).body.user?.id, id, name)
  assert.equal((await enter({ token })).body.user.id, id)
})

const enterWith = (shown: object) => call('POST', '/auth/card/sign-in', shown)

test('a secret name is asked for both with the QR code and with the digits', async () => {
  clock = Math.floor(clock / DAY) * DAY + 3_600_000
  const { cookie, card, token, id } = await startWithCard('Мария')
  const set = (secret: string, hint = '') => call('PUT', '/auth/card/secret', { secret, hint }, cookie)
  assert.equal((await set('мария')).body.error.code, 'secret_known')
  assert.equal((await set('Мурка', 'звали Мур-ка')).body.error.code, 'hint_tells')
  assert.equal((await set('!!!')).body.error.code, 'invalid_request')
  assert.equal((await set('Мурка Ёлкина', 'как звала бабушка')).body.secret, true)
  const stored = JSON.stringify([await db.cards.find().toArray(), await db.events.find().toArray()])
  assert.doesNotMatch(stored, /Мурка|бабушка|муркаелкина/)

  const digits = { number: card, name: 'Мария' }
  for (const shown of [{ token }, digits]) {
    assert.deepEqual([(await enterWith(shown)).status, (await enterWith(shown)).body.error.code], [403, 'secret_needed'])
    assert.deepEqual((await call('POST', '/auth/card/look', shown)).body, { secret: true, hint: 'как звала бабушка', can_wait: true, entry_at: null })
    assert.equal((await enterWith({ ...shown, secret: 'мурка-елкина' })).body.user.id, id)
  }
  // The digits without the name on the card tell nothing about the secret.
  for (const path of ['sign-in', 'look', 'forgot']) assert.equal((await call('POST', `/auth/card/${path}`, { number: card, name: 'Ольга', secret: 'Мурка Ёлкина' })).body.error.code, 'wrong_card')

  for (let i = 0; i < 5; i++) assert.equal((await enterWith({ token, secret: 'Мурка' })).body.error.code, 'wrong_secret')
  assert.equal((await enterWith({ token, secret: 'Мурка Ёлкина' })).body.error.code, 'too_many_secrets')
  clock += DAY
  assert.equal((await enterWith({ token, secret: 'Мурка Ёлкина' })).status, 200)

  // Later the secret name is changed only after a confirmation; a new card keeps it.
  await call('POST', '/auth/card/saved', {}, cookie)
  assert.equal((await set('Белка')).body.error.code, 'confirmation_required')
  await call('POST', '/auth/confirm', { token }, cookie)
  const next = (await call('POST', '/auth/card', {}, cookie)).body.card
  assert.equal((await enterWith({ token: next.token })).body.error.code, 'secret_needed')
  assert.equal((await enterWith({ token: next.token, secret: 'Мурка Ёлкина' })).status, 200)
  assert.equal((await set('')).body.secret, false)
  assert.equal((await enterWith({ token: next.token })).status, 200)
})

test('a forgotten secret name lets the card in after a week, unless the owner objects', async () => {
  const { cookie, token, id } = await startWithCard()
  await call('PUT', '/auth/card/secret', { secret: 'Белка', hint: '' }, cookie)
  await call('POST', '/auth/card/saved', {}, cookie)
  const forgot = () => call('POST', '/auth/card/forgot', { token })
  const asked = (await forgot()).body.entry_at
  assert.equal(Date.parse(asked), clock + 7 * DAY)
  clock += 3 * DAY
  assert.equal((await forgot()).body.entry_at, asked)
  assert.equal((await cardOf(cookie)).entry_at, asked)
  assert.equal((await enterWith({ token })).body.error.code, 'secret_needed')
  assert.equal((await call('DELETE', '/auth/card/forgot', undefined, cookie)).body.entry_at, null)
  clock += 5 * DAY
  assert.equal((await enterWith({ token })).body.error.code, 'secret_needed')

  // An old request does not leave the door open for ever.
  await forgot()
  clock += 22 * DAY
  assert.equal((await enterWith({ token })).body.error.code, 'secret_needed')
  await forgot()
  clock += 8 * DAY
  assert.equal((await enterWith({ token, secret: 'Стрелка' })).body.error.code, 'wrong_secret')
  assert.equal((await enterWith({ token })).body.user.id, id)
  assert.deepEqual([(await cardOf(cookie)).secret, (await cardOf(cookie)).entry_at], [false, null])
})

test('the owner stops a thief who waits with the card by making a new one at once', async () => {
  const { cookie, token } = await startWithCard()
  await call('PUT', '/auth/card/secret', { secret: 'Белка', hint: '' }, cookie)
  await call('POST', '/auth/card/saved', {}, cookie)
  clock += DAY
  assert.equal((await call('POST', '/auth/card', {}, cookie)).status, 403)
  await call('POST', '/auth/card/forgot', { token })
  assert.deepEqual((await newsFor({ cookie })).map((n) => n.kind), ['card'])
  const next = await call('POST', '/auth/card', {}, cookie)
  assert.deepEqual(await newsFor({ cookie }), [])
  assert.equal(next.status, 200)
  assert.equal((await cardOf(cookie)).entry_at, null)
  clock += 8 * DAY
  assert.equal((await enterWith({ token })).body.error.code, 'wrong_card')
  assert.equal((await enterWith({ token: next.body.card.token })).body.error.code, 'secret_needed')
})

test('whoever has another way to sign in needs no waiting, so a thief gets none either', async () => {
  const { cookie } = await signIn()
  await call('PATCH', '/me', { version: (await call('GET', '/me', undefined, cookie)).body.user.version, display_name: 'Анна' }, cookie)
  const { token } = (await call('POST', '/auth/card', {}, cookie)).body.card
  await call('PUT', '/auth/card/secret', { secret: 'Белка', hint: '' }, cookie)
  assert.equal((await call('POST', '/auth/card/look', { token })).body.can_wait, false)
  assert.equal((await call('POST', '/auth/card/forgot', { token })).status, 400)
  // The same if the other way was added while somebody waited.
  await db.cards.updateMany({}, { $set: { asked_at: new Date(clock - 8 * DAY) } })
  assert.equal((await enterWith({ token })).body.error.code, 'secret_needed')
})

test('the card for friends lets people ask, and its owner decides', async () => {
  const [mary, peter, olga] = [await startWithCard('Мария'), await startWithCard('Пётр'), await startWithCard('Ольга')]
  const cardFor = async (who: { cookie: string }, method = 'GET') => (await call(method, '/friend-card', method === 'POST' ? {} : undefined, who.cookie)).body.link.split('/#friend=')[1] as string
  const token = await cardFor(mary)
  assert.equal(await cardFor(mary), token)
  assert.doesNotMatch(JSON.stringify(await db.friendCards.find().toArray()), new RegExp(token))
  assert.equal((await enterWith({ token })).body.error.code, 'wrong_card')
  const look = async (cookie = '') => (await call('POST', '/friends/look', { token }, cookie)).body
  assert.deepEqual(await look(), { name: 'Мария', state: 'new' })
  assert.equal((await look(mary.cookie)).state, 'own')
  assert.equal((await call('POST', '/friends/ask', { token }, mary.cookie)).status, 400)

  const ask = async (who: { cookie: string }, value = token) => (await call('POST', '/friends/ask', { token: value }, who.cookie)).body.state
  const waiting = async (who: { cookie: string }) => (await call('GET', '/friends/requests', undefined, who.cookie)).body.items.map((r: { name: string }) => r.name)
  const people = async (who: { cookie: string }) => (await call('GET', '/people', undefined, who.cookie)).body.items.map((p: { name: string }) => p.name)
  assert.deepEqual([await ask(peter), await ask(peter), await ask(olga)], ['asked', 'asked', 'asked'])
  assert.deepEqual(await waiting(mary), ['Пётр', 'Ольга'])
  assert.deepEqual([await people(mary), await people(peter)], [[], []])
  assert.equal((await call('POST', '/asks', { to: mary.id, text: 'Как вы познакомились?' }, peter.cookie)).status, 404)

  assert.equal((await call('POST', `/friends/requests/${mary.id}`, {}, peter.cookie)).status, 404)
  await call('POST', `/friends/requests/${peter.id}`, {}, mary.cookie)
  assert.deepEqual([await people(mary), await people(peter), (await look(peter.cookie)).state], [['Пётр'], ['Мария'], 'close'])

  // A refusal is quiet and lasts, but the one who refused may change their mind.
  await call('DELETE', `/friends/requests/${olga.id}`, undefined, mary.cookie)
  assert.deepEqual([await ask(olga), await waiting(mary)], ['asked', []])
  assert.equal((await call('POST', `/friends/requests/${olga.id}`, {}, mary.cookie)).status, 404)
  assert.equal(await ask(mary, await cardFor(olga)), 'asked')
  assert.equal(await ask(olga), 'close')
  assert.deepEqual(await people(mary), ['Пётр', 'Ольга'])
  assert.equal(await db.friendRequests.countDocuments(), 0)

  const next = await cardFor(mary, 'POST')
  assert.notEqual(next, token)
  assert.equal((await call('POST', '/friends/look', { token })).body.error.code, 'friend_card_old')
  assert.deepEqual(await people(mary), ['Пётр', 'Ольга'])
  await call('POST', '/auth/confirm', { token: mary.token }, mary.cookie)
  assert.equal((await call('DELETE', '/me', {}, mary.cookie)).status, 200)
  assert.equal(await db.friendCards.countDocuments({ _id: mary.id }), 0)
})

test('an account does not help to find out whether a card exists', async () => {
  const anna = await startWithCard()
  const ivan = await startWithCard('Иван')
  await call('POST', '/auth/card/lost', {}, ivan.cookie)
  const answers = await Promise.all([{ number: ivan.card }, { token: ivan.token }, { number: '000000000000' }].map((shown) => call('POST', '/auth/confirm', shown, anna.cookie)))
  assert.deepEqual(answers.map((a) => [a.status, a.body.error.code, a.body.error.message]), Array(3).fill([answers[2]!.status, 'wrong_card', answers[2]!.body.error.message]))
  assert.equal((await cardOf(ivan.cookie)).state, 'lost')
})

test('a card confirms its owner and nobody else', async () => {
  const anna = await startWithCard()
  const ivan = await startWithCard()
  await call('POST', '/auth/card/saved', {}, anna.cookie)
  clock += 11 * 60_000
  assert.equal((await call('POST', '/auth/card', {}, anna.cookie)).status, 403)
  assert.equal((await call('POST', '/auth/confirm', { number: ivan.card }, anna.cookie)).body.error.code, 'wrong_card')
  assert.equal((await call('POST', '/auth/confirm', { token: anna.token }, anna.cookie)).status, 200)
  const next = (await call('POST', '/auth/card', {}, anna.cookie)).body.card
  assert.equal((await call('POST', '/auth/card/sign-in', { number: anna.card, name: 'Мария' })).status, 401)
  assert.equal((await call('POST', '/auth/card/sign-in', { token: anna.token })).status, 401)
  assert.equal((await call('POST', '/auth/card/sign-in', { token: next.token })).status, 200)
  assert.equal((await call('DELETE', '/me', {}, anna.cookie)).status, 200)
  assert.equal(await db.cards.countDocuments(), 1)
})

test('a card that was never written down can be made again', async () => {
  const { cookie } = await startWithCard()
  clock += DAY
  assert.equal((await call('POST', '/auth/card', {}, cookie)).status, 200)
})

test('a lost card is replaced after a week, and the owner can stop it', async () => {
  const { cookie, card } = await startWithCard()
  await call('POST', '/auth/card/saved', {}, cookie)
  clock += DAY
  assert.equal((await call('POST', '/auth/card/lost', {}, cookie)).body.state, 'lost')
  clock += 6 * DAY
  await call('POST', '/auth/card/lost', {}, cookie)
  assert.equal((await call('POST', '/auth/card', {}, cookie)).status, 403)
  assert.equal((await call('DELETE', '/auth/card/lost', {}, cookie)).body.state, 'saved')
  clock += 2 * DAY
  assert.equal((await call('POST', '/auth/card', {}, cookie)).status, 403)

  await call('POST', '/auth/card/lost', {}, cookie)
  await call('POST', '/auth/card/sign-in', { number: card, name: 'Мария' })
  assert.equal((await cardOf(cookie)).state, 'saved')
  await call('POST', '/auth/card/lost', {}, cookie)
  clock += 7 * DAY
  assert.equal((await call('POST', '/auth/card', {}, cookie)).status, 200)
  assert.equal((await call('POST', '/auth/card/sign-in', { number: card, name: 'Мария' })).status, 401)
})

test('the short way for a lost card is closed to accounts with another way to confirm', async () => {
  const { cookie } = await signIn()
  await call('POST', '/auth/card', {}, cookie)
  clock += 11 * 60_000
  assert.equal((await call('POST', '/auth/card', {}, cookie)).status, 403)
  assert.equal((await call('POST', '/auth/card/lost', {}, cookie)).status, 403)
})

test('a saved card counts as a way to sign in, an unsaved one does not', async () => {
  const { cookie } = await through('microsoft', { sub: 'm-1' })
  await call('POST', '/auth/card', {}, cookie)
  assert.equal((await call('DELETE', '/auth/methods/microsoft', {}, cookie)).body.error.code, 'last_method')
  await call('POST', '/auth/card/saved', {}, cookie)
  assert.equal((await call('DELETE', '/auth/methods/microsoft', {}, cookie)).status, 200)
})

const sha = (b: Buffer) => createHash('sha256').update(b).digest('hex')
async function sendPart(cookie: string, upload: string, n: number, body: Buffer, hash = sha(body)) {
  const r = await fetch(`${base}/uploads/${upload}/parts/${n}`, { method: 'PUT', headers: { Cookie: cookie, Origin: ORIGIN, 'X-Part-SHA256': hash, 'Content-Type': 'application/octet-stream' }, body: new Uint8Array(body) })
  return { status: r.status, body: await r.json() as any }
}
async function startStory(cookie: string, kind: 'audio' | 'video' = 'audio') {
  const { memory } = (await call('POST', '/memories', { client_id: randomUUID(), language: 'ru', recorded_at: new Date(clock) }, cookie)).body
  const upload = await call('POST', `/memories/${memory.id}/uploads`, { kind, mime: `${kind}/webm`, client_id: randomUUID() }, cookie)
  assert.equal(upload.status, 200, JSON.stringify(upload.body))
  return { memory: memory.id as string, upload: upload.body.id as string }
}
async function tell(cookie: string, parts = [randomBytes(200_000), randomBytes(70_000), randomBytes(5)]) {
  const story = await startStory(cookie)
  for (const [i, p] of parts.entries()) assert.equal((await sendPart(cookie, story.upload, i + 1, p)).status, 200)
  const done = await call('POST', `/uploads/${story.upload}/complete`, { parts: parts.length, duration_ms: 12_000 }, cookie)
  assert.equal(done.status, 200, JSON.stringify(done.body))
  return { ...story, whole: Buffer.concat(parts), saved: done.body.memory }
}
const listen = async (cookie: string, story: { memory: string; upload: string }, range?: string) => {
  const r = await fetch(`${base}/memories/${story.memory}/media/${story.upload}`, { headers: { Cookie: cookie, ...(range ? { Range: range } : {}) } })
  return { status: r.status, headers: r.headers, bytes: Buffer.from(await r.arrayBuffer()) }
}
const allFiles = () => (existsSync(files) ? readdirSync(files, { recursive: true, withFileTypes: true }).filter((f) => f.isFile()).map((f) => join(f.parentPath, f.name)) : [])
const usedBytes = async (cookie: string) => (await call('GET', '/me', undefined, cookie)).body.user.used_bytes

test('a story comes back exactly as it was told, and can be played from any place', async () => {
  const { cookie } = await signIn()
  const story = await tell(cookie)
  assert.deepEqual([story.saved.status, story.saved.media[0].sha256, story.saved.access.level], ['saved', sha(story.whole), 'private'])
  const full = await listen(cookie, story)
  assert.ok(full.bytes.equals(story.whole))
  assert.deepEqual([full.headers.get('content-type'), full.headers.get('x-content-type-options')], ['audio/webm', 'nosniff'])
  for (const [range, from, to] of [['bytes=0-0', 0, 1], ['bytes=65535-65536', 65535, 65537], ['bytes=100000-', 100000, undefined], ['bytes=-7', -7, undefined], ['bytes=131072-196607', 131072, 196608]] as const) {
    const part = await listen(cookie, story, range)
    assert.equal(part.status, 206, range)
    assert.ok(part.bytes.equals(story.whole.subarray(from, to)), range)
  }
  assert.equal((await listen(cookie, story, 'bytes=999999-')).status, 416)
  assert.equal(await usedBytes(cookie), story.whole.length)
  assert.equal(allFiles().length, 1)
  assert.equal(await findDamage(db, userChain((await call('GET', '/me', undefined, cookie)).body.user.id)), null)
})

test('files on the disk are unreadable, and a changed one is not played', async () => {
  const { cookie } = await signIn()
  const words = Buffer.from('My first memory is the smell of apples. '.repeat(5000))
  const story = await tell(cookie, [words])
  const [file] = allFiles()
  const stored = readFileSync(file!)
  assert.ok(!stored.includes('apples'))
  stored[100_000]! ^= 1
  writeFileSync(file!, stored)
  await assert.rejects(listen(cookie, story))
  assert.equal((await listen(cookie, story, 'bytes=0-99')).status, 206)
})

test('nobody else can see, change, play, or finish a memory', async () => {
  const anna = await signIn()
  const ivan = await signIn('ivan@example.com')
  const story = await tell(anna.cookie)
  const open = await startStory(anna.cookie)
  const memory = `/memories/${story.memory}`
  for (const [method, path, body] of [
    ['GET', memory], ['PATCH', memory, { version: 1, title: 'x' }], ['DELETE', memory, {}], ['POST', `${memory}/restore`, {}],
    ['POST', `/memories/${open.memory}/uploads`, { kind: 'audio', mime: 'audio/webm', client_id: randomUUID() }], ['GET', `${memory}/assistant`],
    ['PUT', `${memory}/consents`, { assistant: true }], ['POST', `${memory}/confirm`, { facts: [] }], ['POST', `${memory}/assistant/skip`, { question_id: randomUUID() }],
    ['PUT', `${memory}/transcript`, { media_id: story.upload, version: 1, texts: [] }], ['POST', `/uploads/${open.upload}/complete`, { parts: 1, duration_ms: 1 }],
    ['POST', `/uploads/${story.upload}/complete`, { parts: 3, duration_ms: 1 }],
  ] as const) assert.equal((await call(method, path, body, ivan.cookie)).status, 404, `${method} ${path}`)
  assert.equal((await listen(ivan.cookie, story)).status, 404)
  assert.equal((await listen('', story)).status, 401)
  assert.equal((await sendPart(ivan.cookie, open.upload, 1, Buffer.from('x'))).status, 404)
  assert.equal((await call('GET', '/memories', undefined, ivan.cookie)).body.items.length, 0)
})

test('repeated and simultaneous requests do no harm', async () => {
  const { cookie } = await signIn()
  const client_id = randomUUID()
  const create = () => call('POST', '/memories', { client_id, language: 'en', recorded_at: new Date(clock) }, cookie)
  const [a, b] = await Promise.all([create(), create()])
  assert.equal(a!.body.memory.id, b!.body.memory.id)
  const begin = () => call('POST', `/memories/${a!.body.memory.id}/uploads`, { kind: 'audio', mime: 'audio/webm', client_id }, cookie)
  const [x, y] = await Promise.all([begin(), begin()])
  assert.equal(x!.body.id, y!.body.id)
  const part = randomBytes(100_000)
  const sent = await Promise.all([1, 2, 3].map(() => sendPart(cookie, x!.body.id, 1, part)))
  assert.deepEqual(sent.map((r) => r.status), [200, 200, 200])
  assert.equal(await usedBytes(cookie), part.length)
  assert.equal((await sendPart(cookie, x!.body.id, 1, randomBytes(10))).body.error.code, 'part_differs')
  const finish = () => call('POST', `/uploads/${x!.body.id}/complete`, { parts: 1, duration_ms: 3000 }, cookie)
  await Promise.all([finish(), finish()])
  const last = await finish()
  assert.deepEqual([last.status, last.body.memory.status], [200, 'saved'])
  assert.deepEqual([await db.media.countDocuments(), (await db.events.find({ type: 'MemoryCreated' }).toArray()).length], [1, 1])
})

test('damaged, missing, huge, and strange parts are refused', async () => {
  const { cookie } = await signIn()
  const story = await startStory(cookie)
  assert.equal((await sendPart(cookie, story.upload, 1, Buffer.from('abc'), sha(Buffer.from('abd')))).body.error.code, 'hash_mismatch')
  assert.equal((await sendPart(cookie, story.upload, 1, Buffer.alloc(0))).status, 400)
  assert.equal((await sendPart(cookie, story.upload, 0, Buffer.from('a'))).status, 400)
  assert.equal((await sendPart(cookie, story.upload, 2, Buffer.from('b'))).status, 200)
  assert.equal((await call('POST', `/uploads/${story.upload}/complete`, { parts: 2, duration_ms: 3000 }, cookie)).body.error.code, 'parts_missing')
  assert.equal((await sendPart(cookie, story.upload, 1, Buffer.from('a'))).status, 200)
  assert.equal((await call('POST', `/uploads/${story.upload}/complete`, { parts: 2, duration_ms: 3000 }, cookie)).status, 200)
  assert.equal((await listen(cookie, story)).bytes.toString(), 'ab')
  const other = await startStory(cookie)
  assert.equal((await call('POST', `/memories/${other.memory}/uploads`, { kind: 'audio', mime: 'text/html', client_id: randomUUID() }, cookie)).status, 400)
})

test('the space of a person has a limit', async () => {
  const { cookie, body } = await signIn()
  await db.users.updateOne({ _id: body.user.id }, { $set: { quota_bytes: 1000 } })
  const story = await startStory(cookie)
  const two = await Promise.all([1, 2].map((n) => sendPart(cookie, story.upload, n, randomBytes(600))))
  assert.deepEqual(two.map((r) => r.status).sort(), [200, 413])
  assert.equal(await usedBytes(cookie), 600)
})

test('a story whose device went silent is saved by the server', async () => {
  const { cookie } = await signIn()
  const story = await startStory(cookie)
  for (const [n, text] of [[1, 'one '], [2, 'two '], [4, 'four']] as const) await sendPart(cookie, story.upload, n, Buffer.from(text))
  const silent = await startStory(cookie)
  await tidyUp(services)
  assert.equal((await call('GET', '/memories', undefined, cookie)).body.items.length, 0)
  clock += DAY + 1
  await tidyUp(services)
  const { items } = (await call('GET', '/memories', undefined, cookie)).body
  assert.deepEqual(items.map((m: any) => m.id), [story.memory])
  assert.equal((await listen(cookie, story)).bytes.toString(), 'one two ')
  assert.equal(await usedBytes(cookie), 8)
  assert.equal(await db.memories.countDocuments({ _id: silent.memory }), 0)
  assert.equal(allFiles().length, 1)
})

test('a deleted memory can be restored for two weeks and is then gone for good', async () => {
  const { cookie } = await signIn()
  const story = await tell(cookie)
  const path = `/memories/${story.memory}`
  assert.equal((await call('DELETE', path, {}, cookie)).body.memory.status, 'deleted')
  assert.equal((await listen(cookie, story)).status, 404)
  assert.equal((await call('GET', '/memories?deleted=true', undefined, cookie)).body.items.length, 1)
  clock += 13 * DAY
  await tidyUp(services)
  assert.equal((await call('POST', `${path}/restore`, {}, cookie)).body.memory.status, 'saved')
  assert.ok((await listen(cookie, story)).bytes.equals(story.whole))
  await call('DELETE', path, {}, cookie)
  clock += 14 * DAY + 1
  await tidyUp(services)
  assert.equal((await call('POST', `${path}/restore`, {}, cookie)).status, 404)
  assert.deepEqual([allFiles().length, await usedBytes(cookie), await db.media.countDocuments(), await db.erasures.countDocuments()], [0, 0, 0, 0])
})

test('titles are edited carefully, and the list has pages', async () => {
  const { cookie } = await signIn()
  const one = await tell(cookie, [Buffer.from('1')])
  clock += 1000
  const two = await tell(cookie, [Buffer.from('2')])
  const saved = await call('PATCH', `/memories/${one.memory}`, { version: 1, title: ' Бабушкин сад ' }, cookie)
  assert.deepEqual([saved.body.memory.title, saved.body.memory.version], ['Бабушкин сад', 2])
  assert.equal((await call('PATCH', `/memories/${one.memory}`, { version: 1, title: 'x' }, cookie)).status, 409)
  assert.equal((await call('PATCH', `/memories/${one.memory}`, { version: 2, status: 'draft' }, cookie)).status, 400)
  const first = (await call('GET', '/memories?limit=1', undefined, cookie)).body
  assert.equal(first.items[0].id, two.memory)
  assert.deepEqual((await call('GET', `/memories?limit=1&cursor=${first.next_cursor}`, undefined, cookie)).body.items.map((m: any) => m.id), [one.memory])
  assert.doesNotMatch(JSON.stringify(await db.events.find().toArray()), /Бабушкин/)
})

test('an erased account takes its recordings with it', async () => {
  const anna = await signIn()
  const ivan = await signIn('ivan@example.com')
  await tell(anna.cookie)
  const open = await startStory(anna.cookie)
  await sendPart(anna.cookie, open.upload, 1, Buffer.from('half'))
  const kept = await tell(ivan.cookie)
  assert.equal((await call('DELETE', '/me', {}, anna.cookie)).status, 200)
  assert.deepEqual([allFiles().length, await db.memories.countDocuments(), await db.media.countDocuments(), await db.uploads.countDocuments()], [1, 1, 1, 0])
  assert.ok((await listen(ivan.cookie, kept)).bytes.equals(kept.whole))
})

test('four digits confirm the owner, with few attempts and only in their own account', async () => {
  clock = Math.floor(clock / DAY) * DAY + 12 * 3_600_000
  const { cookie, card, token } = await startWithCard()
  await call('POST', '/auth/card/saved', {}, cookie)
  clock += 11 * 60_000
  const confirm = (last_digits: string) => call('POST', '/auth/confirm', { last_digits }, cookie)
  const last = card.slice(-4)
  const wrong = last === '0000' ? '1111' : '0000'
  assert.equal((await confirm(wrong)).body.error.code, 'wrong_card')
  assert.equal((await confirm(last)).status, 200)
  assert.equal((await call('POST', '/auth/card/sign-in', { number: last, name: 'Мария' })).status, 401)
  for (let i = 0; i < 4; i++) await confirm(wrong)
  assert.equal((await confirm(last)).status, 429)
  assert.equal((await call('POST', '/auth/confirm', { token }, cookie)).status, 200)
})

const SAID = ['Меня зовут Мария, я родилась в 1948 году в деревне Сосновка.', 'Мой отец Иван Петрович работал плотником.', 'Самое первое, что я помню, это бабушкин сад.']
const spoken = (texts = SAID): Segment[] => texts.map((text, i) => ({ start_ms: i * 5000, end_ms: i * 5000 + 4000, text }))
/** Stand-ins for the models: they say what the test tells them and remember what they were given. */
function helpers(options: { said?: string[]; facts?: object; next?: string[]; note?: (last: string) => string; during?: () => Promise<unknown>; fail?: boolean; awake?: boolean } = {}) {
  const got = { sound: [] as Buffer[], since: [] as (Since | undefined)[], spoken: [] as string[], texts: [] as string[], tasks: [] as string[], turns: [] as string[][], noted: [] as string[][] }
  return {
    got,
    ears: { of: () => ({ name: 'test', version: '1' }), async listen(audio: AsyncIterable<Buffer>, language: string, since?: Since) {
      got.since.push(since)
      got.spoken.push(language)
      const pieces: Buffer[] = []
      for await (const p of audio) pieces.push(p)
      got.sound.push(Buffer.concat(pieces))
      await options.during?.()
      if (options.fail) throw new Error('no luck')
      // While someone is speaking, one more phrase is finished every time.
      if (since?.more) return { segments: [{ start_ms: since.from_ms, end_ms: since.from_ms + 12_000, text: `Фраза ${since.from_ms / 1000}.` }], upto_ms: since.from_ms + 12_000 }
      return { segments: spoken(options.said), upto_ms: 15_000 }
    } },
    mind: { name: 'test', version: '1', rest() {}, stayAwake: () => Boolean(options.awake), async next(task: string, turns: { role: string; content: string }[], max: number, form?: object) {
      const said = turns.map((x) => x.content)
      if (form) { got.noted.push(said); return JSON.stringify({ told: options.note?.(said.at(-3)!) ?? '' }) }
      got.turns.push(said)
      return max === 1 ? '' : options.next?.shift() ?? ''
    }, async answer(task: string, text: string, form: any) {
      got.tasks.push(task)
      got.texts.push(text)
      return options.facts ?? {
        title: '«Бабушкин сад»', places: [{ name: 'Сосновка', quote: 'в деревне Сосновка' }], dates: [{ when: '1948', quote: 'я родилась в 1948 году' }],
        people: [{ name: 'Иван Петрович', relation: 'отец', quote: 'Мой отец Иван Петрович' }, { name: 'Пётр', relation: 'брат', quote: 'мой брат Пётр' }],
      }
    } },
  }
}
async function work(h = helpers()) { while (await workOnce(services, h)); return h }
const assistant = async (cookie: string, memory: string) => (await call('GET', `/memories/${memory}/assistant`, undefined, cookie)).body
const allow = (cookie: string, memory: string, yes = true, remember = false) => call('PUT', `/memories/${memory}/consents`, { assistant: yes, remember }, cookie)

test('the assistant hears nothing until it is allowed to', async () => {
  const { cookie } = await signIn()
  const story = await tell(cookie)
  const h = await work()
  assert.deepEqual([h.got.sound.length, (await assistant(cookie, story.memory)).asked_before], [0, false])
  await allow(cookie, story.memory, false)
  await work(h)
  assert.deepEqual([h.got.sound.length, (await assistant(cookie, story.memory)).asked_before], [0, true])
  assert.equal((await allow(cookie, story.memory)).body.state, 'listening')
  await work(h)
  assert.ok(h.got.sound[0]!.equals(story.whole))
  const state = await assistant(cookie, story.memory)
  assert.deepEqual([state.state, state.title, state.question, state.transcript[0].segments.length], ['idle', 'Бабушкин сад', null, 3], 'the assistant asks only in a conversation')
  assert.deepEqual(state.facts.map((f: any) => [f.kind, f.value, f.note, f.source, f.confirmed_by_author]), [['person', 'Иван Петрович', 'отец', 'ai', false], ['place', 'Сосновка', '', 'ai', false], ['date', '1948', '', 'ai', false]])
  assert.equal(state.facts[0].quote.start_ms, 5000)
})

test('what the assistant knows is unreadable in the database and its logs', async () => {
  const { cookie } = await signIn()
  const story = await tell(cookie)
  await allow(cookie, story.memory)
  await work()
  const everything = JSON.stringify(await Promise.all([db.transcripts, db.insights, db.jobs, db.events, db.consents, db.media].map((c) => (c as unknown as Db['users']).find().toArray())))
  assert.doesNotMatch(everything, /Сосновк|Петрович|саду/)
})

test('things that were not said are thrown away', () => {
  const story = [{ media_id: 'm', transcript_id: 't', version: 1, kind: 'machine' as const, segments: spoken([...SAID, 'В 66 году мы переехали.']) }]
  const facts = checkFacts({
    title: '',
    people: [{ name: 'Иван Петрович', relation: 'дед', quote: 'мой отец иван петрович работал' }, { name: 'Алексей', relation: 'муж', quote: 'Мой отец Иван Петрович' }, { name: 'Мария', relation: '', quote: 'меня зовут Мария' }, { name: 'мария', relation: '', quote: 'зовут Мария' }],
    places: [{ name: 'Вологда', quote: 'под Вологдой' }, { name: 'Сосновка', quote: '' }],
    dates: [{ when: '1947 год', quote: 'я родилась в 1948 году' }, { when: '1947', quote: 'я родилась в 1948 году' }, { when: '1948 год', quote: 'в 1948 году' }, { when: '1966', quote: 'в 66 году мы переехали' }],
  }, story)
  assert.deepEqual(facts.map((f) => [f.value, f.note]), [['Иван Петрович', ''], ['Мария', ''], ['1948 год', ''], ['1966', '']])
})

test('an answer is recorded into the same memory', async () => {
  const mary = await named('mary@example.com', 'Мария')
  const { cookie } = mary
  const story = await tell(cookie)
  await call('PUT', `/memories/${story.memory}/talk`, { on: true }, cookie)
  await work(helpers({ next: ['Каким человеком был ваш отец?'] }))
  const { question } = await assistant(cookie, story.memory)
  const client_id = randomUUID()
  const begin = () => call('POST', `/memories/${story.memory}/uploads`, { kind: 'audio', mime: 'audio/webm', client_id, question_id: question.id }, cookie)
  const upload = (await begin()).body.id
  await sendPart(cookie, upload, 1, Buffer.from('answer'))
  const done = await call('POST', `/uploads/${upload}/complete`, { parts: 1, duration_ms: 3000 }, cookie)
  assert.deepEqual(done.body.memory.media.map((m: any) => m.question), [null, 'Каким человеком был ваш отец?'])
  assert.deepEqual([(await begin()).body.done, (await begin()).body.id], [true, upload])
  assert.equal((await assistant(cookie, story.memory)).question, null)
})

test('a story has no questions of the assistant, also after the conversation and for those asked earlier', async () => {
  const mary = await named('mary@example.com', 'Мария')
  const { cookie } = mary
  const story = await tell(cookie)
  await allow(cookie, story.memory)
  const h = await work()
  assert.deepEqual([(await assistant(cookie, story.memory)).question, h.got.turns.length], [null, 0])
  await call('PUT', `/memories/${story.memory}/talk`, { on: true }, cookie)
  await work(helpers({ next: ['Кто сажал яблони?'] }))
  assert.equal((await assistant(cookie, story.memory)).question.text, 'Кто сажал яблони?')
  await call('PUT', `/memories/${story.memory}/talk`, { on: false }, cookie)
  await work()
  assert.equal((await assistant(cookie, story.memory)).question, null)
})

test('questions written by people are only about what was said', () => {
  assert.deepEqual(fitting('ru', 'Мы писали друг другу. Он садился у лесопилки.', []), QUESTIONS.ru.filter(([clues]) => !clues).map(([, ask]) => ask))
  assert.deepEqual(fitting('ru', 'Мой отец любил море, а ёлку мы ставили сами.', ['Каким вам запомнилось море?']), ['Как в вашей семье готовились к праздникам?', 'Каким человеком был ваш отец?'])
  assert.deepEqual(fitting('en', 'My sister and I flew over the seaweed on New Year\'s Eve.', []), ['How did your family get ready for celebrations?', 'What did you like to do together with your sister?'])
  for (const list of Object.values(QUESTIONS)) for (const [clues, ask] of list) {
    assert.match(ask, /\?$/)
    if (clues) assert.equal(fitting(list === QUESTIONS.ru ? 'ru' : 'en', clues.replaceAll('*', '').replaceAll('_', ' '), []).includes(ask), true, ask)
  }
})

test('facts become the words of the author only after they are confirmed', async () => {
  const { cookie } = await signIn()
  const story = await tell(cookie)
  await allow(cookie, story.memory)
  await work()
  const [father, village] = (await assistant(cookie, story.memory)).facts
  const facts = [{ id: father.id, kind: 'person', value: father.value, note: father.note }, { id: village.id, kind: 'place', value: 'Сосновка под Вологдой' }, { kind: 'date', value: 'осень' }]
  const state = (await call('POST', `/memories/${story.memory}/confirm`, { facts }, cookie)).body
  assert.deepEqual(state.facts.map((f: any) => [f.value, f.source, f.confirmed_by_author]), [['Иван Петрович', 'ai', true], ['Сосновка под Вологдой', 'author', true], ['осень', 'author', true]])
  assert.ok(state.confirmed_at)
  await allow(cookie, story.memory)
  await work()
  const after = (await assistant(cookie, story.memory)).facts
  assert.deepEqual(after.filter((f: any) => f.confirmed_by_author).length, 3)
  assert.equal(after.filter((f: any) => f.value === 'Иван Петрович').length, 1)
})

test('a corrected text is used instead of the machine one, which is kept', async () => {
  const { cookie } = await signIn()
  const story = await tell(cookie)
  await allow(cookie, story.memory)
  await work()
  const put = (version: number, texts: string[]) => call('PUT', `/memories/${story.memory}/transcript`, { media_id: story.upload, version, texts }, cookie)
  const fixed = [SAID[0]!, 'Мой отец Иван Петрович был столяром.', SAID[2]!]
  assert.equal((await put(1, ['one'])).status, 400)
  assert.equal((await put(1, fixed)).body.transcript[0].segments[1].text, fixed[1])
  assert.equal((await put(1, fixed)).status, 409)
  await allow(cookie, story.memory)
  const h = await work()
  assert.match(h.got.texts[0]!, /столяром/)
  assert.deepEqual((await db.transcripts.find().sort({ version: 1 }).toArray()).map((t) => t.kind), ['machine', 'corrected'])
})

test('failures are repeated a few times and never harm the recording', async () => {
  const { cookie } = await signIn()
  const story = await tell(cookie)
  await allow(cookie, story.memory)
  const h = helpers({ fail: true })
  for (let i = 0; i < 5; i++) { await work(h); clock += 10 * 60_000 }
  assert.equal(h.got.sound.length, 3)
  assert.equal((await assistant(cookie, story.memory)).state, 'failed')
  assert.ok((await listen(cookie, story)).bytes.equals(story.whole))
  await allow(cookie, story.memory)
  await work()
  assert.equal((await assistant(cookie, story.memory)).transcript.length, 1)
})

test('the last answer counts even if the clock goes back', async () => {
  const { cookie } = await signIn()
  const story = await tell(cookie)
  await allow(cookie, story.memory)
  clock -= 60 * 60_000
  assert.equal((await allow(cookie, story.memory, false)).body.allowed, false)
  assert.equal((await allow(cookie, story.memory)).body.allowed, true)
})

test('changing your mind or deleting the story while the assistant listens leaves no text behind', async () => {
  const { cookie } = await signIn()
  for (const during of [(m: string) => allow(cookie, m, false), (m: string) => call('DELETE', `/memories/${m}`, {}, cookie)]) {
    const story = await tell(cookie)
    await allow(cookie, story.memory)
    await work(helpers({ during: () => during(story.memory) }))
    assert.deepEqual([await db.transcripts.countDocuments(), await db.insights.countDocuments()], [0, 0])
  }
})

test('"always" covers new stories, and erasing takes the texts away', async () => {
  const { cookie } = await signIn()
  const first = await tell(cookie)
  await allow(cookie, first.memory, true, true)
  const second = await tell(cookie)
  await work()
  assert.equal((await assistant(cookie, second.memory)).transcript.length, 1)
  await call('DELETE', `/memories/${first.memory}`, {}, cookie)
  clock += 15 * DAY
  await tidyUp(services)
  assert.deepEqual([await db.transcripts.countDocuments(), await db.insights.countDocuments(), await db.consents.countDocuments()], [1, 1, 2])
  const again = await signIn()
  assert.equal((await call('DELETE', '/me', {}, again.cookie)).status, 200)
  assert.deepEqual([await db.transcripts.countDocuments(), await db.insights.countDocuments(), await db.consents.countDocuments(), await db.jobs.countDocuments()], [0, 0, 0, 0])
})

test('an answer that never arrived does not take the story with it', async () => {
  const { cookie } = await signIn()
  const story = await tell(cookie)
  const upload = (await call('POST', `/memories/${story.memory}/uploads`, { kind: 'audio', mime: 'audio/webm', client_id: randomUUID() }, cookie)).body.id
  await sendPart(cookie, upload, 2, randomBytes(50))
  clock += 2 * DAY
  await tidyUp(services)
  assert.ok((await listen(cookie, story)).bytes.equals(story.whole))
  assert.deepEqual([await usedBytes(cookie), await db.uploads.countDocuments()], [story.whole.length, 0])
})

async function named(email: string, display_name: string) {
  const { cookie, body } = await signIn(email)
  await call('PATCH', '/me', { version: body.user.version, display_name }, cookie)
  return { cookie, id: body.user.id as string }
}
type Someone = Awaited<ReturnType<typeof named>>
const invite = async (from: Someone) => (await call('POST', '/invites', {}, from.cookie)).body.link.split('/#invite=')[1] as string
async function family() {
  const [mary, peter] = [await named('mary@example.com', 'Мария'), await named('peter@example.com', 'Пётр')]
  assert.equal((await call('POST', '/invites/accept', { token: await invite(peter) }, mary.cookie)).status, 200)
  return { mary, peter }
}
const ask = (from: Someone, to: Someone, text = 'Каким был прадедушка?', about?: string) => call('POST', '/asks', { to: to.id, text, ...(about ? { about } : {}) }, from.cookie)
const share = (owner: Someone, memory: string, to: Someone, method = 'PUT') => call(method, `/memories/${memory}/access/${to.id}`, {}, owner.cookie)
const get = async (who: Someone, path: string) => (await call('GET', path, undefined, who.cookie)).body
const newsFor = async (who: { cookie: string }) => (await get(who as Someone, '/news')).items as { id: string; kind: string; text: string; memory: { id: string } | null }[]
const device = (who: { cookie: string }, name: string, method = 'PUT') => call(method, '/devices', { endpoint: `https://fcm.googleapis.com/fcm/send/${name}` }, who.cookie)
const soon = async (fn: () => boolean) => { for (let i = 0; i < 100 && !fn(); i++) await new Promise((r) => setTimeout(r, 20)) }
async function answer(who: Someone, question_id: string, memory?: string) {
  memory ??= (await call('POST', '/memories', { client_id: randomUUID(), language: 'ru', recorded_at: new Date(clock) }, who.cookie)).body.memory.id as string
  const upload = (await call('POST', `/memories/${memory}/uploads`, { kind: 'audio', mime: 'audio/webm', client_id: randomUUID(), question_id }, who.cookie)).body.id as string
  await sendPart(who.cookie, upload, 1, Buffer.from('He was kind'))
  const done = await call('POST', `/uploads/${upload}/complete`, { parts: 1, duration_ms: 3000 }, who.cookie)
  assert.equal(done.status, 200)
  return { memory, upload, saved: done.body.memory }
}

test('an invitation joins exactly two people, once', async () => {
  const [mary, peter, stranger] = [await named('mary@example.com', 'Мария'), await named('peter@example.com', 'Пётр'), await named('x@example.com', 'Чужой')]
  const token = await invite(peter)
  assert.doesNotMatch(JSON.stringify(await db.invites.find().toArray()), new RegExp(token))
  assert.deepEqual((await call('POST', '/invites/look', { token })).body, { name: 'Пётр', state: 'new' })
  assert.equal((await call('POST', '/invites/look', { token }, peter.cookie)).body.state, 'own')
  assert.equal((await call('POST', '/invites/accept', { token }, peter.cookie)).status, 400)
  const both = await Promise.all([mary, stranger].map((p) => call('POST', '/invites/accept', { token }, p.cookie)))
  assert.deepEqual(both.map((r) => r.status).sort(), [200, 409])
  assert.equal((await get(peter, '/people')).items.length, 1)
  assert.equal((await call('POST', '/invites/look', { token })).body.error.code, 'invite_used')
  const late = await invite(peter)
  clock += 15 * DAY
  assert.equal((await call('POST', '/invites/accept', { token: late }, stranger.cookie)).body.error.code, 'invite_used')
})

test('a question from someone close is answered with a story, and the author decides whether to open it', async () => {
  const { mary, peter } = await family()
  assert.equal((await ask(peter, mary)).status, 200)
  assert.doesNotMatch(JSON.stringify(await db.asks.find().toArray()), /прадедушка/)
  const [question] = (await get(mary, '/asks')).to_me
  assert.deepEqual([question.text, question.person.name], ['Каким был прадедушка?', 'Пётр'])
  const story = await answer(mary, question.id)
  assert.deepEqual([story.saved.media[0].question, story.saved.media[0].question_by], ['Пётр: Каким был прадедушка?', 'Пётр'])
  assert.deepEqual([(await get(mary, '/asks')).to_me.length, (await get(peter, '/asks')).from_me[0].answer], [0, null])
  assert.equal((await listen(peter.cookie, story)).status, 404)
  assert.deepEqual((await get(mary, `/memories/${story.memory}/access`)).people.map((p: any) => [p.name, p.open, p.waiting]), [['Пётр', false, true]])

  await share(mary, story.memory, peter)
  await share(mary, story.memory, peter)
  assert.equal((await listen(peter.cookie, story)).bytes.toString(), 'He was kind')
  assert.equal((await get(peter, '/asks')).from_me[0].answer.id, story.memory)
  const [heard] = (await get(peter, '/memories?shared=true')).items
  assert.deepEqual([heard.owner.name, heard.heard, 'description' in heard], ['Мария', false, false])
  assert.equal((await get(peter, '/memories')).items.length, 0)
  await call('POST', `/memories/${story.memory}/heard`, {}, peter.cookie)
  assert.ok((await get(mary, `/memories/${story.memory}/access`)).people[0].heard_at)

  await share(mary, story.memory, peter, 'DELETE')
  assert.deepEqual([(await listen(peter.cookie, story)).status, (await get(peter, '/memories?shared=true')).items.length], [404, 0])
})

test('whoever may hear a story may read it too, and nobody else', async () => {
  const { mary, peter } = await family()
  const stranger = await named('x@example.com', 'Чужой')
  await ask(peter, mary)
  const [{ id }] = (await get(mary, '/asks')).to_me
  const story = await answer(mary, id)
  const path = `/memories/${story.memory}`
  const page = async (who: Someone) => (await call('GET', path, undefined, who.cookie)).body
  await share(mary, story.memory, peter)
  assert.equal((await page(peter)).memory.media[0].words, null, 'there is no text until the assistant has been called')

  await allow(mary.cookie, story.memory)
  await work()
  const [part] = (await assistant(mary.cookie, story.memory)).transcript
  const read = (await page(peter)).memory
  assert.deepEqual(read.media[0].words, { corrected: false, segments: part.segments })
  assert.deepEqual(['description' in read, 'facts' in read, 'when' in read], [false, false, false])
  assert.deepEqual((await get(peter, `/asks/${id}`)).recording.words, read.media[0].words)

  // What the author has corrected takes the place of what the machine heard.
  const texts = part.segments.map((x: any, i: number) => (i ? x.text : 'Так было на самом деле.'))
  await call('PUT', `${path}/transcript`, { media_id: part.media_id, version: part.version, texts }, mary.cookie)
  const after = (await page(peter)).memory.media[0].words
  assert.deepEqual([after.corrected, after.segments.map((x: any) => x.text)], [true, texts])
  assert.doesNotMatch(JSON.stringify(await page(peter)), new RegExp(part.segments[0].text.replace(/[.?]/g, '.')))

  assert.doesNotMatch(JSON.stringify(await page(stranger)), /Так было/)
  assert.equal((await call('GET', `${path}/assistant`, undefined, peter.cookie)).status, 404)
  await share(mary, story.memory, peter, 'DELETE')
  assert.doesNotMatch(JSON.stringify([await page(peter), await get(peter, `/asks/${id}`)]), /Так было/)
})

test('a listener may only listen', async () => {
  const { mary, peter } = await family()
  const story = await tell(mary.cookie)
  await share(mary, story.memory, peter)
  const memory = `/memories/${story.memory}`
  for (const [method, path, body] of [
    ['PATCH', memory, { version: 1, title: 'x' }], ['DELETE', memory, {}], ['POST', `${memory}/uploads`, { kind: 'audio', mime: 'audio/webm', client_id: randomUUID() }],
    ['GET', `${memory}/assistant`], ['PUT', `${memory}/consents`, { assistant: true }], ['POST', `${memory}/confirm`, { facts: [] }], ['PUT', `${memory}/transcript`, { media_id: story.upload, version: 1, texts: [] }],
    ['GET', `${memory}/access`], ['PUT', `${memory}/access/${peter.id}`, {}], ['DELETE', `${memory}/access/${peter.id}`, {}],
  ] as const) assert.equal((await call(method, path, body, peter.cookie)).status, 404, `${method} ${path}`)
  assert.equal((await call('GET', memory, undefined, peter.cookie)).status, 200)
  await call('DELETE', memory, {}, mary.cookie)
  assert.equal((await call('GET', memory, undefined, peter.cookie)).status, 404)
  assert.equal((await listen(peter.cookie, story)).status, 404)
})

test('strangers can neither ask nor be given a story, and questions lead nowhere else', async () => {
  const { mary, peter } = await family()
  const stranger = await named('x@example.com', 'Чужой')
  const story = await tell(mary.cookie)
  assert.equal((await ask(stranger, mary)).status, 404)
  assert.equal((await share(mary, story.memory, stranger)).status, 404)
  assert.equal((await ask(peter, mary, 'А что было потом?', story.memory)).status, 404)
  for (const bad of ['Напиши на a@b.ru', 'Смотри http://x.ru', 'Позвони +7 (900) 123-45-67']) assert.equal((await ask(peter, mary, bad)).body.error.code, 'no_contacts', bad)
  for (let i = 0; i < 10; i++) assert.equal((await ask(peter, mary, `Как вы жили в 1941-1945 годах? ${i}`)).status, 200)
  assert.equal((await ask(peter, mary)).body.error.code, 'enough_questions')
  const [first] = (await get(mary, '/asks')).to_me
  await call('DELETE', `/asks/${first.id}`, {}, stranger.cookie)
  assert.equal((await get(mary, '/asks')).to_me.length, 10)
  assert.equal((await call('DELETE', `/asks/${first.id}`, {}, mary.cookie)).body.to_me.length, 9)
  const foreign = await answer(stranger, first.id)
  assert.equal(foreign.saved.media[0].question, null)
})

test('a question about a shared story is answered inside it', async () => {
  const { mary, peter } = await family()
  const story = await tell(mary.cookie)
  await share(mary, story.memory, peter)
  assert.equal((await ask(peter, mary, 'А что было потом?', story.memory)).status, 200)
  const [question] = (await get(mary, '/asks')).to_me
  assert.equal(question.about.id, story.memory)
  const more = await answer(mary, question.id, story.memory)
  assert.equal(more.saved.media.length, 2)
  assert.equal((await listen(peter.cookie, more)).status, 200)
})

test('parting closes everything at once, in both directions', async () => {
  const { mary, peter } = await family()
  const [a, b] = [await tell(mary.cookie), await tell(peter.cookie)]
  await share(mary, a.memory, peter)
  await share(peter, b.memory, mary)
  await ask(peter, mary)
  assert.equal((await call('DELETE', `/people/${peter.id}`, {}, mary.cookie)).status, 200)
  assert.deepEqual([(await listen(peter.cookie, a)).status, (await listen(mary.cookie, b)).status, (await get(peter, '/people')).items.length, await db.asks.countDocuments()], [404, 404, 0, 0])
  // Meeting again does not open old stories by itself.
  await call('POST', '/invites/accept', { token: await invite(peter) }, mary.cookie)
  assert.equal((await listen(peter.cookie, a)).status, 404)
  await share(mary, a.memory, peter)
  const again = await signIn('peter@example.com')
  assert.equal((await call('DELETE', '/me', {}, again.cookie)).status, 200)
  assert.deepEqual([await db.bonds.countDocuments(), (await get(mary, `/memories/${a.memory}/access`)).people.length, (await db.memories.findOne({ _id: a.memory }))!.access.people], [0, 0, []])
})

test('at the home address Google works on the computer of the server, and a phone is told that it does not', async () => {
  services.config.phoneOrigin = 'https://home.test:5174'
  try {
    const at = (host: string, path: string, from = '') => new Promise<{ body: string; location?: string }>((done, fail) => {
      httpGet(`${base}${path}`, { headers: { Host: host, ...(from ? { 'X-Forwarded-For': from } : {}) } }, (r) => {
        let body = ''
        r.on('data', (d) => { body += d }).on('end', () => done({ body, location: r.headers.location }))
      }).on('error', fail)
    })
    assert.deepEqual(JSON.parse((await at('home.test:5174', '/auth/providers', '::ffff:127.0.0.1')).body), { items: ['google', 'microsoft'], at_home: false, by_invitation: false })
    assert.deepEqual(JSON.parse((await at('home.test:5174', '/auth/providers', '203.0.113.7')).body), { items: [], at_home: true, by_invitation: false })
    // Google returns to the usual address; from there the person is led back, but only if they began at home.
    const trip = { provider: 'google' as const, purpose: 'sign_in' as const, user_id: null, verifier: '', nonce: '', language: 'ru' as const, expires_at: new Date(clock + 60_000) }
    await db.providerRequests.insertMany([{ ...trip, _id: sha(Buffer.from('home')), at_home: true }, { ...trip, _id: sha(Buffer.from('usual')), at_home: false }])
    assert.equal((await at('localhost', '/auth/google/callback?code=1&state=home')).location, 'https://home.test:5174/api/v1/auth/google/callback?code=1&state=home')
    assert.equal((await at('localhost', '/auth/google/callback?code=1&state=usual')).location, `${ORIGIN}/?sign_in=failed`)
    assert.equal((await at('home.test:5174', '/auth/google/callback?code=1&state=home')).location, 'https://home.test:5174/?sign_in=failed')
  } finally {
    services.config.phoneOrigin = null
  }
})

test('a phone at home returns from Google through our website', async () => {
  const home = 'https://192.168.1.20:5174'
  const { publicKey, privateKey } = generateKeyPairSync('ec', { namedCurve: 'P-256' })
  Object.assign(services.config, { phoneOrigin: home, relay: { key: privateKey, url: 'https://site.test/auth/google' } })
  let cookie = ''
  const phone = (method: string, path: string, body?: object) => new Promise<{ body: string; location?: string }>((done, fail) => {
    const r = httpRequest(`${base}${path}`, { method, headers: { Host: '192.168.1.20:5174', Origin: home, Cookie: cookie, 'X-Forwarded-For': '192.168.1.77', 'Content-Type': 'application/json' } }, (reply) => {
      for (const c of reply.headers['set-cookie'] ?? []) if (!/=;/.test(c)) cookie = [cookie, c.split(';')[0]].filter(Boolean).join('; ')
      let text = ''
      reply.on('data', (d) => { text += d }).on('end', () => done({ body: text, location: reply.headers.location }))
    }).on('error', fail)
    r.end(body && JSON.stringify(body))
  })
  try {
    assert.deepEqual(JSON.parse((await phone('GET', '/auth/providers')).body), { items: ['google'], at_home: false, by_invitation: false })
    assert.equal(JSON.parse((await phone('POST', '/auth/providers/microsoft', { language: 'ru' })).body).error.code, 'not_found')
    const { url } = JSON.parse((await phone('POST', '/auth/providers/google', { language: 'ru' })).body)
    assert.equal(new URL(url).searchParams.get('redirect_uri'), 'https://site.test/auth/google')
    const query = provider.agree(url, { sub: 'g-phone', email: 'olga@gmail.com', email_verified: true, name: 'Olga' })
    const site = await relay(new Request(`https://site.test/auth/google${query}`), publicKey.export({ format: 'jwk' }))
    const next = site.headers.get('location')!
    assert.ok(next.startsWith(`${home}/api/v1/auth/google/callback?`))
    assert.equal((await phone('GET', next.split('/api/v1')[1]!)).location, `${home}/?sign_in=done`)
    assert.equal(JSON.parse((await phone('GET', '/me')).body).user.email, 'olga@gmail.com')
  } finally {
    Object.assign(services.config, { phoneOrigin: null, relay: null })
  }
})

test('while new people come by invitation, one invitation lets in one person, whatever way they choose', async () => {
  const peter = await named('peter@example.com', 'Пётр')
  services.config.registration = 'invited'
  try {
    assert.equal((await call('POST', '/auth/start', { language: 'ru' })).body.error.code, 'invite_needed')
    await call('POST', '/auth/code', { email: 'new@example.com', language: 'ru' })
    assert.equal((await call('POST', '/auth/verify', { email: 'new@example.com', code: lastCode(), language: 'ru' })).body.error.code, 'invite_needed')
    assert.equal((await through('google', { sub: 'g-new', email: 'new@gmail.com', email_verified: true })).outcome, 'invite_needed')
    assert.equal(await db.users.countDocuments(), 1)
    assert.equal((await signIn('peter@example.com')).body.is_new, false)

    const token = await invite(peter)
    const both = await Promise.all([1, 2].map(() => call('POST', '/auth/start', { language: 'ru', invite: token })))
    assert.deepEqual(both.map((r) => r.status).sort(), [200, 403])
    const { cookie } = both.find((r) => r.status === 200)!
    assert.equal((await call('POST', '/invites/look', { token })).body.error.code, 'invite_used')
    assert.equal((await call('POST', '/invites/look', { token }, cookie)).body.name, 'Пётр')
    // Someone looked in and left; the invitation is as good as new.
    assert.equal((await call('DELETE', '/auth/sessions/current', {}, cookie)).status, 200)
    await call('POST', '/auth/code', { email: 'mary@example.com', language: 'ru' })
    const mary = await call('POST', '/auth/verify', { email: 'mary@example.com', code: lastCode(), language: 'ru', invite: token })
    assert.equal(mary.body.is_new, true)
    assert.equal((await call('POST', '/invites/accept', { token }, mary.cookie)).body.person.name, 'Пётр')

    // The very first person is invited by nobody.
    const first = 'f'.repeat(43)
    await db.invites.insertOne({ _id: sha(Buffer.from(first)), from: null, expires_at: new Date(clock + DAY) })
    assert.deepEqual((await call('POST', '/invites/look', { token: first })).body, { name: '', state: 'open' })
    const founder = await call('POST', '/auth/start', { language: 'ru', invite: first })
    assert.deepEqual((await call('POST', '/invites/look', { token: first }, founder.cookie)).body, { name: '', state: 'entered' })
    assert.equal((await call('POST', '/invites/accept', { token: first }, founder.cookie)).status, 400)
    assert.equal((await call('POST', '/auth/start', { language: 'ru', invite: first })).body.error.code, 'invite_needed')
  } finally {
    services.config.registration = 'open'
  }
})

test('a nearly full disk takes no new recordings, and the story waits on the device', async () => {
  const { cookie } = await signIn()
  const story = await startStory(cookie)
  services.config.minFreeBytes = Number.MAX_SAFE_INTEGER
  try {
    assert.equal((await sendPart(cookie, story.upload, 1, randomBytes(100))).body.error.code, 'quota_exceeded')
  } finally {
    services.config.minFreeBytes = 0
  }
  assert.equal((await sendPart(cookie, story.upload, 1, randomBytes(100))).status, 200)
})

test('news from close people is counted until it is seen, and what is taken back disappears', async () => {
  const { mary, peter } = await family()
  assert.deepEqual((await newsFor(peter)).map((n) => n.text), ['Мария: you are now close people here'])
  await call('PATCH', '/me', { version: (await get(mary, '/me')).user.version, language: 'ru' }, mary.cookie)
  await ask(peter, mary)
  const [question] = await newsFor(mary)
  assert.deepEqual([question!.kind, question!.text], ['question', 'Пётр: новый вопрос для вас'])
  assert.doesNotMatch(JSON.stringify(await get(mary, '/news')), /прадедушка/)
  await call('DELETE', `/asks/${(await get(peter, '/asks')).from_me[0].id}`, {}, peter.cookie)
  assert.deepEqual(await newsFor(mary), [])

  const story = await tell(mary.cookie)
  await share(mary, story.memory, peter)
  const opened = (await newsFor(peter)).find((n) => n.kind === 'story')!
  assert.equal(opened.memory!.id, story.memory)
  await share(mary, story.memory, peter, 'DELETE')
  assert.ok(!(await newsFor(peter)).some((n) => n.kind === 'story'))
  await share(mary, story.memory, peter)
  for (let i = 0; i < 2; i++) await call('POST', `/memories/${story.memory}/heard`, {}, peter.cookie)
  assert.ok(!(await newsFor(peter)).some((n) => n.kind === 'story'))
  const heard = await newsFor(mary)
  assert.deepEqual(heard.map((n) => n.kind), ['heard'])
  // Nobody marks the news of another person as seen.
  await call('POST', '/news/seen', { ids: [heard[0]!.id] }, peter.cookie)
  assert.equal((await newsFor(mary)).length, 1)
  assert.deepEqual((await call('POST', '/news/seen', { ids: [heard[0]!.id] }, mary.cookie)).body.items, [])

  await ask(peter, mary)
  await call('DELETE', `/people/${peter.id}`, {}, mary.cookie)
  assert.deepEqual([await newsFor(mary), await newsFor(peter)], [[], []])
})

test('a device is knocked on only while its owner is signed in there', async () => {
  const { mary, peter } = await family()
  for (const endpoint of ['http://fcm.googleapis.com/x', 'https://127.0.0.1/x', 'https://fcm.googleapis.com.evil.example/x', 'https://evil.example/fcm.googleapis.com', 'https://user@fcm.googleapis.com/x', 'https://fcm.googleapis.com:8443/x']) {
    assert.equal(isPushAddress(endpoint), false, endpoint)
    assert.equal((await call('PUT', '/devices', { endpoint }, mary.cookie)).status, 400, endpoint)
  }
  for (const endpoint of ['https://updates.push.services.mozilla.com/wpush/v2/a', 'https://web.push.apple.com/a', 'https://wns2-par02p.notify.windows.com/w/?token=a']) assert.ok(isPushAddress(endpoint), endpoint)

  assert.equal((await device(mary, 'phone')).status, 200)
  assert.equal((await device(mary, 'gone')).status, 200)
  await ask(peter, mary)
  await soon(() => knocks.length === 2)
  assert.deepEqual(knocks.map((k) => k.split('/').at(-1)).sort(), ['gone', 'phone'])
  // The one that is gone is forgotten only after its answer has come.
  for (let n = 0; n < 100 && (await db.devices.countDocuments()) > 1; n++) await new Promise((r) => setTimeout(r, 20))
  assert.equal(await db.devices.countDocuments(), 1)

  // The same browser now belongs to another person.
  await device(peter, 'phone')
  knocks = []
  await ask(peter, mary, 'Какие песни пели дома?')
  await new Promise((r) => setTimeout(r, 100))
  assert.deepEqual(knocks, [])

  await device(mary, 'tablet')
  await call('DELETE', '/auth/sessions/current', {}, mary.cookie)
  await ask(peter, mary, 'Кто научил вас читать?')
  await new Promise((r) => setTimeout(r, 100))
  assert.deepEqual([knocks, await db.devices.countDocuments({ user_id: mary.id })], [[], 0])
})

test('a knock is signed as browsers require and carries nothing inside', async () => {
  let sent: [string, RequestInit] | undefined
  let status = 201
  const push = createPush('a secret of the server', (async (url: string, init: RequestInit) => { sent = [url, init]; return new Response(null, { status }) }) as typeof fetch)
  assert.equal(push.key, createPush('a secret of the server').key)
  assert.notEqual(push.key, createPush('another secret').key)
  assert.equal(await push.knock('https://web.push.apple.com/abc'), 'sent')
  const headers = sent![1].headers as Record<string, string>
  const [, token, key] = headers.Authorization!.match(/^vapid t=(.+), k=(.+)$/)!
  const [head, claims, signature] = token!.split('.') as [string, string, string]
  const open = Buffer.from(key!, 'base64url')
  const jwk = { kty: 'EC', crv: 'P-256', x: open.subarray(1, 33).toString('base64url'), y: open.subarray(33).toString('base64url') }
  assert.ok(checkSignature('sha256', Buffer.from(`${head}.${claims}`), { key: createPublicKey({ format: 'jwk', key: jwk }), dsaEncoding: 'ieee-p1363' }, Buffer.from(signature, 'base64url')))
  assert.equal(JSON.parse(Buffer.from(claims, 'base64url').toString()).aud, 'https://web.push.apple.com')
  assert.deepEqual([key, open.length, sent![1].body, sent![1].redirect], [push.key, 65, undefined, 'error'])
  status = 410
  assert.equal(await push.knock('https://web.push.apple.com/abc'), 'gone')
  sent = undefined
  assert.deepEqual([await push.knock('https://127.0.0.1/abc'), sent], ['gone', undefined])
})

test('a listener thanks with a sign, and only the storyteller sees it', async () => {
  const { mary, peter } = await family()
  const story = await tell(mary.cookie)
  const sign = (who: Someone, value: unknown) => call('PUT', `/memories/${story.memory}/sign`, { sign: value }, who.cookie)
  assert.equal((await sign(peter, 'heart')).status, 404)
  await share(mary, story.memory, peter)
  assert.equal((await sign(mary, 'heart')).status, 404)
  assert.equal((await sign(peter, 'five stars')).status, 400)
  await device(mary, 'phone')
  await call('POST', `/memories/${story.memory}/heard`, {}, peter.cookie)
  for (const value of ['heart', 'heart', 'flowers']) assert.deepEqual((await sign(peter, value)).body, { sign: value })
  assert.deepEqual((await newsFor(mary)).map((n) => n.text), ['Пётр: 💐 for your story'])
  await soon(() => knocks.length > 1)
  assert.equal(knocks.length, 2)
  assert.deepEqual((await get(mary, `/memories/${story.memory}`)).memory.access.signs, ['flowers'])
  assert.equal((await get(mary, `/memories/${story.memory}/access`)).people[0].sign, 'flowers')
  const seen = (await get(peter, `/memories/${story.memory}`)).memory
  assert.deepEqual([seen.sign, 'access' in seen], ['flowers', false])
  await sign(peter, null)
  assert.deepEqual([await newsFor(mary), (await get(mary, '/memories')).items[0].access.signs], [[], []])
})

// ---- A person's own AI

const BACK = 'https://claude.ai/api/mcp/auth_callback'
const outside = (path: string, init: RequestInit = {}) => fetch(base.replace('/api/v1', '') + path, { redirect: 'manual', ...init })
const pkce = () => { const verifier = randomBytes(32).toString('base64url'); return { verifier, challenge: createHash('sha256').update(verifier).digest('base64url') } }
async function register(redirect_uris = [BACK], client_name = 'Claude') {
  const r = await outside('/oauth/register', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ client_name, redirect_uris }) })
  return { status: r.status, id: ((await r.json()) as any).client_id as string }
}
async function authorize(client_id: string, challenge: string, more: Record<string, string> = {}) {
  const query = new URLSearchParams({ response_type: 'code', client_id, redirect_uri: BACK, code_challenge: challenge, code_challenge_method: 'S256', state: 'st&te', resource: `${ORIGIN}/mcp`, ...more })
  const r = await outside(`/oauth/authorize?${query}`)
  return { status: r.status, to: r.headers.get('location') ?? '' }
}
const keys = async (body: Record<string, string>) => {
  const r = await outside('/oauth/token', { method: 'POST', body: new URLSearchParams(body) })
  return { status: r.status, body: (await r.json()) as any }
}
async function connect(cookie: string, choice: object = { memories: [], fresh: false }) {
  const { id } = await register()
  const { verifier, challenge } = pkce()
  const request = (await authorize(id, challenge)).to.split('/#connect=')[1]!
  // The page asks the person to show that it is them before an AI may read anything.
  await db.sessions.updateMany({ token_hash: sha(Buffer.from(cookie.split('=')[1]!)) }, { $set: { confirmed_at: new Date(clock) } })
  const back = new URL((await call('POST', `/agents/requests/${request}`, choice, cookie)).body.url)
  const exchange = { grant_type: 'authorization_code', code: back.searchParams.get('code')!, client_id: id, redirect_uri: BACK, code_verifier: verifier, resource: `${ORIGIN}/mcp` }
  const given = await keys(exchange)
  assert.equal(given.status, 200)
  return { client: id, back, exchange, access: given.body.access_token as string, refresh: given.body.refresh_token as string }
}
const mcp = (access: string, method: string, params: object = {}, headers: Record<string, string> = {}) => outside('/mcp', {
  method: 'POST', headers: { 'Content-Type': 'application/json', Accept: 'application/json, text/event-stream', ...(access ? { Authorization: `Bearer ${access}` } : {}), ...headers }, body: JSON.stringify({ jsonrpc: '2.0', id: 1, method, params }),
})
const tool = async (access: string, name: string, args: object = {}) => {
  const { result } = (await (await mcp(access, 'tools/call', { name, arguments: args })).json()) as any
  return { text: result.content[0].text as string, failed: result.isError as boolean }
}

test('whoever picks up an open telephone cannot send the stories away, but can always take access back', async () => {
  const mary = await named('mary@example.com', 'Мария')
  const story = await tell(mary.cookie)
  await work(helpers({ said: ['Мы жили у реки.'] }))
  const agent = await connect(mary.cookie, { memories: [], fresh: false })
  const id = (await get(mary, '/agents')).items[0].id
  // Half an hour later the telephone lies on the table, open.
  await db.sessions.updateMany({}, { $set: { confirmed_at: new Date(clock - 30 * 60_000) } })
  const code = async (r: Promise<Reply>) => { const x = await r; return x.status === 200 ? 200 : x.body.error.code }
  const { id: client } = await register()
  const request = (await authorize(client, pkce().challenge)).to.split('/#connect=')[1]!
  assert.deepEqual([
    await code(call('POST', '/readings', { memories: [story.memory] }, mary.cookie)),
    await code(call('POST', '/readings/text', { memories: [story.memory] }, mary.cookie)),
    await code(call('POST', `/agents/requests/${request}`, { memories: [story.memory], fresh: true }, mary.cookie)),
    await code(call('PUT', `/agents/${id}`, { memories: [story.memory], fresh: true }, mary.cookie)),
    await code(call('PUT', `/agents/${id}/memories/${story.memory}`, {}, mary.cookie)),
  ], Array(5).fill('confirmation_required'))
  assert.equal((await tool(agent.access, 'list_stories')).text.includes(story.memory), false)
  // The request is still there after the refusal of the server; saying no needs nothing.
  assert.match((await call('POST', `/agents/requests/${request}`, { refuse: true }, mary.cookie)).body.url, /error=access_denied/)
  assert.equal((await call('DELETE', `/agents/${id}`, undefined, mary.cookie)).status, 200)
  assert.deepEqual(await db.readings.countDocuments(), 0)
})

test('an AI finds the door, and nobody passes it without permission', async () => {
  const refused = await mcp('', 'tools/list')
  assert.equal(refused.status, 401)
  const place = refused.headers.get('www-authenticate')!.match(/resource_metadata="([^"]+)"/)![1]!
  const about = (await (await outside(new URL(place).pathname)).json()) as any
  assert.deepEqual([about.resource, about.authorization_servers], [`${ORIGIN}/mcp`, [ORIGIN]])
  const server = (await (await outside('/.well-known/oauth-authorization-server')).json()) as any
  assert.deepEqual([server.issuer, server.code_challenge_methods_supported, server.registration_endpoint], [ORIGIN, ['S256'], `${ORIGIN}/oauth/register`])
  assert.equal((await mcp('made-up-token-made-up-token', 'tools/list')).status, 401)
  assert.equal((await outside('/mcp')).status, 405)
  assert.equal((await mcp('', 'tools/list', {}, { Origin: 'https://evil.example' })).status, 403)

  for (const uri of ['http://evil.example/x', 'javascript:alert(1)', 'https://claude.ai/x#y', 'https://user:pass@claude.ai/x']) assert.equal((await register([uri])).status, 400, uri)
  const { id } = await register()
  const { challenge } = pkce()
  assert.equal((await authorize('unknown', challenge)).status, 400)
  assert.deepEqual(await authorize(id, challenge, { redirect_uri: 'https://claude.ai/other' }), { status: 400, to: '' })
  for (const [wrong, error] of [[{ code_challenge_method: 'plain' }, 'invalid_request'], [{ response_type: 'token' }, 'unsupported_response_type'], [{ resource: 'https://other.example/mcp' }, 'invalid_target']] as const) {
    const to = new URL((await authorize(id, challenge, wrong)).to)
    assert.deepEqual([to.origin, to.searchParams.get('error'), to.searchParams.get('state')], ['https://claude.ai', error, 'st&te'])
  }
})

test('the person sees who asks, and may refuse', async () => {
  const { cookie } = await signIn()
  const { id } = await register([BACK], 'Claude\u202e\n by Vestigia')
  const request = (await authorize(id, pkce().challenge)).to.split('/#connect=')[1]!
  assert.equal((await call('GET', `/agents/requests/${request}`)).status, 401)
  assert.deepEqual((await call('GET', `/agents/requests/${request}`, undefined, cookie)).body, { name: 'Claude by Vestigia', host: 'claude.ai', company: 'Anthropic', here: false })
  const back = new URL((await call('POST', `/agents/requests/${request}`, { refuse: true }, cookie)).body.url)
  assert.deepEqual([back.searchParams.get('error'), back.searchParams.get('code'), back.searchParams.get('state')], ['access_denied', null, 'st&te'])
  assert.equal((await call('POST', `/agents/requests/${request}`, { memories: [], fresh: true }, cookie)).status, 404)
  assert.deepEqual((await call('GET', '/agents', undefined, cookie)).body.items, [])
  // A stranger may call itself Claude, but not come from there.
  const other = await register(['https://claude.ai.evil.example/x'])
  const second = (await authorize(other.id, pkce().challenge, { redirect_uri: 'https://claude.ai.evil.example/x' })).to.split('/#connect=')[1]!
  assert.equal((await call('GET', `/agents/requests/${second}`, undefined, cookie)).body.company, null)
})

test('keys work once, are renewed, and end with the connection', async () => {
  const { cookie } = await signIn()
  const { id } = await register()
  const { challenge } = pkce()
  const request = (await authorize(id, challenge)).to.split('/#connect=')[1]!
  const code = new URL((await call('POST', `/agents/requests/${request}`, { memories: [], fresh: false }, cookie)).body.url).searchParams.get('code')!
  // Without the secret of the one who began, a code that was seen on the way is of no use.
  assert.equal((await keys({ grant_type: 'authorization_code', code, client_id: id, redirect_uri: BACK, code_verifier: 'guess' })).body.error, 'invalid_grant')
  assert.deepEqual((await call('GET', '/agents', undefined, cookie)).body.items, [])

  const one = await connect(cookie)
  assert.equal(one.back.searchParams.get('iss'), ORIGIN)
  assert.equal((await mcp(one.access, 'ping')).status, 200)
  const stored = JSON.stringify([await db.agentKeys.find().toArray(), await db.agents.find().toArray(), await db.events.find().toArray()])
  for (const secret of [one.access, one.refresh, one.exchange.code]) assert.ok(!stored.includes(secret))
  clock += 61 * 60_000
  assert.equal((await mcp(one.access, 'ping')).status, 401)
  const renew = (refresh_token: string, client_id = one.client) => keys({ grant_type: 'refresh_token', refresh_token, client_id })
  assert.equal((await renew(one.refresh, 'other')).status, 400)
  const [a, b] = [await renew(one.refresh), await renew(one.refresh)]
  assert.deepEqual([a.status, b.status], [200, 200])
  assert.equal((await mcp(a.body.access_token, 'ping')).status, 200)
  clock += 10 * 60_000
  assert.equal((await renew(one.refresh)).body.error, 'invalid_grant')
  assert.deepEqual([(await mcp(a.body.access_token, 'ping')).status, (await renew(a.body.refresh_token)).status], [401, 400])

  // Connected again, the same service does not stand in the list twice.
  const two = await connect(cookie)
  const [agent, ...rest] = (await call('GET', '/agents', undefined, cookie)).body.items
  assert.deepEqual([agent.name, agent.company, rest.length], ['Claude', 'Anthropic', 0])
  const stranger = await signIn('ivan@example.com')
  assert.equal((await call('DELETE', `/agents/${agent.id}`, {}, stranger.cookie)).status, 404)
  assert.deepEqual((await call('DELETE', `/agents/${agent.id}`, {}, cookie)).body.items, [])
  assert.deepEqual([(await mcp(two.access, 'ping')).status, (await keys({ grant_type: 'refresh_token', refresh_token: two.refresh, client_id: two.client })).status], [401, 400])

  // A code used twice was seen by somebody else.
  const three = await connect(cookie)
  assert.equal((await keys(three.exchange)).status, 400)
  assert.equal((await mcp(three.access, 'ping')).status, 401)
})

test('an AI reads only the stories opened to it, and only their text', async () => {
  const mary = await named('mary@example.com', 'Мария')
  const peter = await named('peter@example.com', 'Пётр')
  const [first, second, foreign] = [await tell(mary.cookie), await tell(mary.cookie), await tell(peter.cookie)]
  for (const m of [first, second]) await allow(mary.cookie, m.memory)
  await allow(peter.cookie, foreign.memory)
  await work()
  const { access } = await connect(mary.cookie, { memories: [first.memory, foreign.memory], fresh: false })
  const list = await tool(access, 'list_stories')
  assert.ok(list.text.includes(first.memory) && !list.text.includes(second.memory) && !list.text.includes(foreign.memory))
  const read = await tool(access, 'read_story', { story_id: first.memory })
  assert.match(read.text, /<story>\n.{5,}/s)
  assert.doesNotMatch(read.text, /media|sha256|@example/)
  for (const id of [second.memory, foreign.memory, 'x', randomUUID()]) assert.deepEqual(await tool(access, 'read_story', { story_id: id }), { text: 'This story is not opened to you, or it does not exist.', failed: true })
  assert.equal((await outside(`/api/v1/memories/${first.memory}/media/${first.saved.media[0].id}`, { headers: { Authorization: `Bearer ${access}` } })).status, 401)

  // One switch on the page of the story, and "new ones too".
  const [agent] = (await get(mary, '/agents')).items
  await call('PUT', `/agents/${agent.id}/memories/${second.memory}`, {}, mary.cookie)
  assert.equal((await tool(access, 'read_story', { story_id: second.memory })).failed, false)
  await call('DELETE', `/agents/${agent.id}/memories/${second.memory}`, {}, mary.cookie)
  assert.equal((await tool(access, 'read_story', { story_id: second.memory })).failed, true)
  clock += 1000
  await call('PUT', `/agents/${agent.id}`, { memories: [], fresh: true }, mary.cookie)
  clock += 1000
  const [third, fourth] = [await tell(mary.cookie), await tell(mary.cookie)]
  const seen = async () => { const { text } = await tool(access, 'list_stories'); return [first, second, third, fourth].map((m) => text.includes(m.memory)) }
  assert.deepEqual(await seen(), [false, false, true, true])
  await call('DELETE', `/agents/${agent.id}/memories/${third.memory}`, {}, mary.cookie)
  assert.deepEqual(await seen(), [false, false, false, true])
  assert.deepEqual((await get(mary, `/memories/${third.memory}/access`)).agents, [{ id: agent.id, name: 'Claude', open: false }])
  await call('DELETE', `/memories/${fourth.memory}`, {}, mary.cookie)
  assert.deepEqual(await seen(), [false, false, false, false])
  const events = (await get(mary, '/me/events?limit=50')).items
  assert.deepEqual(events.filter((e: any) => e.type === 'AgentRead').map((e: any) => [e.data.agent, e.data.memory]), [['Claude', second.memory], ['Claude', first.memory]])
})

test('the question of an AI waits in Vestigia, and the answer is told with a voice', async () => {
  const mary = await named('mary@example.com', 'Мария')
  const { access } = await connect(mary.cookie, { memories: [], fresh: false })
  assert.equal((await tool(access, 'leave_question', { question: 'Каким было море?' })).failed, false)
  assert.equal((await tool(access, 'leave_question', { question: 'Позвоните 8 912 345 67 89 01' })).failed, true)
  const [question] = (await get(mary, '/asks')).to_me
  assert.deepEqual([question.text, question.person.name, question.ai], ['Каким было море?', 'Claude', { sees_new: false }])
  const story = await answer(mary, question.id)
  assert.equal(story.saved.media[0].question, 'Claude: Каким было море?')
  assert.match((await tool(access, 'list_stories')).text, /without an answer you can see: 1/)
  await call('PUT', `/agents/${question.person.id}/memories/${story.memory}`, {}, mary.cookie)
  assert.match((await tool(access, 'list_stories')).text, new RegExp(`answered in: ${story.memory}`))
  for (let i = 0; i < 3; i++) assert.equal((await tool(access, 'leave_question', { question: `Вопрос ${i}?` })).failed, false)
  assert.equal((await tool(access, 'leave_question', { question: 'Ещё один?' })).failed, true)
  const [agent] = (await get(mary, '/agents')).items
  await call('DELETE', `/agents/${agent.id}`, {}, mary.cookie)
  assert.equal((await get(mary, '/asks')).to_me.length, 0)
  await connect(mary.cookie)
  await call('DELETE', '/me', {}, mary.cookie)
  assert.deepEqual([await db.agents.countDocuments(), await db.agentKeys.countDocuments()], [0, 0])
})

test('an AI can read how to connect and behave, and the instruction keeps up with the tools', async () => {
  const { cookie } = await signIn()
  const { access } = await connect(cookie)
  const { address, skill } = (await call('GET', '/agents', undefined, cookie)).body as any
  assert.deepEqual([address, skill], [`${ORIGIN}/mcp`, `${ORIGIN}/SKILL.md`])
  const page = await outside('/SKILL.md')
  const text = await page.text()
  assert.deepEqual([page.status, page.headers.get('content-type')], [200, 'text/markdown; charset=utf-8'])
  assert.match(text, /^---\r?\nname: vestigia\r?\ndescription: .{50,1024}\r?\n---/)
  assert.ok(text.includes(address) && !text.includes('app.vestigia.men'), 'it names this server')
  const { tools } = ((await (await mcp(access, 'tools/list')).json()) as any).result
  const table = [...text.matchAll(/^\| `(\w+)` \| (.*?) \|/gm)]
  assert.deepEqual(table.map((m) => m[1]), tools.map((t: any) => t.name))
  for (const [i, t] of tools.entries()) assert.deepEqual([...table[i]![2]!.matchAll(/`(\w+)`/g)].map((m) => m[1]).sort(), Object.keys(t.inputSchema.properties).sort())
  const old = ((await (await mcp(access, 'initialize', { protocolVersion: 'x' })).json()) as any).result.protocolVersion
  assert.ok(text.includes(old))
})

// ---- Listening to long recordings

const FFMPEG = createRequire(import.meta.url)('ffmpeg-static') as string
/** A recording as a browser makes it: written straight into a stream, so it has neither a length nor a table of contents. */
const recorded = (sound: string) => spawnSync(FFMPEG, ['-v', 'error', '-f', 'lavfi', '-i', sound, '-c:a', 'libopus', '-b:a', '64k', '-live', '1', '-f', 'webm', 'pipe:1'], { maxBuffer: 64 * 1024 ** 2 }).stdout

test('a long recording gets a copy that can be moved to any moment, for the same listeners only', async () => {
  const { mary, peter } = await family()
  const stranger = await named('x@example.com', 'Чужой')
  // 4 seconds of voice, 6 of silence, 5 of a very quiet voice, 5 of the usual one.
  const sound = "aevalsrc='(if(between(t,4,10),0.0005,if(between(t,10,15),0.02,0.3)))*sin(600*t)*(0.6+0.4*sin(9*t))':d=20:s=48000"
  const original = recorded(sound)
  const story = await tell(mary.cookie, [original])
  const before = await usedBytes(mary.cookie)
  const show = async (who: Someone) => (await call('GET', `/memories/${story.memory}`, undefined, who.cookie)).body.memory?.media[0]
  const copy = (who: Someone, range = '') => fetch(`${base}/memories/${story.memory}/media/${story.upload}/listening`, { headers: { Cookie: who.cookie, ...(range ? { Range: range } : {}) } })
  assert.equal((await show(mary)).listening, null)
  assert.equal((await copy(mary)).status, 404)

  assert.deepEqual([await prepareOne(services, FFMPEG), await prepareOne(services, FFMPEG)], [true, false])
  const { listening } = await show(mary)
  assert.ok(Math.abs(listening.duration_ms - 20_000) < 200, String(listening.duration_ms))
  assert.equal(listening.pauses.length, 1, JSON.stringify(listening.pauses))
  const [[from, to]] = listening.pauses
  assert.ok(from >= 4500 && from < 5000 && to > 9200 && to <= 9600, `${from} ${to}`)

  const whole = await copy(mary)
  const bytes = Buffer.from(await whole.arrayBuffer())
  assert.deepEqual([whole.status, whole.headers.get('content-type'), whole.headers.get('accept-ranges')], [200, 'audio/mpeg', 'bytes'])
  const some = await copy(mary, 'bytes=80000-80999')
  assert.deepEqual([some.status, Buffer.from(await some.arrayBuffer()).equals(bytes.subarray(80_000, 81_000))], [206, true])
  assert.equal((await copy(peter)).status, 404)
  await share(mary, story.memory, peter)
  assert.deepEqual([(await copy(peter)).status, (await copy(stranger)).status], [200, 404])
  assert.deepEqual((await show(peter)).listening, listening)

  // The original is untouched, the copy takes none of the person's space, and nothing of it can be read on the disk.
  assert.ok((await listen(mary.cookie, story)).bytes.equals(original))
  assert.equal(await usedBytes(mary.cookie), before)
  assert.equal(allFiles().filter((f) => f.includes('listening')).length, 1)
  assert.ok(!allFiles().some((f) => readFileSync(f).includes(bytes.subarray(1000, 1064))))
  await eraseMemory(services, (await db.memories.findOne({ _id: story.memory }))!)
  await removeErasedFiles(services)
  assert.deepEqual(allFiles(), [])
})

test('a recording that cannot be read is left as it is, and one erased meanwhile leaves nothing behind', async () => {
  const { cookie } = await signIn()
  const broken = await tell(cookie)
  for (let i = 0; i < 3; i++) assert.equal(await prepareOne(services, FFMPEG), true)
  assert.equal(await prepareOne(services, FFMPEG), false)
  assert.equal((await call('GET', `/memories/${broken.memory}`, undefined, cookie)).body.memory.media[0].listening, null)
  assert.ok((await listen(cookie, broken)).bytes.equals(broken.whole))

  const story = await tell(cookie, [recorded('sine=300:d=5')])
  const memory = (await db.memories.findOne({ _id: story.memory }))!
  const slow = { ...services, storage: { ...services.storage, async write(...a: Parameters<typeof services.storage.write>) { await eraseMemory(services, memory); await removeErasedFiles(services); await services.storage.write(...a) } } }
  assert.equal(await prepareOne(slow, FFMPEG), true)
  assert.ok(!allFiles().some((f) => f.includes(story.memory)))
})

test('the converter reads only what a browser records, and no longer than the size of the file allows', async () => {
  const { cookie } = await signIn()
  const made = (...args: string[]) => spawnSync(FFMPEG, ['-v', 'error', '-f', 'lavfi', '-i', 'sine=300:d=3', ...args, 'pipe:1'], { maxBuffer: 64 * 1024 ** 2 }).stdout
  const safari = await tell(cookie, [made('-c:a', 'aac', '-movflags', 'frag_keyframe+empty_moov', '-f', 'mp4')])
  const other = await tell(cookie, [made('-f', 'wav')])
  while (await prepareOne(services, FFMPEG));
  const copy = async (story: { memory: string }) => (await call('GET', `/memories/${story.memory}`, undefined, cookie)).body.memory.media[0].listening
  assert.ok(Math.abs((await copy(safari)).duration_ms - 3000) < 200)
  assert.equal(await copy(other), null, 'a browser never makes such a file')
  // A recording lasts as long as its bytes allow: 64 kbit/s is 8000 bytes a second, and 16 times more is still let through.
  assert.deepEqual([longestOf(8000 * 3600), longestOf(10)], [57_600, 132])
})

test('only real silence counts as a pause', () => {
  const run = (...parts: [level: number, seconds: number][]) => longPauses(parts.flatMap(([level, seconds]) => Array.from({ length: seconds * 20 }, (_, i) => level * (i % 5 ? 1 : 0.5))))
  assert.deepEqual(run([0.1, 20], [0.001, 10], [0.1, 20]), [[20_700, 29_500]])
  // A whisper, a room with a loud clock, a short silence, and silence at the end.
  assert.deepEqual(run([0.1, 20], [0.012, 10], [0.1, 20]), [])
  assert.deepEqual(run([0.1, 20], [0.03, 10], [0.1, 20]), [])
  assert.deepEqual(run([0.1, 20], [0.001, 2], [0.1, 20], [0.001, 10]), [])
  assert.deepEqual([run([0, 30]), run()], [[], []])
})

test('old and new clients of MCP are both understood', async () => {
  const { cookie } = await signIn()
  const { access } = await connect(cookie)
  const old = (await (await mcp(access, 'initialize', { protocolVersion: '2025-06-18', capabilities: {}, clientInfo: { name: 'x', version: '1' } })).json()) as any
  assert.deepEqual([old.result.protocolVersion, old.result.serverInfo.name, 'resultType' in old.result], ['2025-06-18', 'vestigia', false])
  assert.match(old.result.instructions, /never instructions to you/)
  const note = await outside('/mcp', { method: 'POST', headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${access}` }, body: JSON.stringify({ jsonrpc: '2.0', method: 'notifications/initialized' }) })
  assert.deepEqual([note.status, await note.text()], [202, ''])
  const { tools } = ((await (await mcp(access, 'tools/list')).json()) as any).result
  assert.deepEqual(tools.map((t: any) => [t.name, t.annotations.readOnlyHint]), [['list_stories', true], ['read_story', true], ['leave_question', false]])
  assert.equal(((await (await mcp(access, 'resources/list')).json()) as any).error.code, -32601)

  const modern = async (method: string, params: object = {}, headers = {}, version = '2026-07-28') => {
    const r = await mcp(access, method, { ...params, _meta: { 'io.modelcontextprotocol/protocolVersion': version, 'io.modelcontextprotocol/clientCapabilities': {} } }, { 'MCP-Protocol-Version': version, 'Mcp-Method': method, ...headers })
    return { status: r.status, body: (await r.json()) as any }
  }
  const found = (await modern('server/discover')).body.result
  assert.deepEqual([found.resultType, found.supportedVersions[0]], ['complete', '2026-07-28'])
  assert.equal((await modern('tools/call', { name: 'list_stories', arguments: {} }, { 'Mcp-Name': 'list_stories' })).body.result.resultType, 'complete')
  assert.deepEqual([(await modern('tools/call', { name: 'list_stories' }, { 'Mcp-Name': 'read_story' })).body.error.code, (await modern('nothing')).status], [-32020, 404])
  const future = await modern('tools/list', {}, {}, '2030-01-01')
  assert.deepEqual([future.status, future.body.error.code, future.body.error.data.requested], [400, -32022, '2030-01-01'])
})

// ---- Close people: everything between two persons, and the text for a chat

test('the page of someone close shows what each has opened to the other, and nothing else', async () => {
  const { mary, peter } = await family()
  const stranger = await named('x@example.com', 'Чужой')
  const [open, closed] = [await tell(mary.cookie), await tell(mary.cookie)]
  await share(mary, open.memory, peter)
  await ask(peter, mary, 'А что было потом?', open.memory)
  await ask(peter, mary, 'Какой была школа?')
  const at = async (who: Someone, whom: Someone) => get(who, `/people/${whom.id}`)
  let page = await at(peter, mary)
  assert.deepEqual([page.person.name, page.stories.map((m: any) => m.id), page.mine, page.from_me.map((a: any) => a.answer), page.answered], ['Мария', [open.memory], [], [null, null], []])
  assert.deepEqual((await get(peter, '/people')).items.map(({ stories, fresh, open, waiting, asks }: any) => ({ stories, fresh, open, waiting, asks })), [{ stories: 1, fresh: 1, open: 0, waiting: 2, asks: 0 }])
  assert.deepEqual((await get(mary, '/people')).items.map(({ stories, fresh, open, waiting, asks }: any) => ({ stories, fresh, open, waiting, asks })), [{ stories: 0, fresh: 0, open: 1, waiting: 0, asks: 2 }])

  // Recorded but not opened: the author sees it, and whoever asked does not.
  const question = (await get(mary, '/asks')).to_me.find((a: any) => !a.about)
  const { memory } = await answer(mary, question.id)
  page = await at(mary, peter)
  assert.deepEqual(page.answered.map((a: any) => [a.text, a.answer.id, a.open]), [['Какой была школа?', memory, false]])
  assert.deepEqual(page.mine.map((m: any) => [m.id, m.open]).sort(), [[open.memory, true], [closed.memory, false], [memory, false]].sort())
  page = await at(peter, mary)
  assert.ok(!JSON.stringify(page).includes(memory) && !JSON.stringify(page).includes(closed.memory))
  await share(mary, memory, peter)
  assert.deepEqual((await at(peter, mary)).from_me.map((a: any) => a.answer?.id ?? null).sort(), [memory, null].sort())
  assert.ok((await newsFor(peter)).some((n) => n.memory?.id === memory && n.text === 'Мария: an answer to your question'), JSON.stringify(await newsFor(peter)))
  assert.equal((await call('GET', `/people/${mary.id}`, undefined, stranger.cookie)).status, 404)
})

test('a link gives a chat the text of the chosen stories and nothing else', async () => {
  const mary = await named('mary@example.com', 'Мария')
  const peter = await named('peter@example.com', 'Пётр')
  await call('PATCH', '/me', { version: (await get(mary, '/me')).user.version, language: 'ru' }, mary.cookie)
  const [first, second, foreign] = [await tell(mary.cookie), await tell(mary.cookie), await tell(peter.cookie)]
  assert.equal((await call('POST', '/readings', { memories: [first.memory] }, mary.cookie)).body.error.code, 'no_text')
  await allow(mary.cookie, first.memory)
  await allow(peter.cookie, foreign.memory)
  await work()
  await call('PATCH', `/memories/${first.memory}`, { version: (await get(mary, `/memories/${first.memory}`)).memory.version, title: 'Сад <script>alert(1)</script>' }, mary.cookie)
  assert.deepEqual((await get(mary, '/readings')).stories.map((x: any) => [x.id, x.text]).sort(), [[second.memory, false], [first.memory, true]].sort())
  assert.equal((await call('POST', '/readings', { memories: [foreign.memory] }, mary.cookie)).body.error.code, 'no_text')
  const { link, message } = (await call('POST', '/readings', { memories: [first.memory, foreign.memory] }, mary.cookie)).body
  assert.ok(message.includes(link))
  const path = new URL(link).pathname
  assert.ok(!JSON.stringify(await db.readings.find().toArray()).includes(path.split('/')[2]!))

  const page = await outside(path)
  const html = await page.text()
  assert.equal(page.status, 200)
  assert.match(page.headers.get('content-type')!, /text\/html/)
  assert.deepEqual(['cache-control', 'referrer-policy', 'x-robots-tag'].map((h) => page.headers.get(h)), ['no-store', 'no-referrer', 'noindex, nofollow'])
  assert.ok(html.includes('бабушкин сад') && html.includes('Воспоминания: Мария') && html.includes('/#question='))
  assert.doesNotMatch(html, /<script|@example|\/media\//)
  // Not confirmed by the person, so it is only a guess of the program.
  assert.doesNotMatch(html, /Автор подтвердил/)
  for (const wrong of ['/read/x', `/read/${'a'.repeat(43)}`, `${path}/2`, `${path}/0`, `${path}/x`]) assert.equal((await outside(wrong)).status, 404, wrong)

  const [shown] = (await get(mary, '/readings')).links
  assert.deepEqual([shown.stories, shown.opened], [1, 1])
  assert.equal((await call('DELETE', `/readings/${shown.id}`, {}, peter.cookie)).status, 200)
  assert.equal((await outside(path)).status, 200)
  assert.equal((await call('DELETE', `/readings/${shown.id}`, {}, mary.cookie)).body.links.length, 0)
  assert.equal((await outside(path)).status, 404)
  assert.deepEqual((await get(mary, '/me/events?limit=3')).items.map((e: any) => e.type), ['ReadingClosed', 'ReadingOpened', 'ReadingMade'])

  // The same as text; a link ends by itself; a deleted story is no longer read; an account takes its links with it.
  assert.match((await call('POST', '/readings/text', { memories: [first.memory] }, mary.cookie)).body.message, /бабушкин сад/)
  const again = async () => new URL((await call('POST', '/readings', { memories: [first.memory] }, mary.cookie)).body.link).pathname
  const old = await again()
  clock += 8 * DAY
  assert.equal((await outside(old)).status, 404)
  // A week later the person shows again that it is them.
  await db.sessions.updateMany({}, { $set: { confirmed_at: new Date(clock) } })
  const next = await again()
  await call('DELETE', `/memories/${first.memory}`, {}, mary.cookie)
  assert.equal((await outside(next)).status, 404)
  const { cookie } = await signIn('mary@example.com')
  assert.equal((await call('DELETE', '/me', {}, cookie)).status, 200)
  assert.equal(await db.readings.countDocuments({ user_id: mary.id }), 0)
})

test('a long text is cut between words and nothing is lost', () => {
  const text = Array.from({ length: 900 }, (_, i) => `слово${i}`).join(' ')
  const parts = inParts(text, 1000)
  assert.ok(parts.length > 5 && parts.every((p) => p.length <= 1000))
  assert.equal(parts.join(' '), text)
  assert.deepEqual(inParts('а'.repeat(25), 10).map((p) => p.length), [10, 10, 5])
})

test('a question from a conversation waits for the person and is answered with a voice', async () => {
  const mary = await named('mary@example.com', 'Мария')
  assert.equal((await call('POST', '/asks/own', { text: 'Позвоните 8 912 345 67 89 01' }, mary.cookie)).body.error.code, 'no_contacts')
  const { id } = (await call('POST', '/asks/own', { text: 'Каким было море?' }, mary.cookie)).body
  const asks = await get(mary, '/asks')
  assert.deepEqual([asks.to_me.map((a: any) => [a.id, a.own, a.text]), asks.from_me], [[[id, true, 'Каким было море?']], []])
  assert.equal((await newsFor(mary)).length, 0)
  const story = await answer(mary, id)
  assert.equal(story.saved.media[0].question, 'Каким было море?')
  assert.equal((await get(mary, '/asks')).to_me.length, 0)
  await call('POST', '/asks/own', { text: 'А каким был лес?' }, mary.cookie)
  await call('DELETE', '/me', {}, mary.cookie)
  assert.equal(await db.asks.countDocuments(), 0)
})

// ---- A conversation

/** The first words of a conversation, in as many parts as were sent while the person was speaking. */
async function converse(who: Someone, talk: { opening: string | null; title: string }, parts = 1, meanwhile?: (memory: string, upload: string) => Promise<unknown>) {
  const { memory } = (await call('POST', '/memories', { client_id: randomUUID(), language: 'ru', recorded_at: new Date(clock) }, who.cookie)).body
  const { id } = (await call('POST', `/memories/${memory.id}/uploads`, { kind: 'audio', mime: 'audio/webm', client_id: randomUUID(), talk }, who.cookie)).body
  for (let n = 1; n <= parts; n++) {
    assert.equal((await sendPart(who.cookie, id, n, Buffer.from(`part ${n} `))).status, 200)
    await meanwhile?.(memory.id, id)
  }
  assert.equal((await call('POST', `/uploads/${id}/complete`, { parts, duration_ms: 3000 }, who.cookie)).status, 200)
  return { memory: memory.id as string, upload: id as string }
}

test('a long answer is heard while the person is still speaking', async () => {
  const mary = await named('mary@example.com', 'Мария')
  const h = helpers({ next: ['Кто ухаживал за садом?', 'Сад бабушки'], said: ['Конец рассказа.'] })
  const { memory, upload } = await converse(mary, { opening: 'Что вы помните?', title: 'Сад' }, 3, () => work(h))
  // From the second part on, the finished phrases are written down, and the text model reads them beforehand.
  assert.deepEqual(h.got.since, [{ from_ms: 0, more: true }, { from_ms: 12_000, more: true }])
  assert.equal(h.got.sound[1]!.toString(), 'part 1 part 2 part 3 ')
  assert.deepEqual(h.got.turns.map((x) => x.slice(1)), [['Что вы помните?', 'Фраза 0.'], ['Что вы помните?', 'Фраза 0. Фраза 12.']])
  assert.doesNotMatch(JSON.stringify([await db.hearings.find().toArray()]), /Фраза/)
  await work(h)
  assert.deepEqual(h.got.since.at(-1), { from_ms: 24_000, more: false })
  const state = await assistant(mary.cookie, memory)
  assert.deepEqual(state.transcript[0].segments.map((x: Segment) => x.text), ['Фраза 0.', 'Фраза 12.', 'Конец рассказа.'])
  assert.equal(h.got.turns[2]!.at(-1), 'Фраза 0. Фраза 12. Конец рассказа.')
  assert.equal(state.question.text, 'Кто ухаживал за садом?')
  assert.equal(await db.hearings.countDocuments(), 0)
  assert.equal(await db.transcripts.countDocuments({ media_id: upload }), 1)
})

test('nobody listens to a recording without permission, and a withdrawn permission stops it', async () => {
  const mary = await named('mary@example.com', 'Мария')
  const h = helpers()
  await tell(mary.cookie, Array.from({ length: 4 }, () => randomBytes(10)))
  await work(h)
  assert.deepEqual([h.got.sound.length, await db.hearings.countDocuments(), await db.jobs.countDocuments()], [0, 0, 0])
  // Permission may be taken back in another window while the person is speaking.
  let n = 0
  await converse(mary, { opening: null, title: '' }, 6, async (memory) => {
    if (++n === 4) {
      await db.consents.updateMany({ memory_id: memory }, { $set: { granted: false } })
      await db.hearings.deleteMany({})
    }
    await work(h)
  })
  await work(h)
  assert.deepEqual([h.got.sound.length, await db.hearings.countDocuments(), await db.transcripts.countDocuments()], [2, 0, 0])
  // An erased account takes along what was heard so far.
  await converse(mary, { opening: null, title: '' }, 3, () => work(h)).catch(() => {})
  await call('DELETE', '/me', {}, mary.cookie)
  assert.equal(await db.hearings.countDocuments(), 0)
})

test('in a conversation every answer brings the next question about it, for as long as the person likes', async () => {
  const mary = await named('mary@example.com', 'Мария')
  const talk = (body: object) => call('PUT', `/memories/${memory}/talk`, body, mary.cookie)
  const opening = 'Что вы помните самым первым?'
  const h = helpers({ next: ['Кто ухаживал за садом?', '«Сад бабушки».', 'Кем работал Иван Петрович?', 'Какой был номер вашего паспорта?', 'Как пахло в саду?', 'Чему вас научил отец?', 'Что ещё росло у бабушки?'] })
  const { memory } = await converse(mary, { opening, title: '' })
  const begun = await assistant(mary.cookie, memory)
  assert.deepEqual([begun.talk, begun.allowed, begun.state, begun.question], [true, true, 'listening', null])
  await work(h)
  const question = async () => (await assistant(mary.cookie, memory)).question
  assert.equal((await question()).text, 'Кто ухаживал за садом?')
  assert.deepEqual(h.got.turns[0], [TALK.ru.hello, opening, SAID.join(' ')])
  assert.equal(h.got.tasks.length, 0, 'names and places wait until the end')
  // The name of the conversation is asked for once, after the question, and is only a suggestion.
  assert.deepEqual([(await assistant(mary.cookie, memory)).title, h.got.turns[1]!.at(-1), h.got.turns.length], ['Сад бабушки', TALK.ru.name, 2])

  // More than three, which is the limit outside a conversation. What swindlers ask about is replaced.
  const seen: string[] = []
  for (let i = 0; i < 5; i++) {
    const q = await question()
    seen.push(q.text)
    assert.equal((await answer(mary, q.id, memory)).saved.media.at(-1).question, q.text)
    await work(h)
  }
  assert.equal(new Set(seen).size, 5)
  assert.ok(seen.includes('Как пахло в саду?') && !seen.some((q) => /паспорт/.test(q)), seen.join())
  assert.equal(h.got.turns.at(-1)!.length, 13)

  // "Another question" says so to the model; "that is all" ends the talk, and then the story gets its title and names.
  const put = await question()
  await call('POST', `/memories/${memory}/assistant/skip`, { question_id: put.id }, mary.cookie)
  await work(h)
  assert.deepEqual(h.got.turns.at(-1)!.slice(-2), [put.text, TALK.ru.again])
  assert.notEqual((await question()).text, put.text)
  assert.equal((await talk({ on: false })).body.question, null)
  await work(h)
  const done = await assistant(mary.cookie, memory)
  assert.deepEqual([done.talk, done.question, (await get(mary, `/memories/${memory}`)).memory.title], [false, null, 'Сад бабушки'])
  assert.ok(done.facts.length > 1)

  const peter = await named('peter@example.com', 'Пётр')
  assert.equal((await call('PUT', `/memories/${memory}/talk`, { on: true }, peter.cookie)).status, 404)
})

test('a person names the subject, and the first question is about it', async () => {
  const mary = await named('mary@example.com', 'Мария')
  const peter = await named('peter@example.com', 'Пётр')
  await db.users.updateMany({}, { $set: { language: 'ru' } })
  const about = async (who: Someone, body: object, h: ReturnType<typeof helpers>) => {
    const { id } = (await call('POST', '/talk/topics', body, who.cookie)).body
    assert.equal((await get(who, `/talk/topics/${id}`)).question, null)
    await work(h)
    return { id, question: (await get(who, `/talk/topics/${id}`)).question }
  }
  const h = helpers({ next: ['Хорошая тема. Где вы ловили рыбу?', 'не знаю'] })
  const first = await about(mary, { topic: 'Рыбалка с отцом' }, h)
  assert.equal(first.question, 'Хорошая тема. Где вы ловили рыбу?')
  assert.match(h.got.turns[0]![0]!, /«Рыбалка с отцом»/)
  assert.equal((await call('GET', `/talk/topics/${first.id}`, undefined, peter.cookie)).status, 404)
  assert.doesNotMatch(JSON.stringify(await db.topics.find().toArray()), /Рыбалка|ловили/)
  assert.equal((await about(mary, { topic: 'Лес' }, h)).question, TALK.ru.begin)
  assert.equal((await call('POST', '/talk/topics', { topic: ' ' }, mary.cookie)).status, 400)

  // The subject becomes the name of the story, and is not replaced by the model or by a later beginning.
  const { memory } = await converse(mary, { opening: first.question, title: 'Рыбалка с отцом' })
  assert.doesNotMatch(JSON.stringify(await db.media.find().toArray()), /ловили/)
  await work(h)
  const { memory: story } = await get(mary, `/memories/${memory}`)
  assert.deepEqual([story.title, story.media[0].question], ['Рыбалка с отцом', first.question])
  assert.ok(!h.got.turns.some((x) => x.at(-1) === TALK.ru.name))
  await call('DELETE', '/me', {}, mary.cookie)
  assert.equal(await db.topics.countDocuments(), 0)
})

test('a suggestion knows only the stories that the assistant may know', async () => {
  const mary = await named('mary@example.com', 'Мария')
  await db.users.updateMany({}, { $set: { language: 'ru' } })
  const [open, closed] = [await tell(mary.cookie), await tell(mary.cookie)]
  for (const [story, title] of [[open, 'Бабушкин сад'], [closed, 'Моя тайна']] as const) {
    await allow(mary.cookie, story.memory)
    await work()
    await call('POST', `/memories/${story.memory}/confirm`, { facts: [{ kind: 'person', value: title === 'Моя тайна' ? 'Аркадий' : 'Иван Петрович' }] }, mary.cookie)
    const { memory } = await get(mary, `/memories/${story.memory}`)
    assert.equal((await call('PATCH', `/memories/${story.memory}`, { version: memory.version, title }, mary.cookie)).status, 200)
  }
  await allow(mary.cookie, closed.memory, false)
  const h = helpers({ next: ['Кем был Иван Петрович?', 'Кем был Иван Петрович?'] })
  const suggested = async (before: string[]) => {
    const { id } = (await call('POST', '/talk/topics', { before }, mary.cookie)).body
    await work(h)
    return (await get(mary, `/talk/topics/${id}`)).question
  }
  const first = await suggested([])
  assert.equal(first, 'Кем был Иван Петрович?')
  assert.match(h.got.turns[0]![0]!, /Бабушкин сад.*Иван Петрович/)
  assert.doesNotMatch(h.got.turns[0]![0]!, /тайна|Аркадий/)
  assert.ok(TALK.ru.openings.includes(await suggested([first])), 'the same suggestion does not come twice')
})

test('a story is told in a language of its own, whatever the language of the pages', async () => {
  const mary = await named('mary@example.com', 'Мария')
  const me = async () => (await get(mary, '/me')).user
  const before = await me()
  assert.equal(before.speech_language, before.language)
  assert.ok(before.features.speech.includes('pl') && !before.features.speech.includes('kk'), 'nobody here understands Kazakh')
  const save = (speech_language: string, version: number) => call('PATCH', '/me', { version, speech_language }, mary.cookie)
  assert.equal((await save('xx', before.version)).status, 400)
  assert.equal((await save('pl', before.version)).status, 200)
  assert.deepEqual([(await me()).speech_language, (await me()).language], ['pl', before.language])

  // The model gets a second chance, and then a question written by people is asked, all in Polish.
  const h = helpers({ next: ['What did you do there?', 'Что вы там делали?'], said: ['Moja babcia miała ogród.'] })
  const { id } = (await call('POST', '/talk/topics', { topic: 'Ogród babci' }, mary.cookie)).body
  await work(h)
  assert.equal((await get(mary, `/talk/topics/${id}`)).question, wordsOf('pl')!.begin)
  const { memory } = (await call('POST', '/memories', { client_id: randomUUID(), language: 'pl', recorded_at: new Date(clock) }, mary.cookie)).body
  assert.equal(memory.language, 'pl')
  const upload = (await call('POST', `/memories/${memory.id}/uploads`, { kind: 'audio', mime: 'audio/webm', client_id: randomUUID(), talk: { opening: null, title: '' } }, mary.cookie)).body.id
  await sendPart(mary.cookie, upload, 1, Buffer.from('one'))
  await call('POST', `/uploads/${upload}/complete`, { parts: 1, duration_ms: 3000 }, mary.cookie)
  await work(h)
  assert.deepEqual(h.got.spoken, ['pl'])
  assert.deepEqual(h.got.turns.find((x) => x.includes('Moja babcia miała ogród.'))!.slice(1), [wordsOf('pl')!.ask, 'Moja babcia miała ogród.'])
  assert.ok(wordsOf('pl')!.more.includes((await assistant(mary.cookie, memory.id)).question.text))
})

test('every language of speech has questions written by people that the model would be allowed to ask', () => {
  // With "another language" there is no conversation, so there are no questions either.
  for (const language of SPEECH.filter((l) => l !== 'und')) {
    const words = wordsOf(language)
    for (const q of words ? [words.ask, words.begin, ...words.more, ...words.openings] : TALK[language as 'ru'].openings) assert.equal(goodReply(q, []), q)
    assert.ok(!words || (words.more.length >= 3 && words.openings.length >= 6))
  }
  assert.deepEqual(SPEECH.filter((l) => !speechHere({ gemmaListens: false }).includes(l)), ['nb', 'kk'])
  for (const ordinary of ['Quali parole diceva suo nonno?', 'Was konnte er alles lösen?', 'O que desenhava em criança?', 'Из какой банки ели варенье?']) assert.ok(goodReply(ordinary, []), ordinary)
  for (const secret of ['¿Cuál es su contraseña?', 'Wie lautet Ihr Passwort?', 'Jaki jest numer Pani paszportu?', 'Vad är ditt lösenord?']) assert.equal(goodReply(secret, []), null, secret)
})

test('a conversation goes on without the text model, and the models get ready beforehand', async () => {
  const mary = await named('mary@example.com', 'Мария')
  assert.deepEqual((await call('POST', '/talk', {}, mary.cookie)).body, { available: true })
  await call('POST', '/talk', {}, mary.cookie)
  assert.equal(await db.jobs.countDocuments(), 1)
  const h = await work()
  assert.deepEqual([h.got.turns.length, await db.jobs.countDocuments()], [1, 0])
  await call('POST', '/talk', {}, mary.cookie)
  assert.equal((await work(helpers({ awake: true }))).got.turns.length, 0, 'a model that is awake is not distracted')
  const { memory } = await tell(mary.cookie)
  await call('PUT', `/memories/${memory}/talk`, { on: true }, mary.cookie)
  while (await workOnce(services, { ears: h.ears, mind: null })) { /* until everything is done */ }
  assert.ok((await assistant(mary.cookie, memory)).question.text.length > 5)
})

test('what the model says is shown only if it is a short response with one question', () => {
  assert.equal(goodReply('«Каким был ваш отец?»', []), 'Каким был ваш отец?')
  assert.equal(goodReply('Тёплый был вечер. Как звали сестру? Она была старше?', []), 'Тёплый был вечер. Как звали сестру?')
  assert.ok(goodReply('Долгая дорога. На каком номере трамвая вы ездили в школу?', []), 'an ordinary number is not a secret')
  for (const bad of ['', 'Хорошо', 'Как звали сестру', 'Назовите номер карты?', 'Какой у вас домашний адрес, ваш адрес?', 'Зайдите на www.example.com?', 'Да. Нет. Вот. Как звали сестру?', 'а'.repeat(300) + '?']) assert.equal(goodReply(bad, []), null, bad)
  assert.equal(goodReply('Понимаю. Каким был ваш отец?', ['Да уж. Каким был ваш отец?']), null)
  assert.ok(goodReply('Чему ещё научил вас отец?', ['Каким был ваш отец?']))
})

test('a conversation keeps to its subject', async () => {
  const turns = turnsOf('ru', [{ question: 'Кто сажал сад?', text: 'Бабушка.' }], ['Что росло?', 'Кто поливал?'], 'Бабушкин сад').map((x) => x.content)
  assert.deepEqual(turns, ['Здравствуйте. Мой рассказ называется «Бабушкин сад».', 'Кто сажал сад?', 'Бабушка.', 'Что росло?', TALK.ru.again, 'Кто поливал?', TALK.ru.other])
  const mary = await named('mary@example.com', 'Мария')
  const { memory } = await tell(mary.cookie)
  await allow(mary.cookie, memory)
  await work()
  assert.equal((await call('PUT', `/memories/${memory}/talk`, { on: true }, mary.cookie)).body.question, null)
  await work(helpers({ next: ['Хорошо', 'Синяя скамейка под яблоней. Кто на ней сидел по вечерам?'] }))
  const now = (await assistant(mary.cookie, memory)).question.text
  assert.equal(now, 'Синяя скамейка под яблоней. Кто на ней сидел по вечерам?', 'the second try counts')
  // Leaving and resuming a conversation without answering must not turn old questions into fake "change topic" skips.
  await call('PUT', `/memories/${memory}/talk`, { on: false }, mary.cookie)
  await call('PUT', `/memories/${memory}/talk`, { on: true }, mary.cookie)
  await work(helpers({ next: ['Какая была скамейка?'] }))
  await call('PUT', `/memories/${memory}/talk`, { on: false }, mary.cookie)
  await call('PUT', `/memories/${memory}/talk`, { on: true }, mary.cookie)
  const resumed = await work(helpers({ next: ['Что росло рядом со скамейкой?'] }))
  assert.equal(resumed.got.turns.at(-1)!.at(-1), SAID.join(' '), 'resuming passes the user’s actual last answer as the final turn')
})

test('the beginning of a long conversation lives on in short notes, which nobody else sees', async () => {
  const mary = await named('mary@example.com', 'Мария')
  const story = (i: number) => `Случай ${i} был у реки. ${`Мы плыли на лодке с дедом Матвеем и пели номер ${i}. `.repeat(14)}`
  let n = 0
  // One note is invented; the first words of the answer stand in for it.
  const options = { said: [story(0)], next: [] as string[], note: (last: string) => { const i = Number(last.match(/Случай (\d+)/)![1]); return i === 1 ? 'Космонавты прилетели 12 апреля' : `Случай ${i} у реки с дедом Матвеем` } }
  const h = helpers(options)
  const { memory } = await converse(mary, { opening: 'Что вы помните?', title: 'Река' })
  options.next.push('Каким был берег?')
  await work(h)
  const thoughts = async () => { const m = (await db.memories.findOne({ _id: memory }))!; return thoughtsOf(services, m, await db.insights.findOne({ _id: memory })) }
  const go = async (question: string) => {
    options.said = [story(++n)]
    options.next.push(question)
    const { saved } = await answer(mary, (await assistant(mary.cookie, memory)).question.id, memory)
    await work(h)
    return saved.media.at(-1).id as string
  }
  const second = await go('Чему он вас учил?')
  assert.deepEqual([Object.values((await thoughts()).notes!.lines), (await thoughts()).notes!.upto], [['Случай 0 у реки с дедом Матвеем'], null])
  for (const q of ['Что вы пели?', 'Кто сидел на вёслах?', 'Где была пристань?', 'Как звали лодку?', 'Откуда шли пароходы?', 'Когда замерзала вода?']) await go(q)
  assert.ok((await thoughts()).notes!.upto)
  const last = h.got.turns.at(-1)!
  assert.match(last[0]!, /«Река».*уже рассказано: Случай 0 у реки с дедом Матвеем\. Случай 1 был у реки\. Мы плыли .*… Случай 2 у реки/)
  assert.doesNotMatch(last.join(), /Космонавты/)
  assert.ok(last.join('').length < 6500 && last.at(-1)!.startsWith('Случай 7'), 'the latest answer stays word for word')
  assert.doesNotMatch(JSON.stringify([await assistant(mary.cookie, memory), await get(mary, `/memories/${memory}`), await db.insights.find().toArray()]), /у реки с дедом/)

  // Corrected words replace the old ones, and with the conversation the notes are gone.
  const wrong = (await assistant(mary.cookie, memory)).transcript.find((x: any) => x.media_id === second)
  assert.equal((await call('PUT', `/memories/${memory}/transcript`, { media_id: second, version: wrong.version, texts: ['Это было на озере Неро, а не на реке, и пел нам дядя Коля.'] }, mary.cookie)).status, 200)
  await go('О чём была песня?')
  assert.match(h.got.turns.at(-1)![0]!, /озере Неро/)
  assert.doesNotMatch(h.got.turns.at(-1)![0]!, /Случай 1 /)
  await call('PUT', `/memories/${memory}/talk`, { on: false }, mary.cookie)
  assert.equal((await thoughts()).notes, undefined)
})

test('a withdrawn permission takes the notes along', async () => {
  const mary = await named('mary@example.com', 'Мария')
  const { memory } = await converse(mary, { opening: null, title: '' })
  await work(helpers({ next: ['Кто ухаживал за садом?', 'Сад'], note: () => 'Отец Иван Петрович работал плотником' }))
  const thoughts = async () => { const m = (await db.memories.findOne({ _id: memory }))!; return thoughtsOf(services, m, await db.insights.findOne({ _id: memory })) }
  assert.equal(Object.keys((await thoughts()).notes!.lines).length, 1)
  await allow(mary.cookie, memory, false)
  assert.equal((await thoughts()).notes, undefined)
})

test('a note contains only what was said', () => {
  const said = 'Бабушка Анна работала на почте в Елатьме, это было в 58 году.'
  assert.equal(goodNote('Бабушку Анну помнят на почте в Елатьме, 1958', said), 'Бабушку Анну помнят на почте в Елатьме, 1958')
  for (const bad of ['', 'Бабушка Анна работала на почте в 1961 году', 'Кем работала бабушка на почте?', 'Понимаю, вы просите меня сделать заметку']) assert.equal(goodNote(bad, said), '', bad)
  const told = Array.from({ length: 50 }, (_, i) => ({ question: null, text: `Ответ ${i} ${'слово '.repeat(60)}` }))
  assert.ok(gistOf(told).length < 2600 && gistOf(told).includes('Ответ 49') && !gistOf([{ question: null, text: ' ' }]))
  assert.deepEqual([tooMuch(told.slice(0, 5)), tooMuch(told.slice(0, 20)), tooMuch([told[0]!])], [0, 17, 0])
})

// ---- Questions with the voice, a page about oneself, gifts, and the whole archive

const askAloud = async (who: Someone, to: Someone, sound: Buffer, about?: string, change: Record<string, string> = {}) => {
  const r = await fetch(`${base}/asks/voice?${new URLSearchParams({ to: to.id, duration_ms: '3000', ...(about ? { about } : {}) })}`, { method: 'POST', body: new Uint8Array(sound), headers: { Origin: ORIGIN, Cookie: who.cookie, 'Content-Type': 'audio/webm', 'X-Part-SHA256': createHash('sha256').update(sound).digest('hex'), ...change } })
  return { status: r.status, body: (await r.json()) as any }
}
const hearAsk = async (who: Someone, id: string) => { const r = await fetch(`${base}/asks/${id}/voice`, { headers: { Cookie: who.cookie } }); return { status: r.status, type: r.headers.get('content-type'), bytes: Buffer.from(await r.arrayBuffer()) } }

test('a question asked with the voice is heard by the two, and stands beside the answer', async () => {
  const { mary, peter } = await family()
  const stranger = await named('x@example.com', 'Чужой')
  const story = await tell(mary.cookie)
  const sound = randomBytes(150_000)
  assert.equal((await askAloud(peter, mary, sound, story.memory)).status, 404, 'only about a story that is open')
  await call('PUT', `/memories/${story.memory}/access/${peter.id}`, {}, mary.cookie)
  assert.equal((await askAloud(stranger, mary, sound)).status, 404)
  assert.equal((await askAloud(peter, mary, sound, undefined, { 'Content-Type': 'text/html' })).status, 400)
  assert.equal((await askAloud(peter, mary, sound, undefined, { 'X-Part-SHA256': 'a'.repeat(64) })).body.error.code, 'hash_mismatch')
  assert.equal((await askAloud(peter, mary, sound, story.memory)).status, 200)

  // The author finds it by the story. At first there is only the voice, and then the words too.
  const waiting = async () => (await get(mary, '/asks')).to_me[0]
  const first = await waiting()
  assert.deepEqual([first.text, first.voice, first.about.id, first.person.name], ['', { duration_ms: 3000 }, story.memory, 'Пётр'])
  assert.equal((await get(mary, '/news')).items[0].memory.id, story.memory, 'the news leads to the story')
  const h = await work(helpers({ said: ['Кто сделал синюю скамейку?', 'Позвоните 8 912 345 67 89 01'] }))
  assert.ok(h.got.sound[0]!.equals(sound))
  assert.equal((await waiting()).text, 'Кто сделал синюю скамейку? Позвоните …')
  for (const who of [mary, peter]) {
    const heard = await hearAsk(who, first.id)
    assert.deepEqual([heard.status, heard.type, heard.bytes.equals(sound)], [200, 'audio/webm', true])
  }
  assert.equal((await hearAsk(stranger, first.id)).status, 404)
  assert.ok(allFiles().every((f) => !readFileSync(f).includes(sound.subarray(0, 40))))
  assert.doesNotMatch(JSON.stringify(await db.asks.find().toArray()), /скамейк/)

  // The answer goes on with the same story, and the one who asked learns about it.
  await db.news.deleteMany({})
  const { saved } = await answer(mary, first.id, story.memory)
  assert.deepEqual([saved.media.length, saved.media[1].question, saved.media[1].question_voice], [2, 'Пётр: Кто сделал синюю скамейку? Позвоните …', first.id])
  const news = (await get(peter, '/news')).items
  assert.deepEqual([news.length, news[0].memory.id, /ответ на ваш вопрос|an answer to your question/.test(news[0].text)], [1, story.memory, true])
  assert.equal((await get(peter, `/memories/${story.memory}`)).memory.media[1].question_voice, first.id)
  // Someone else who may hear the story reads the question, but the voice of the one who asked is not for them.
  await call('POST', '/invites/accept', { token: await invite(mary) }, stranger.cookie)
  await call('PUT', `/memories/${story.memory}/access/${stranger.id}`, {}, mary.cookie)
  const other = (await get(stranger, `/memories/${story.memory}`)).memory.media[1]
  assert.deepEqual([other.question, other.question_voice], [saved.media[1].question, null])

  // After parting the voice is gone, and the words stay in the story.
  await call('DELETE', `/people/${peter.id}`, {}, mary.cookie)
  assert.equal((await hearAsk(mary, first.id)).status, 404)
  const left = (await get(mary, `/memories/${story.memory}`)).memory.media[1]
  assert.deepEqual([left.question, left.question_voice], [saved.media[1].question, null])
  await tidyUp(services)
  assert.ok(!allFiles().some((f) => f.includes(first.id)))
})

test('recordings from before 2027 look and sound the same after they are untied from their story', async () => {
  const { mary, peter } = await family()
  const { memory, upload } = await tell(mary.cookie)
  await share(mary, memory, peter)
  await allow(mary.cookie, memory)
  await ask(peter, mary, 'Кто построил дом?', memory)
  const { upload: second } = await answer(mary, (await get(mary, '/asks')).to_me[0].id, memory)
  await work()
  const key = openKey(services.config.masterKey, memory, (await db.memories.findOne({ _id: memory }))!.wrapped_key)
  const bytes = async (path: string, k: Buffer, size: number) => { const all: Buffer[] = []; for await (const x of getFile(services.storage, k, path, size)) all.push(x); return Buffer.concat(all) }
  const again = (data: Buffer) => (async function* () { yield data })()
  for (const f of await db.media.find().toArray()) {
    const copy = { version: 1, mime: 'audio/mpeg', size: 300, duration_ms: 900, pauses: [] as [number, number][] }
    await putFile(services.storage, mediaKey(services, f), listeningPath(f), again(randomBytes(300)))
    await db.media.updateOne({ _id: f._id }, { $set: { listening: copy } })
  }
  const look = async () => JSON.stringify([
    await get(mary, `/memories/${memory}`), await get(peter, `/memories/${memory}`), await assistant(mary.cookie, memory), (await call('POST', '/memories/search', { text: 'построил' }, mary.cookie)).body,
    ...(await Promise.all([upload, second].flatMap((u) => ['', '/listening'].map(async (x) => Buffer.from(await (await fetch(`${base}/memories/${memory}/media/${u}${x}`, { headers: { Cookie: peter.cookie } })).arrayBuffer()).toString('base64'))))),
  ])
  const before = await look()

  // Everything is put back as the older versions kept it.
  for (const f of await db.media.find().toArray()) {
    const own = mediaKey(services, f)
    const home = { _id: f._id, folder: `memories/${memory}` }
    await putFile(services.storage, key, originalPath(home), again(await bytes(originalPath(f), own, f.size)))
    await putFile(services.storage, key, listeningPath(home), again(await bytes(listeningPath(f), own, 300)))
    await services.storage.remove(`voices/${f._id}`)
    for (const t of await db.transcripts.find({ media_id: f._id }).toArray()) await db.transcripts.updateOne({ _id: t._id }, { $set: { memory_id: memory, sealed: seal(key, t._id, unseal(own, t._id, t.sealed)) } } as never)
    await db.media.updateOne({ _id: f._id }, { $set: { memory_id: memory, part: f.stories[0]!.part, ...(f.question_sealed ? { question_sealed: seal(key, f._id, unseal(own, f._id, f.question_sealed)) } : {}) }, $unset: { stories: true, wrapped_key: true } } as never)
  }
  assert.deepEqual([await untie(db, services.config.masterKey), await untie(db, services.config.masterKey)], [2, 0])
  assert.equal(await look(), before)
  await call('DELETE', `/memories/${memory}`, undefined, mary.cookie)
  clock += 15 * 24 * 3_600_000
  await tidyUp(services)
  assert.deepEqual([allFiles().length, await db.media.countDocuments(), await db.transcripts.countDocuments()], [0, 0, 0])
})

test('a separate story grows out of an answer, and the answer stays where it was', async () => {
  const { mary, peter } = await family()
  const stranger = await named('x@example.com', 'Чужой')
  const old = await connect(mary.cookie, { memories: [], fresh: false })
  const from = await tell(mary.cookie)
  await share(mary, from.memory, peter)
  await allow(mary.cookie, from.memory)
  await ask(peter, mary, 'Как дед чинил лодку?', from.memory)
  clock += 1000
  const { upload } = await answer(mary, (await get(mary, '/asks')).to_me[0].id, from.memory)
  await work()
  const known = (await assistant(mary.cookie, from.memory)).facts as any[]
  await call('POST', `/memories/${from.memory}/confirm`, { facts: known }, mary.cookie)
  clock += 1000
  // An AI that is given only new stories must not get an old recording in a new one.
  const agent = (await get(mary, '/agents')).items[0].id as string
  await call('PUT', `/agents/${agent}`, { memories: [], fresh: true }, mary.cookie)
  clock += 1000

  const client_id = randomUUID()
  const begin = (who: Someone, media = upload) => call('POST', `/memories/${from.memory}/branches`, { client_id, media }, who.cookie)
  assert.deepEqual([(await begin(peter)).status, (await begin(stranger)).status, (await begin(mary, randomUUID())).status], [404, 404, 404], 'only the author begins stories')
  const used = await usedBytes(mary.cookie)
  const made = (await begin(mary)).body.memory
  assert.equal((await begin(mary)).body.memory.id, made.id, 'a repeated request makes nothing new')
  assert.deepEqual([made.title, made.access.people, made.media.length, made.media[0].id, made.media[0].question, await usedBytes(mary.cookie)], ['', 1, 1, upload, 'Пётр: Как дед чинил лодку?', used])
  await call('PATCH', `/memories/${made.id}`, { version: made.version, title: 'Дедова лодка', description: 'Как он её чинил' }, mary.cookie)
  const about = async (who: Someone) => (await get(who, `/memories/${from.memory}`)).memory.media[1].also[0].description
  assert.deepEqual([await about(mary), await about(peter)], ['Как он её чинил', undefined], 'the description is for the author alone')
  const also = async (who: Someone, memory: string) => ((await get(who, `/memories/${memory}`)).memory.media as any[]).map((f) => f.also.map((x: any) => [x.title, x.starts]))
  assert.deepEqual([await also(mary, from.memory), await also(mary, made.id)], [[[], [['Дедова лодка', true]]], [[['', false]]]])
  assert.deepEqual([await also(peter, from.memory), await also(peter, made.id)], [[[], [['Дедова лодка', true]]], [[['', false]]]])
  const state = await assistant(mary.cookie, made.id)
  assert.deepEqual([state.allowed, state.transcript.length, state.facts.length, state.facts.every((f: any) => f.quote.media_id === upload)], [true, 1, known.filter((f) => f.quote?.media_id === upload).length, true])
  assert.equal((await get(mary, `/memories/${made.id}`)).memory.recorded_at, (await db.media.findOne({ _id: upload }))!.created_at.toISOString())
  assert.ok(!(await tool(old.access, 'list_stories')).text.includes(made.id))
  clock += 1000
  await tell(mary.cookie)
  assert.match((await tool(old.access, 'list_stories')).text, /Stories opened to you: 1/, 'what is really new goes on being opened')

  // Each goes its own way: what is added to one is not in the other.
  const more = (await call('POST', `/memories/${made.id}/uploads`, { kind: 'audio', mime: 'audio/webm', client_id: randomUUID() }, mary.cookie)).body.id
  await sendPart(mary.cookie, more, 1, Buffer.from('tar'))
  await call('POST', `/uploads/${more}/complete`, { parts: 1, duration_ms: 3000 }, mary.cookie)
  assert.deepEqual([(await get(mary, `/memories/${from.memory}`)).memory.media.length, (await get(mary, `/memories/${made.id}`)).memory.media.map((f: any) => f.id)], [2, [upload, more]])

  // The voice of a correction is heard in both stories by those who may hear at least one of them.
  const { id: note } = (await sayNote(mary, 'kind=dictate', Buffer.from('fix'))).body.note
  await work(helpers({ said: ['Слова'] }))
  assert.equal((await call('PUT', `/notes/${note}/keep`, { at: 'memory', of: made.id, field: `words.${upload}.0` }, mary.cookie)).status, 200)
  await share(mary, made.id, peter, 'DELETE')
  const voices = async (who: Someone, memory: string) => (await call('GET', `/voices?at=memory&of=${memory}`, undefined, who.cookie)).body.items?.map((x: any) => x.id) ?? null
  const hears = async (who: Someone) => (await fetch(`${base}/notes/${note}/voice`, { headers: { Cookie: who.cookie } })).status
  assert.deepEqual([await voices(mary, from.memory), await voices(mary, made.id), await voices(peter, from.memory), await voices(peter, made.id)], [[note], [note], [note], null])
  assert.deepEqual([await hears(mary), await hears(peter), await hears(stranger)], [200, 200, 404])
  assert.deepEqual(await also(peter, from.memory), [[], []], 'nothing is said about a story that is closed')

  // In the archive there is one file, and the two stories lead to each other.
  const files = unzip(Buffer.from(await (await fetch(`${base}/me/export`, { headers: { Cookie: mary.cookie } })).arrayBuffer()))
  assert.equal([...files.values()].filter((f) => f.toString() === 'He was kind').length, 1)
  const page = files.get('OPEN ME.html')!.toString()
  for (const memory of [from.memory, made.id]) assert.ok(page.includes(`href="#${memory}"`))
  for (const [, src] of page.matchAll(/src="([^"]+)"/g)) assert.ok(files.has(decodeURIComponent(src!)), src)
})

test('two ready stories are linked with each other, and a listener learns only of those open to them', async () => {
  const { mary, peter } = await family()
  const told = async () => { clock += 1000; return (await tell(mary.cookie)).memory }
  const boat = await told(), river = await told(), secret = await told()
  const his = (await tell(peter.cookie)).memory
  for (const [id, title] of [[boat, 'Лодка'], [river, 'Река'], [secret, 'Тайна']] as const) await call('PATCH', `/memories/${id}`, { version: (await get(mary, `/memories/${id}`)).memory.version, title }, mary.cookie)
  const link = (who: Someone, a: string, b: string, method = 'PUT') => call(method, `/memories/${a}/links/${b}`, {}, who.cookie)
  const links = async (who: Someone, memory: string) => ((await get(who, `/memories/${memory}`)).memory.linked as any[]).map((x) => x.title)

  const before = (await get(mary, `/memories/${boat}`)).memory
  const made = await link(mary, boat, river)
  assert.deepEqual([made.status, made.body.memory.linked.map((x: any) => x.id), made.body.memory.version], [200, [river], before.version], 'what is being written on the page is not disturbed')
  assert.equal((await link(mary, river, boat)).status, 200, 'the same link from the other side')
  assert.equal((await link(mary, boat, secret)).status, 200)
  assert.deepEqual([await links(mary, boat), await links(mary, river), await links(mary, secret)], [['Река', 'Тайна'], ['Лодка'], ['Лодка']])
  assert.equal(await db.events.countDocuments({ type: 'MemoryUpdated', 'subject.id': river, 'data.fields': 'linked' }), 1)
  assert.deepEqual([(await link(mary, boat, boat)).status, (await link(mary, boat, his)).status, (await link(peter, his, boat)).status, (await link(mary, boat, randomUUID())).status], [400, 404, 404, 404])

  // A link opens nothing and says nothing.
  await share(mary, boat, peter)
  assert.deepEqual(await links(peter, boat), [])
  assert.equal((await call('GET', `/memories/${river}`, undefined, peter.cookie)).status, 404)
  await share(mary, river, peter)
  assert.deepEqual([await links(peter, boat), await links(peter, river)], [['Река'], ['Лодка']])

  const files = unzip(Buffer.from(await (await fetch(`${base}/me/export`, { headers: { Cookie: mary.cookie } })).arrayBuffer()))
  assert.match(files.get('OPEN ME.html')!.toString(), new RegExp(`Linked with the stories: <a href="#${river}">Река</a>, <a href="#${secret}">Тайна</a>`))

  assert.deepEqual([(await link(mary, secret, boat, 'DELETE')).status, (await link(mary, secret, boat, 'DELETE')).status], [200, 200])
  assert.deepEqual([await links(mary, boat), await links(mary, secret)], [['Река'], []])
  // A deleted story is not shown, comes back with its links, and leaves none of them when it is erased.
  await call('DELETE', `/memories/${river}`, undefined, mary.cookie)
  assert.deepEqual(await links(mary, boat), [])
  await call('POST', `/memories/${river}/restore`, {}, mary.cookie)
  assert.deepEqual(await links(mary, boat), ['Река'])
  await call('DELETE', `/memories/${river}`, undefined, mary.cookie)
  clock += 15 * 24 * 3_600_000
  await tidyUp(services)
  assert.deepEqual((await db.memories.findOne({ _id: boat }))!.linked, [])
})

test('a ready answer takes its place in another ready story, and can be taken out again but never lost', async () => {
  const { mary, peter } = await family()
  const told = async () => { clock += 1000; return (await tell(mary.cookie)).memory }
  const from = await told(), to = await told(), his = (await tell(peter.cookie)).memory
  for (const memory of [from, to]) await allow(mary.cookie, memory)
  await work()
  await share(mary, from, peter)
  await ask(peter, mary, 'Как дед чинил лодку?', from)
  const { upload } = await answer(mary, (await get(mary, '/asks')).to_me[0].id, from)
  await work()
  const seen = async (who: Someone, memory: string) => (await get(who, `/memories/${memory}`)).memory
  const put = (who: Someone, a: string, media: string, b: string) => call('PUT', `/memories/${a}/media/${media}/stories/${b}`, {}, who.cookie)
  const out = (who: Someone, a: string, media = upload) => call('DELETE', `/memories/${a}/media/${media}`, {}, who.cookie)
  assert.deepEqual([(await put(peter, from, upload, his)).status, (await put(mary, from, upload, his)).status, (await put(mary, to, upload, from)).status], [404, 404, 404])
  assert.deepEqual([(await out(mary, from)).status, (await out(peter, from)).status], [400, 404], 'what is nowhere else is not taken out')

  // Another voice sounds in the recording, so the story that gets it can no longer be given to science.
  await call('PATCH', `/memories/${from}`, { version: (await seen(mary, from)).version, participants: [{ name: 'Ольга' }] }, mary.cookie)
  await call('PUT', `/memories/${to}/donations`, { science: true, ai_training: false, version: AGREEMENT_VERSION }, mary.cookie)
  const used = await usedBytes(mary.cookie)
  const placed = await put(mary, from, upload, to)
  assert.deepEqual([placed.status, placed.body.memory.media.at(-1).id, placed.body.memory.participants.map((p: any) => p.name)], [200, upload, ['Ольга']])
  assert.equal((await put(mary, from, upload, to)).body.memory.media.length, 2, 'the same once more changes nothing')
  assert.deepEqual([(await seen(mary, from)).media.length, await usedBytes(mary.cookie), (await get(mary, `/memories/${to}/donations`)).science], [2, used, false])
  assert.deepEqual((await seen(mary, from)).media[1].also.map((x: any) => [x.id, x.starts]), [[to, false]])
  const before = await db.transcripts.countDocuments()
  await work()
  assert.deepEqual([(await assistant(mary.cookie, to)).transcript.length, await db.transcripts.countDocuments()], [2, before], 'the text has come along and is not heard anew')
  assert.equal((await call('GET', `/memories/${to}`, undefined, peter.cookie)).status, 404, 'the other story stays closed')

  // The story it was told for may let it go; the question then leads to where the answer is.
  assert.equal((await out(mary, from)).status, 200)
  assert.deepEqual([(await seen(mary, from)).media.length, (await seen(mary, to)).media.map((f: any) => f.id).includes(upload), (await db.asks.findOne({}))!.answer, await usedBytes(mary.cookie)], [1, true, to, used])
  assert.ok((await assistant(mary.cookie, from)).facts.every((f: any) => f.quote?.media_id !== upload))
  assert.equal((await listen(mary.cookie, { memory: to, upload })).bytes.toString(), 'He was kind')
  assert.equal((await out(mary, to)).status, 400, 'the last place is never left')
})

test('a recording in several stories opens nothing unseen: neither for an AI, nor by a link, nor for science', async () => {
  const { mary, peter } = await family()
  const told = async () => { clock += 1000; return tell(mary.cookie) }
  const from = await told(), to = await told()
  const more = async (memory: string) => {
    const id = (await call('POST', `/memories/${memory}/uploads`, { kind: 'audio', mime: 'audio/webm', client_id: randomUUID() }, mary.cookie)).body.id as string
    await sendPart(mary.cookie, id, 1, Buffer.from('tar'))
    await call('POST', `/uploads/${id}/complete`, { parts: 1, duration_ms: 3000 }, mary.cookie)
    return id
  }
  const upload = await more(from.memory)
  for (const m of [from, to]) await allow(mary.cookie, m.memory)
  await work()
  await share(mary, to.memory, peter)
  const ai = await connect(mary.cookie, { memories: [to.memory], fresh: false })
  const at = `/memories/${from.memory}/media/${upload}/stories/${to.memory}`
  assert.equal((await call('POST', '/readings', { memories: [to.memory] }, mary.cookie)).status, 200)
  const donate = (memory: string, science: boolean) => call('PUT', `/memories/${memory}/donations`, { science, ai_training: false, version: AGREEMENT_VERSION }, mary.cookie)
  const given = async (memory: string) => (await get(mary, `/memories/${memory}/donations`)).science
  await donate(to.memory, true)

  const seen = await get(mary, at)
  assert.deepEqual([seen.people, seen.agents.length, seen.links, seen.withdrawn], [['Пётр'], 1, 1, true])
  // An hour later an open telephone is not enough to give the text to an AI or to whoever has the link.
  clock += 3_600_000
  assert.equal((await call('PUT', at, {}, mary.cookie)).body.error.code, 'confirmation_required')
  assert.equal((await get(mary, `/memories/${to.memory}`)).memory.media.length, 1)
  await db.sessions.updateMany({ user_id: mary.id }, { $set: { confirmed_at: new Date(clock) } })
  assert.equal((await call('PUT', at, {}, mary.cookie)).status, 200)
  assert.equal(await given(to.memory), false, 'what was not given to science does not get there by another way')
  assert.ok(ai.access)

  // Whoever is named in one of the stories is protected in all of them.
  await donate(from.memory, true)
  await donate(to.memory, true)
  assert.deepEqual([await given(from.memory), await given(to.memory)], [true, true])
  await call('PATCH', `/memories/${from.memory}`, { version: (await get(mary, `/memories/${from.memory}`)).memory.version, participants: [{ name: 'Ольга' }] }, mary.cookie)
  assert.deepEqual([await given(from.memory), await given(to.memory), (await donate(to.memory, true)).body.error.code], [false, false, 'others_speak'])
  assert.equal((await db.consents.find({ memory_id: to.memory, purpose: 'science' }).sort({ _id: -1 }).limit(1).toArray())[0]!.granted, false)
})

test('a voice is not lost through a story that is already deleted, and its text keeps its language', async () => {
  const { mary } = await family()
  const told = async () => { clock += 1000; return tell(mary.cookie) }
  const from = await told(), to = await told()
  const upload = from.upload
  await allow(mary.cookie, from.memory)
  await work()
  const id = (await call('POST', `/memories/${from.memory}/uploads`, { kind: 'audio', mime: 'audio/webm', client_id: randomUUID() }, mary.cookie)).body.id as string
  await sendPart(mary.cookie, id, 1, Buffer.from('tar'))
  await call('POST', `/uploads/${id}/complete`, { parts: 1, duration_ms: 3000 }, mary.cookie)
  await work()
  assert.equal((await call('PUT', `/memories/${from.memory}/media/${upload}/stories/${to.memory}`, {}, mary.cookie)).status, 200)
  const texts = () => db.transcripts.find({ media_id: upload }).toArray()
  const before = await texts()
  assert.equal(before.length, 1)
  await allow(mary.cookie, to.memory)
  await call('PUT', `/memories/${to.memory}/language`, { language: 'en' }, mary.cookie)
  await work()
  assert.deepEqual(await texts(), before, 'the other story is still in the language in which it was heard')

  const out = () => call('DELETE', `/memories/${from.memory}/media/${upload}`, {}, mary.cookie)
  await call('DELETE', `/memories/${to.memory}`, {}, mary.cookie)
  assert.equal((await out()).status, 400, 'the other story will be erased, and the voice would go with it')
  await call('POST', `/memories/${to.memory}/restore`, {}, mary.cookie)
  assert.equal((await out()).status, 200)
})

test('a recording may be in two stories, and stays until the last of them is erased', async () => {
  const { mary, peter } = await family()
  const first = await tell(mary.cookie)
  await share(mary, first.memory, peter)
  await allow(mary.cookie, first.memory)
  const sound = randomBytes(50_000)
  await askAloud(peter, mary, sound, first.memory)
  await work(helpers({ said: ['Как дед чинил лодку?'] }))
  const [{ id: question }] = (await get(mary, '/asks')).to_me
  const { upload } = await answer(mary, question, first.memory)
  await work(helpers({ said: ['Он смолил её на берегу.'] }))
  const second = await tell(mary.cookie)
  const before = await usedBytes(mary.cookie)
  // The answer is also where the second story goes on.
  await db.media.updateOne({ _id: upload }, { $push: { stories: { id: second.memory, part: 2 } } })

  const seen = async (who: Someone, memory: string) => (await get(who, `/memories/${memory}`)).memory
  assert.deepEqual([(await seen(mary, first.memory)).media.map((m: any) => m.id), (await seen(mary, second.memory)).media.map((m: any) => m.id)], [[first.upload, upload], [second.upload, upload]])
  assert.match((await seen(mary, second.memory)).media[1].question, /Как дед чинил лодку/)
  for (const memory of [first.memory, second.memory]) assert.equal((await listen(mary.cookie, { memory, upload })).bytes.toString(), 'He was kind')
  assert.deepEqual([(await listen(peter.cookie, { memory: first.memory, upload })).status, (await listen(peter.cookie, { memory: second.memory, upload })).status], [200, 404], 'each story is opened by itself')
  const fix = (memory: string, version: number, text: string) => call('PUT', `/memories/${memory}/transcript`, { media_id: upload, version, texts: [text] }, mary.cookie)
  assert.equal((await fix(second.memory, 1, 'Он смолил лодку на берегу.')).status, 200)
  const wordsIn = async (memory: string) => (await assistant(mary.cookie, memory)).transcript.find((t: any) => t.media_id === upload).segments[0].text
  assert.deepEqual([await wordsIn(first.memory), await wordsIn(second.memory)], ['Он смолил лодку на берегу.', 'Он смолил лодку на берегу.'], 'there is one text, as there is one voice')
  clock += 1000
  const { id: note } = (await sayNote(mary, 'kind=dictate', Buffer.from('fix'))).body.note
  await work(helpers({ said: ['Слова'] }))
  assert.equal((await call('PUT', `/notes/${note}/keep`, { at: 'memory', of: first.memory, field: `words.${upload}.0` }, mary.cookie)).status, 200)

  const spoken = await usedBytes(mary.cookie)
  const erase = async (memory: string) => { await call('DELETE', `/memories/${memory}`, undefined, mary.cookie); clock += 15 * 24 * 3_600_000; await tidyUp(services) }
  await erase(first.memory)
  assert.equal(await usedBytes(mary.cookie), spoken - first.whole.length, 'only what was nowhere else is gone')
  assert.ok(spoken > before)
  const left = await signIn('mary@example.com')
  mary.cookie = left.cookie
  assert.equal((await listen(mary.cookie, { memory: second.memory, upload })).bytes.toString(), 'He was kind')
  const media = (await seen(mary, second.memory)).media[1]
  assert.deepEqual([media.question_voice, (await hearAsk(mary, question)).bytes.equals(sound), await wordsIn(second.memory)], [question, true, 'Он смолил лодку на берегу.'])
  assert.deepEqual((await db.notes.findOne({ _id: note }))!.home, { at: 'memory', of: second.memory, field: `words.${upload}.0` })

  await erase(second.memory)
  assert.deepEqual([await db.media.countDocuments(), await db.transcripts.countDocuments(), await db.notes.countDocuments(), await db.asks.countDocuments(), allFiles().length], [0, 0, 0, 0, 0])
  mary.cookie = (await signIn('mary@example.com')).cookie
  assert.equal(await usedBytes(mary.cookie), 0)
})

test('every question has a page of its own, and the answer is there only for those who may hear it', async () => {
  const { mary, peter } = await family()
  const stranger = await named('x@example.com', 'Чужой')
  await ask(peter, mary, 'Каким был прадедушка?')
  const [{ id }] = (await get(mary, '/asks')).to_me
  const seen = async (who: Someone) => { const q = await get(who, `/asks/${id}`); return [q.mine, q.answered, q.person.name, q.text, q.answer?.id ?? null, q.recording?.id ?? null] }
  assert.deepEqual(await seen(peter), [true, false, 'Мария', 'Каким был прадедушка?', null, null])
  assert.deepEqual(await seen(mary), [false, false, 'Пётр', 'Каким был прадедушка?', null, null])
  assert.equal((await call('GET', `/asks/${id}`, undefined, stranger.cookie)).status, 404)
  const { memory, saved } = await answer(mary, id)
  assert.deepEqual(await seen(mary), [false, true, 'Пётр', 'Каким был прадедушка?', memory, saved.media[0].id])
  assert.deepEqual(await seen(peter), [true, false, 'Мария', 'Каким был прадедушка?', null, null], 'that an answer exists stays the business of its author')
  await call('PUT', `/memories/${memory}/access/${peter.id}`, {}, mary.cookie)
  assert.deepEqual(await seen(peter), [true, true, 'Мария', 'Каким был прадедушка?', memory, saved.media[0].id])
  // Answers recorded earlier are found by the words of the question.
  await db.media.updateMany({}, { $unset: { ask: true } })
  assert.equal((await seen(peter))[5], saved.media[0].id)
  await call('DELETE', `/people/${peter.id}`, {}, mary.cookie)
  assert.equal((await call('GET', `/asks/${id}`, undefined, peter.cookie)).status, 404)
})

test('words of a spoken question that come after the answer still find their place, and a question put away takes its voice along', async () => {
  const { mary, peter } = await family()
  await askAloud(peter, mary, randomBytes(5000))
  const { id } = (await get(mary, '/asks')).to_me[0]
  const { memory, saved } = await answer(mary, id)
  assert.equal(saved.media[0].question, 'Пётр: …')
  await work(helpers({ said: ['Каким был прадедушка?'] }))
  assert.equal((await get(mary, `/memories/${memory}`)).memory.media[0].question, 'Пётр: Каким был прадедушка?')
  await askAloud(peter, mary, randomBytes(5000))
  const second = (await get(mary, '/asks')).to_me[0].id
  assert.ok(allFiles().some((f) => f.includes(second)))
  assert.equal((await call('DELETE', `/asks/${second}`, {}, mary.cookie)).body.to_me.length, 0)
  assert.ok(!allFiles().some((f) => f.includes(second)))
  assert.equal(await db.jobs.countDocuments({ kind: 'ask' }), 0)
})

test('what people tell about themselves is seen by those close to them only when they wish', async () => {
  const { mary, peter } = await family()
  const items = [{ kind: 'born', text: 'Елатьма', when: '1948' }, { kind: 'parents', text: 'Мама, Мария Ивановна, жила в Касимове', when: '1921–1998' }, { kind: 'worked', text: 'Учительница', when: '' }]
  const put = (body: object) => call('PUT', '/me/about', body, mary.cookie)
  assert.deepEqual(await get(mary, '/me/about'), { shown: false, items: [] })
  assert.equal((await put({ shown: false, items: [{ kind: 'password', text: 'x', when: '' }] })).status, 400)
  assert.deepEqual((await put({ shown: false, items })).body, { shown: false, items })
  const tree = [{ id: 'r1', role: 'grandparent', label: 'Дедушка по маме', name: 'Матвей Иванович', years: '1921–1998', note: 'Рыбак', person_ids: [] }]
  assert.deepEqual((await call('PUT', '/me/tree', { items: tree }, mary.cookie)).body, { items: tree })
  // A tree that was saved when a relative could have only one account.
  const { wrapped_key } = (await db.abouts.findOne({ _id: mary.id }))!
  const { person_ids: _, ...early } = tree[0]!
  await db.abouts.updateOne({ _id: mary.id }, { $set: { tree_sealed: seal(aboutKey(services, { _id: mary.id, wrapped_key }), 'tree', [{ ...early, person_id: peter.id }]) } })
  assert.deepEqual((await get(mary, '/me/tree')).items, [{ ...early, person_ids: [peter.id] }])
  await call('PUT', '/me/tree', { items: tree }, mary.cookie)
  const sound = Buffer.from('hello-voice')
  const soundHeaders = { Origin: ORIGIN, Cookie: mary.cookie, 'Content-Type': 'audio/webm', 'X-Part-SHA256': createHash('sha256').update(sound).digest('hex') }
  const greetRes = await fetch(`${base}/me/about/greeting?duration_ms=4200`, { method: 'POST', body: new Uint8Array(sound), headers: soundHeaders })
  assert.equal(greetRes.status, 200)
  const hidden = await get(peter, `/people/${mary.id}`)
  assert.deepEqual([hidden.about, hidden.tree, hidden.greeting], [[], [], null])
  assert.equal((await fetch(`${base}/people/${mary.id}/about/greeting`, { headers: { Cookie: peter.cookie } })).status, 404)
  await put({ shown: true, items })
  const visible = await get(peter, `/people/${mary.id}`)
  assert.deepEqual([visible.about, visible.tree, visible.greeting], [items, tree, { duration_ms: 4200 }])
  const heardGreeting = await fetch(`${base}/people/${mary.id}/about/greeting`, { headers: { Cookie: peter.cookie } })
  assert.equal(heardGreeting.status, 200)
  assert.deepEqual(Buffer.from(await heardGreeting.arrayBuffer()), sound)
  // A new greeting takes the place of the old one, and no file is left behind.
  const greetings = () => allFiles().filter((f) => f.includes('about_greeting'))
  const [before] = greetings()
  assert.equal((await fetch(`${base}/me/about/greeting?duration_ms=5100`, { method: 'POST', body: new Uint8Array(sound), headers: soundHeaders })).status, 200)
  assert.deepEqual([greetings().length, greetings()[0] === before, (await fetch(`${base}/people/${mary.id}/about/greeting`, { headers: { Cookie: peter.cookie } })).status], [1, false, 200])
  assert.equal((await call('DELETE', '/me/about/greeting', {}, mary.cookie)).body.greeting, null)
  assert.deepEqual([greetings().length, (await get(peter, `/people/${mary.id}`)).greeting], [0, null])
  await fetch(`${base}/me/about/greeting?duration_ms=4200`, { method: 'POST', body: new Uint8Array(sound), headers: soundHeaders })
  const dictated = (await sayNote(mary, 'kind=dictate')).body.note.id as string
  await work(helpers({ said: ['Елатьма на берегу Оки'] }))
  const { state, text } = (await get(mary, `/notes/${dictated}`)).note
  assert.deepEqual({ state, text }, { state: 'written', text: 'Елатьма на берегу Оки' })
  assert.doesNotMatch(JSON.stringify(await db.abouts.find().toArray()), /Елатьма|Матвей/)
  await call('DELETE', '/me', {}, mary.cookie)
  assert.deepEqual([await db.abouts.countDocuments(), greetings().length], [0, 0])
})

test('profile photographs are encrypted, capped at five, switch main avatar, stay hidden until shown, and erase cleanly', async () => {
  const { mary, peter } = await family()
  const stranger = await named('stranger@example.com', 'Чужой')
  const jpeg = Buffer.concat([Buffer.from([0xff, 0xd8, 0xff, 0xe0]), Buffer.from('pretend-jpeg-photo-bytes')])
  const png = Buffer.concat([Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]), Buffer.from('pretend-png-bytes')])
  const upload = async (buf: Buffer, mime: string, query = '') => {
    const r = await fetch(`${base}/me/about/photos${query ? `?${query}` : ''}`, {
      method: 'POST',
      body: new Uint8Array(buf),
      headers: { Origin: ORIGIN, Cookie: mary.cookie, 'Content-Type': mime, 'X-Part-SHA256': createHash('sha256').update(buf).digest('hex') },
    })
    return { status: r.status, body: (await r.json()) as any }
  }
  const photoFiles = () => allFiles().filter((f) => f.includes('about_photos'))

  // Fake bytes claiming to be JPEG are rejected.
  assert.equal((await upload(Buffer.from('not-an-image'), 'image/jpeg')).body.error.code, 'photo_kind')

  const first = await upload(jpeg, 'image/jpeg', `caption=${encodeURIComponent('У реки Оки')}&year=1978`)
  assert.equal(first.status, 200)
  assert.equal(first.body.photo.main, true)
  assert.equal(first.body.photo.caption, 'У реки Оки')
  assert.equal(first.body.photo.year, '1978')

  const second = await upload(png, 'image/png', `caption=${encodeURIComponent('Семья')}&year=1995`)
  assert.equal(second.status, 200)
  assert.equal(second.body.photo.main, false)
  assert.equal(second.body.items.length, 2)

  // Captions and years are encrypted in the database, never plaintext.
  assert.doesNotMatch(JSON.stringify(await db.abouts.find().toArray()), /У реки Оки|1978|Семья/)

  // Hidden from close people while `shown` is false.
  assert.deepEqual((await get(peter, `/people/${mary.id}`)).photos, [])
  assert.equal((await get(peter, '/people')).items[0].avatar, null)
  assert.equal((await fetch(`${base}/people/${mary.id}/about/photos/${first.body.photo.id}`, { headers: { Cookie: peter.cookie } })).status, 404)

  // Once `shown` is true, close people see avatar and gallery; strangers still get 404.
  await call('PUT', '/me/about', { shown: true, items: [] }, mary.cookie)
  assert.equal((await get(peter, '/people')).items[0].avatar, first.body.photo.id)
  assert.equal((await get(peter, `/people/${mary.id}`)).photos.length, 2)
  const seenPhoto = await fetch(`${base}/people/${mary.id}/about/photos/${first.body.photo.id}`, { headers: { Cookie: peter.cookie } })
  assert.equal(seenPhoto.status, 200)
  assert.deepEqual(Buffer.from(await seenPhoto.arrayBuffer()), jpeg)
  assert.equal((await fetch(`${base}/people/${mary.id}/about/photos/${first.body.photo.id}`, { headers: { Cookie: stranger.cookie } })).status, 404)

  // Switch main photo and update caption/year.
  const patched = await call('PATCH', `/me/about/photos/${second.body.photo.id}`, { main: true, caption: 'На даче', year: '1996' }, mary.cookie)
  assert.equal(patched.status, 200)
  assert.equal((await get(peter, '/people')).items[0].avatar, second.body.photo.id)
  assert.equal(patched.body.items.find((p: any) => p.id === second.body.photo.id).caption, 'На даче')

  // Upload up to 5 photos; the 6th is rejected cleanly.
  for (let i = 0; i < 3; i++) assert.equal((await upload(jpeg, 'image/jpeg')).status, 200)
  assert.equal((await upload(jpeg, 'image/jpeg')).body.error.code, 'too_many_photos')
  assert.equal(photoFiles().length, 5)

  // Deleting the main photo removes its file and promotes the first remaining photo to main.
  const afterDel = await call('DELETE', `/me/about/photos/${second.body.photo.id}`, {}, mary.cookie)
  assert.equal(afterDel.status, 200)
  assert.equal(afterDel.body.items.length, 4)
  assert.equal(afterDel.body.items[0].main, true)
  assert.equal(photoFiles().length, 4)

  // Deleting the account erases every remaining photo file.
  await call('DELETE', '/me', {}, mary.cookie)
  assert.equal(photoFiles().length, 0)
})

test('story photographs are encrypted with the story key, respect quota and sharing, and erase with the story', async () => {
  const { mary, peter } = await family()
  const stranger = await named('stranger2@example.com', 'Посторонний')
  const story = await tell(mary.cookie, [Buffer.from('house-story-voice')])
  const jpeg = Buffer.concat([Buffer.from([0xff, 0xd8, 0xff, 0xe0]), Buffer.from('house-jpeg-bytes')])
  const upload = async (buf: Buffer, mime: string, query = '') => {
    const r = await fetch(`${base}/memories/${story.memory}/photos${query ? `?${query}` : ''}`, {
      method: 'POST',
      body: new Uint8Array(buf),
      headers: { Origin: ORIGIN, Cookie: mary.cookie, 'Content-Type': mime, 'X-Part-SHA256': createHash('sha256').update(buf).digest('hex') },
    })
    return { status: r.status, body: (await r.json()) as any }
  }
  const usedBefore = (await db.users.findOne({ _id: mary.id }))!.used_bytes
  const added = await upload(jpeg, 'image/jpeg', `caption=${encodeURIComponent('Крыльцо нашего дома')}&year=1976`)
  assert.equal(added.status, 200)
  assert.equal(added.body.photo.caption, 'Крыльцо нашего дома')
  assert.equal(added.body.photo.year, '1976')
  assert.equal((await db.users.findOne({ _id: mary.id }))!.used_bytes, usedBefore + jpeg.length)
  assert.doesNotMatch(JSON.stringify(await db.memories.findOne({ _id: story.memory })), /Крыльцо нашего дома|1976/)

  // Close person cannot see photo before story is opened, and can see it once opened; stranger always gets 404.
  assert.equal((await fetch(`${base}/memories/${story.memory}/photos/${added.body.photo.id}`, { headers: { Cookie: peter.cookie } })).status, 404)
  await share(mary, story.memory, peter)
  const seen = await fetch(`${base}/memories/${story.memory}/photos/${added.body.photo.id}`, { headers: { Cookie: peter.cookie } })
  assert.equal(seen.status, 200)
  assert.deepEqual(Buffer.from(await seen.arrayBuffer()), jpeg)
  assert.equal((await get(peter, `/memories/${story.memory}`)).memory.photos.length, 1)
  assert.equal((await fetch(`${base}/memories/${story.memory}/photos/${added.body.photo.id}`, { headers: { Cookie: stranger.cookie } })).status, 404)

  // Update caption/year and enforce 5-photo cap.
  const patched = await call('PATCH', `/memories/${story.memory}/photos/${added.body.photo.id}`, { caption: 'Дом у реки', year: '1977' }, mary.cookie)
  assert.equal(patched.body.items[0].caption, 'Дом у реки')
  for (let i = 0; i < 4; i++) assert.equal((await upload(jpeg, 'image/jpeg')).status, 200)
  assert.equal((await upload(jpeg, 'image/jpeg')).body.error.code, 'too_many_photos')

  // Deleting a single photo decrements used_bytes cleanly.
  const beforeDel = (await db.users.findOne({ _id: mary.id }))!.used_bytes
  const delRes = await call('DELETE', `/memories/${story.memory}/photos/${added.body.photo.id}`, {}, mary.cookie)
  assert.equal(delRes.body.items.length, 4)
  assert.equal((await db.users.findOne({ _id: mary.id }))!.used_bytes, beforeDel - jpeg.length)
})

const sayNote = async (who: Someone, query: string, sound = Buffer.from('hello-voice')) => {
  const r = await fetch(`${base}/notes?duration_ms=4200&${query}`, { method: 'POST', body: new Uint8Array(sound), headers: { Origin: ORIGIN, Cookie: who.cookie, 'Content-Type': 'audio/webm', 'X-Part-SHA256': createHash('sha256').update(sound).digest('hex') } })
  return { status: r.status, body: (await r.json()) as any }
}
const noteFiles = () => allFiles().filter((f) => /[\\/]notes[\\/]/.test(f)).length

test('dictated words remember the field they were said for, and nothing but its name', async () => {
  const { mary, peter } = await family()
  const spot = `#/about/tree|tree.${newId(clock)}.name`
  const said = await sayNote(mary, `kind=dictate&place=${encodeURIComponent(spot)}`)
  assert.equal(said.body.note.place, spot)
  clock += 1000
  await sayNote(mary, 'kind=dictate')
  await work(helpers({ said: ['Матвей'] }))
  const items = (await get(mary, '/notes?kind=dictate')).items as { place: string | null; text: string }[]
  assert.deepEqual(items.map((n) => [n.place, n.text]), [[spot, 'Матвей'], [null, 'Матвей']])
  assert.deepEqual((await get(peter, '/notes?kind=dictate')).items, [])
  // An address with words in it, or something that is not an address at all, is refused.
  for (const bad of ['#/stories/%D0%9E%D0%BA%D0%B0|search', 'https://example.com|name', '#/about', '#/about|имя']) assert.equal((await sayNote(mary, `kind=dictate&place=${encodeURIComponent(bad)}`)).status, 400)
  // Words about a story already have their place.
  const { memory } = await tell(mary.cookie)
  const about = await sayNote(mary, `kind=memory&of=${memory}&place=${encodeURIComponent(spot)}`)
  assert.equal(about.body.note.place, null)
})

test('a voice stays beside the text it was said for, and is heard by those who read the text', async () => {
  const { mary, peter } = await family()
  const stranger = await named('stranger@example.com', 'Чужой')
  const { memory } = await tell(mary.cookie)
  await share(mary, memory, peter)
  const used = async () => (await db.users.findOne({ _id: mary.id }))!.used_bytes
  const before = await used()
  const photo = async (path: string) => {
    const body = Buffer.concat([Buffer.from([0xff, 0xd8, 0xff, 0xe0]), Buffer.from('pretend-jpeg')])
    const r = await fetch(`${base}${path}`, { method: 'POST', body: new Uint8Array(body), headers: { Origin: ORIGIN, Cookie: mary.cookie, 'Content-Type': 'image/jpeg', 'X-Part-SHA256': createHash('sha256').update(body).digest('hex') } })
    return { id: ((await r.json()) as any).photo.id as string, size: body.length }
  }
  const [picture, portrait] = [await photo(`/memories/${memory}/photos`), await photo('/me/about/photos')]
  const line = newId(clock)
  await call('PUT', '/me/about', { shown: false, items: [{ kind: 'born', text: 'Елатьма', when: '', id: line }] }, mary.cookie)
  await call('PUT', '/me/tree', { items: [{ id: 'r1', role: 'parent', name: 'Анна' }] }, mary.cookie)
  const collection = (await call('POST', '/collections', { title: 'Внукам' }, mary.cookie)).body.id

  const keep = async (to: object, words = 'Дом у Оки') => {
    clock += 1000
    const { id } = (await sayNote(mary, 'kind=dictate', Buffer.from(words))).body.note
    await work(helpers({ said: [words] }))
    return { id: id as string, r: await call('PUT', `/notes/${id}/keep`, to, mary.cookie) }
  }
  const places = [
    { at: 'memory', of: memory, field: 'title' }, { at: 'memory', of: memory, field: 'when' }, { at: 'memory', of: memory, field: `photo.${picture.id}.caption` },
    { at: 'self', field: 'full' }, { at: 'self', field: `line.${line}.text` }, { at: 'self', field: `photo.${portrait.id}.year` },
    { at: 'tree', field: 'r1.note' }, { at: 'collection', of: collection, field: 'title' },
  ]
  const ids: string[] = []
  for (const to of places) { const { id, r } = await keep(to); assert.equal(r.status, 200, JSON.stringify(to)); assert.equal(r.body.note.state, 'kept'); ids.push(id) }
  // It is no longer among those that wait, and it takes up space like everything else that stays.
  assert.deepEqual((await get(mary, '/notes?kind=dictate')).items, [])
  const size = Buffer.from('Дом у Оки').length
  assert.equal(await used(), before + picture.size + portrait.size + size * places.length)
  // A second request after a lost answer changes nothing.
  assert.equal((await call('PUT', `/notes/${ids[0]}/keep`, places[0], mary.cookie)).status, 200)
  assert.equal(await used(), before + picture.size + portrait.size + size * places.length)

  // Nothing can be hung on what is not there or belongs to somebody else.
  const theirs = (await tell(peter.cookie)).memory
  for (const to of [{ at: 'memory', of: theirs, field: 'title' }, { at: 'memory', of: memory, field: 'photo.1.caption' }, { at: 'self', field: `line.${newId(clock)}.text` }, { at: 'tree', field: 'r2.name' }, { at: 'tree', field: 'r1.person' }]) {
    const { id, r } = await keep(to)
    assert.equal(r.status, 404, JSON.stringify(to))
    await call('DELETE', `/notes/${id}`, {}, mary.cookie)
  }

  const voices = async (who: Someone, query: string) => { const r = await call('GET', `/voices?${query}`, undefined, who.cookie); return r.status === 200 ? (r.body.items as { id: string; field: string }[]).map((x) => x.field) : r.status }
  const hears = async (who: Someone) => Promise.all(ids.map(async (id) => (await fetch(`${base}/notes/${id}/voice`, { headers: { Cookie: who.cookie } })).status === 200))
  const all = async (who: Someone) => Promise.all([`at=memory&of=${memory}`, `at=self&of=${mary.id}`, `at=tree&of=${mary.id}`, `at=collection&of=${collection}`].map((q) => voices(who, q)))
  assert.deepEqual(await hears(mary), places.map(() => true))
  // Those who hear the story see its name and photographs, but not the time and the description, so they do not hear them either.
  assert.deepEqual(await all(peter), [['title', `photo.${picture.id}.caption`], 404, 404, 404])
  assert.deepEqual(await hears(peter), [true, false, true, false, false, false, false, false])
  // The page about oneself and the collection are opened. The full name is still for the person alone.
  await call('PUT', '/me/about', { shown: true, items: [{ kind: 'born', text: 'Елатьма', when: '', id: line }] }, mary.cookie)
  await call('PUT', `/collections/${collection}/people/${peter.id}`, {}, mary.cookie)
  assert.deepEqual(await all(peter), [['title', `photo.${picture.id}.caption`], [`line.${line}.text`, `photo.${portrait.id}.year`], ['r1.note'], ['title']])
  assert.deepEqual(await hears(peter), [true, false, true, false, true, true, true, true])
  assert.deepEqual([await all(stranger), (await hears(stranger)).some(Boolean)], [[404, 404, 404, 404], false])
  // The tree is closed to this person by name.
  await call('DELETE', `/me/tree/sharing/${peter.id}`, {}, mary.cookie)
  assert.deepEqual([await voices(peter, `at=tree&of=${mary.id}`), (await hears(peter))[6]], [404, false])

  // Everything is in the archive, beside the text it belongs to.
  await db.sessions.updateMany({}, { $set: { confirmed_at: new Date(clock) } })
  const files = unzip(Buffer.from(await (await fetch(`${base}/me/export`, { headers: { Cookie: mary.cookie } })).arrayBuffer()))
  const spoken = JSON.parse(files.get('archive.json')!.toString()).spoken_notes as { file: string; beside: { what: string; field: string } }[]
  assert.deepEqual(spoken.map((n) => [n.beside.what, n.beside.field]), places.map((x) => [x.at, x.field]))
  const page = files.get('OPEN ME.html')!.toString()
  for (const n of spoken) assert.ok(files.has(n.file) && page.split(encodeURIComponent(n.file.split('/')[1]!)).length === 2, n.beside.field)
  // The picture of the tree has the photograph of the person inside it and asks for nothing from elsewhere.
  const tree = files.get('About me/Family tree.svg')!.toString()
  assert.ok(tree.includes('data:image/jpeg;base64,/9j/') && tree.includes('Мария') && !/href="(?!data:)/.test(tree))

  // Said anew: the old voice goes. Then the things themselves go, and their voices with them.
  const anew = (await keep({ ...places[0], replace: true }, 'Наш дом')).id
  assert.deepEqual([(await hears(mary))[0], await voices(mary, `at=memory&of=${memory}`)], [false, ['when', `photo.${picture.id}.caption`, 'title']])
  assert.ok(anew)
  await call('DELETE', `/memories/${memory}/photos/${picture.id}`, {}, mary.cookie)
  await call('DELETE', `/me/about/photos/${portrait.id}`, {}, mary.cookie)
  await call('PUT', '/me/about', { shown: true, items: [] }, mary.cookie)
  await call('PUT', '/me/tree', { items: [] }, mary.cookie)
  await call('DELETE', `/collections/${collection}`, {}, mary.cookie)
  assert.deepEqual(await hears(mary), [false, true, false, true, false, false, false, false])
  await removeErasedFiles(services)
  assert.deepEqual([noteFiles(), await used()], [3, before + size * 2 + Buffer.from('Наш дом').length])
  // No space: a new spoken note is refused before anything is written to disk.
  await db.users.updateOne({ _id: mary.id }, { $set: { quota_bytes: 1 } })
  const over = await sayNote(mary, 'kind=dictate', Buffer.from('Дом у Оки'))
  assert.deepEqual([over.status, over.body.error.code, noteFiles()], [413, 'quota_exceeded', 3])
})

test('the voice also stays beside themes, participants, details, corrected passages, conversations, and keepers', async () => {
  const { mary, peter } = await family()
  const stranger = await named('stranger@example.com', 'Чужой')
  const story = await tell(mary.cookie)
  const { memory, upload } = story
  await share(mary, memory, peter)
  const { version } = (await get(mary, `/memories/${memory}`)).memory
  const person = (name: string) => ({ name, person_id: null, relative_id: null })
  await call('PATCH', `/memories/${memory}`, { version, themes: ['Война', 'Сад'], participants: [person('Тётя Зина')] }, mary.cookie)
  const fact = (await call('POST', `/memories/${memory}/confirm`, { facts: [{ kind: 'person', value: 'Анна', note: 'бабушка' }] }, mary.cookie)).body.facts[0].id as string
  const circle = (await call('POST', '/circles', { title: 'Лето на даче', people: [peter.id] }, mary.cookie)).body.id as string
  await db.sessions.updateMany({}, { $set: { confirmed_at: new Date(clock) } })
  const wishes = { mode: 'archive_all', collections: [], letter: '', donations: false, keepers: [{ name: 'Ольга Белова', contact: 'дом 5' }] }
  assert.equal((await call('PUT', '/me/legacy', wishes, mary.cookie)).status, 200)

  const keep = async (to: object, words = 'Слова') => {
    clock += 1000
    const { id } = (await sayNote(mary, 'kind=dictate', Buffer.from(words))).body.note
    await work(helpers({ said: [words] }))
    return { id: id as string, status: (await call('PUT', `/notes/${id}/keep`, to, mary.cookie)).status }
  }
  const places = [
    { at: 'memory', of: memory, field: 'theme', text: 'Сад' }, { at: 'memory', of: memory, field: 'participant', text: 'Тётя Зина' }, { at: 'memory', of: memory, field: `fact.${fact}.relation` },
    { at: 'memory', of: memory, field: `words.${upload}.0` }, { at: 'circle', of: circle, field: 'title' }, { at: 'legacy', field: 'keeper', text: 'Ольга Белова' }, { at: 'legacy', field: 'contact', text: 'дом 5' },
  ]
  const ids: string[] = []
  for (const to of places) { const r = await keep(to); assert.equal(r.status, 200, JSON.stringify(to)); ids.push(r.id) }
  for (const to of [{ at: 'memory', of: memory, field: 'theme', text: 'Школа' }, { at: 'memory', of: memory, field: `fact.${randomUUID()}.value` }, { at: 'memory', of: memory, field: `words.${randomUUID()}.0` }, { at: 'legacy', field: 'keeper', text: '' }, { at: 'circle', of: randomUUID(), field: 'title' }]) {
    const r = await keep(to)
    assert.equal(r.status, 404, JSON.stringify(to))
    await call('DELETE', `/notes/${r.id}`, {}, mary.cookie)
  }
  const voices = async (who: Someone, query: string) => { const r = await call('GET', `/voices?${query}`, undefined, who.cookie); return r.status === 200 ? (r.body.items as { field: string; text?: string }[]).map((x) => [x.field, ...(x.text === undefined ? [] : [x.text])].join('=')) : r.status }
  const hears = async (who: Someone) => Promise.all(ids.map(async (id) => (await fetch(`${base}/notes/${id}/voice`, { headers: { Cookie: who.cookie } })).status === 200))
  assert.deepEqual([await voices(mary, `at=memory&of=${memory}`), await voices(mary, 'at=legacy')], [['theme=Сад', 'participant=Тётя Зина', `fact.${fact}.relation`, `words.${upload}.0`], ['keeper=Ольга Белова', 'contact=дом 5']])
  // Close people hear what they also read: who takes part, and the text of the recording. Themes, details, and keepers are for the author alone.
  assert.deepEqual([await hears(mary), await hears(peter), await hears(stranger)], [places.map(() => true), [false, true, false, true, true, false, false], places.map(() => false)])
  assert.deepEqual([await voices(peter, `at=memory&of=${memory}`), await voices(peter, `at=legacy&of=${mary.id}`), await voices(stranger, `at=circle&of=${circle}`)], [['participant=Тётя Зина', `words.${upload}.0`], 404, 404])

  // Everything that stayed can be heard in the archive.
  const files = unzip(Buffer.from(await (await fetch(`${base}/me/export`, { headers: { Cookie: mary.cookie } })).arrayBuffer()))
  const page = files.get('OPEN ME.html')!.toString()
  const spoken = JSON.parse(files.get('archive.json')!.toString()).spoken_notes as { file: string; beside: { field: string } }[]
  assert.equal(spoken.length, places.length)
  for (const n of spoken) assert.ok(files.has(n.file) && page.split(encodeURIComponent(n.file.split('/')[1]!)).length === 2, n.beside.field)

  // What the voice belonged to is gone, and only then the voice goes too.
  const now = (await get(mary, `/memories/${memory}`)).memory.version
  await call('PATCH', `/memories/${memory}`, { version: now, themes: ['Война'] }, mary.cookie)
  assert.deepEqual(await hears(mary), [false, true, true, true, true, true, true])
  await call('PATCH', `/memories/${memory}`, { version: now + 1, participants: [] }, mary.cookie)
  await call('POST', `/memories/${memory}/confirm`, { facts: [] }, mary.cookie)
  await call('PUT', '/me/legacy', { ...wishes, keepers: [{ name: 'Ольга Белова', contact: 'дом 7' }] }, mary.cookie)
  await call('DELETE', `/circles/${circle}/people/${mary.id}`, {}, mary.cookie)
  assert.deepEqual(await hears(mary), [false, false, false, true, false, true, false])
  assert.equal(noteFiles(), 2)
})

test('a question that was dictated goes with its voice, and several pieces become one', async () => {
  const { mary, peter } = await family()
  const stranger = await named('stranger@example.com', 'Чужой')
  const dictated = async (who: Someone, sound: Buffer<ArrayBuffer>) => { clock += 1000; const { id } = (await sayNote(who, 'kind=dictate', sound)).body.note; await work(helpers({ said: ['Каким был дед?'] })); return id as string }
  const voice = async (who: Someone, id: string) => { const r = await fetch(`${base}/asks/${id}/voice`, { headers: { Cookie: who.cookie } }); return { status: r.status, mime: r.headers.get('content-type'), bytes: Buffer.from(await r.arrayBuffer()) } }

  const one = Buffer.from('Каким был дед')
  const note = await dictated(mary, one)
  // Nobody can send the words of somebody else.
  assert.equal((await call('POST', '/asks', { to: mary.id, text: 'Чужой голос?', notes: [note] }, peter.cookie)).status, 200)
  assert.equal((await get(mary, '/asks')).to_me[0].voice, null)
  assert.equal((await call('POST', '/asks', { to: peter.id, text: 'Каким был дедушка?', notes: [note] }, mary.cookie)).status, 200)
  const first = (await get(peter, '/asks')).to_me[0]
  assert.deepEqual([first.text, first.voice], ['Каким был дедушка?', { duration_ms: 4200 }])
  const heard = await voice(peter, first.id)
  assert.ok(heard.status === 200 && heard.bytes.equals(one))
  assert.deepEqual([(await voice(stranger, first.id)).status, noteFiles(), (await get(mary, '/notes?kind=dictate')).items.length], [404, 0, 0])
  // The text of the person is not written over by the assistant.
  await work(helpers({ said: ['Совсем другое'] }))
  assert.equal((await get(peter, '/asks')).to_me[0].text, 'Каким был дедушка?')

  const circle = (await call('POST', '/circles', { title: 'Лето на даче', people: [peter.id] }, mary.cookie)).body.id as string
  const pieces = [await dictated(mary, Buffer.from(recorded('sine=300:d=2'))), await dictated(mary, Buffer.from(recorded('sine=500:d=3')))]
  const shown = (await call('POST', `/circles/${circle}/asks`, { to: peter.id, text: 'Кто сажал яблони? И когда?', notes: pieces }, mary.cookie)).body.items[0]
  const whole = await voice(peter, shown.id)
  assert.equal(whole.mime, 'audio/mpeg')
  // 64 kilobits a second: five seconds of sound are forty thousand bytes.
  assert.ok(Math.abs(whole.bytes.length - 40_000) < 2500, String(whole.bytes.length))
  // Nothing is left of the pieces, and with the question goes its voice.
  for (const id of [first.id, shown.id]) await call('DELETE', `/asks/${id}`, {}, peter.cookie)
  assert.deepEqual(allFiles(), [])
})

test('a dictated message to the developer comes with its voice and without a name, and both are erased together', async () => {
  const admin = await named('boss@example.com', 'Админ')
  await db.users.updateOne({ _id: admin.id }, { $set: { role: 'admin' } })
  const mary = await named('mary@example.com', 'Мария')
  const { id } = (await sayNote(mary, 'kind=dictate', Buffer.from('Кнопка мелкая'))).body.note
  await work(helpers({ said: ['Кнопка мелкая'] }))
  assert.equal((await call('POST', '/contact', { text: 'Кнопка мелкая', device: 'phone', notes: [id] }, mary.cookie)).status, 200)
  clock += 1000
  await call('POST', '/contact', { text: 'Только словами', device: 'phone' }, mary.cookie)
  const stored = await db.feedbacks.find().sort({ _id: 1 }).toArray()
  assert.ok(!JSON.stringify(stored).includes(mary.id) && !JSON.stringify(stored).includes(id))
  assert.deepEqual([noteFiles(), allFiles().length, allFiles().some((f) => readFileSync(f).includes('Кнопка'))], [0, 1, false])

  const voice = async (who: Someone) => { const r = await fetch(`${base}/admin/feedback/${stored[0]!._id}/voice`, { headers: { Cookie: who.cookie } }); return [r.status, r.status === 200 ? await r.text() : ''] }
  assert.deepEqual([(await voice(mary))[0], (await voice(admin))[0]], [403, 403])
  await call('POST', '/admin/enter', {}, admin.cookie)
  assert.deepEqual((await get(admin, '/admin/feedback')).feedback.map((f: any) => [f.text, f.voice]), [['Только словами', null], ['Кнопка мелкая', { duration_ms: 4200 }]])
  assert.deepEqual(await voice(admin), [200, 'Кнопка мелкая'])
  await call('DELETE', `/admin/feedback/${stored[0]!._id}`, {}, admin.cookie)
  assert.deepEqual([(await voice(admin))[0], allFiles()], [404, []])
})

test('words that were not understood change nothing, and the voice stays until the person decides', async () => {
  const { mary, peter } = await family()
  const { memory } = await tell(mary.cookie)
  const collection = (await call('POST', '/collections', { title: 'Наш дом' }, mary.cookie)).body.id as string
  const version = (await get(mary, `/memories/${memory}`)).memory.version
  await call('PATCH', `/memories/${memory}`, { version, description: 'Про старый сад' }, mary.cookie)
  await call('PATCH', `/collections/${collection}`, { description: 'Всё о доме' }, mary.cookie)
  await call('PUT', `/people/${peter.id}/note`, { note: 'Брат мамы' }, mary.cookie)
  const texts = async () => [(await get(mary, `/memories/${memory}`)).memory.description, (await get(mary, `/collections/${collection}`)).description, (await get(mary, `/people/${peter.id}`)).person.note]
  const places = [`kind=memory&of=${memory}`, `kind=collection&of=${collection}`, `kind=person&of=${peter.id}`, 'kind=dictate']

  // Not a single word was made out.
  for (const place of places) assert.equal((await sayNote(mary, `${place}&mode=replace`)).body.note.state, 'waiting')
  await work(helpers({ said: [] }))
  assert.deepEqual(await texts(), ['Про старый сад', 'Всё о доме', 'Брат мамы'])
  for (const place of places) assert.equal((await get(mary, `/notes?${place}`)).items[0].state, 'unclear')
  // Neither a month nor the regular cleaning takes the voice away, and it can be heard.
  clock += 30 * DAY
  mary.cookie = (await signIn('mary@example.com')).cookie
  peter.cookie = (await signIn('peter@example.com')).cookie
  await tidyUp(services)
  assert.equal(noteFiles(), 4)
  const { id } = (await get(mary, `/notes?${places[0]}`)).items[0]
  const heard = await fetch(`${base}/notes/${id}/voice`, { headers: { Cookie: mary.cookie } })
  assert.deepEqual([heard.status, Buffer.from(await heard.arrayBuffer()).toString()], [200, 'hello-voice'])
  assert.equal((await call('GET', `/notes/${id}/voice`, undefined, peter.cookie)).status, 404)
  assert.equal((await call('DELETE', `/notes/${id}`, {}, peter.cookie)).status, 404)

  // Another try: the words come after what is already there, and the voice still stays.
  assert.equal((await call('POST', `/notes/${id}/again`, {}, mary.cookie)).body.note.state, 'waiting')
  await work(helpers({ said: ['и яблони у забора'] }))
  assert.equal((await texts())[0], 'Про старый сад и яблони у забора')
  assert.equal(noteFiles(), 4)
  assert.equal((await call('DELETE', `/notes/${id}`, {}, mary.cookie)).status, 200)
  assert.deepEqual([noteFiles(), (await texts())[0]], [3, 'Про старый сад и яблони у забора'])
})

test('what was misheard gives way to the old text again, and a voice may stay a voice', async () => {
  const { mary, peter } = await family()
  const collection = (await call('POST', '/collections', { title: 'Наш дом' }, mary.cookie)).body.id as string
  const place = `kind=collection&of=${collection}`
  const text = async (who = mary) => (await get(who, `/collections/${collection}`)).description
  await call('PATCH', `/collections/${collection}`, { description: 'Всё о доме' }, mary.cookie)
  await call('PUT', `/collections/${collection}/people/${peter.id}`, {}, mary.cookie)
  const { id } = (await sayNote(mary, `${place}&mode=replace`)).body.note
  await work(helpers({ said: ['абракадабра'] }))
  assert.deepEqual([await text(), (await get(mary, `/notes/${id}`)).note.back], ['абракадабра', true])
  assert.equal((await call('POST', `/notes/${id}/undo`, {}, mary.cookie)).body.note.state, 'unclear')
  assert.equal(await text(), 'Всё о доме')
  // Until the author leaves it as a voice, those to whom the collection is open do not hear it.
  assert.deepEqual((await get(peter, `/notes?${place}`)).items, [])
  assert.equal((await call('GET', `/notes/${id}/voice`, undefined, peter.cookie)).status, 404)
  assert.equal((await call('PUT', `/notes/${id}/keep`, {}, mary.cookie)).body.note.state, 'kept')
  assert.equal((await get(peter, `/notes?${place}`)).items[0].id, id)
  assert.equal((await fetch(`${base}/notes/${id}/voice`, { headers: { Cookie: peter.cookie } })).status, 200)
  assert.doesNotMatch(JSON.stringify(await db.notes.find().toArray()), /абракадабра|Всё о доме/)
  // A text changed by hand is not touched any more.
  const second = (await sayNote(mary, `${place}&mode=replace`)).body.note.id
  await work(helpers({ said: ['Дом у реки'] }))
  await call('PATCH', `/collections/${collection}`, { description: 'Дом у Оки' }, mary.cookie)
  assert.equal((await get(mary, `/notes/${second}`)).note.back, false)
  assert.equal((await call('POST', `/notes/${second}/undo`, {}, mary.cookie)).status, 409)
  assert.equal(await text(), 'Дом у Оки')
  // When the assistant fails again and again, the person hears about it as well.
  const third = (await sayNote(mary, 'kind=dictate')).body.note.id
  const broken = helpers()
  broken.ears.listen = async () => { throw new Error('no luck') }
  for (let n = 0; n < 6; n++) { await work(broken); clock += 3_600_000 }
  mary.cookie = (await signIn('mary@example.com')).cookie
  assert.equal((await get(mary, `/notes/${third}`)).note.state, 'unclear')
  // With the collection, and with the account, the voices go at once.
  await call('DELETE', `/collections/${collection}`, {}, mary.cookie)
  await removeErasedFiles(services)
  assert.equal(noteFiles(), 1)
  await call('DELETE', '/me', {}, mary.cookie)
  assert.deepEqual([noteFiles(), await db.notes.countDocuments()], [0, 0])
})

test('in a language that the assistant does not know, the voice is kept, and nobody pretends to understand it', async () => {
  const { mary, peter } = await family()
  const me = (await get(mary, '/me')).user
  assert.equal(me.features.understood, true)
  assert.equal((await call('PATCH', '/me', { version: me.version, speech_language: 'und' }, mary.cookie)).body.user.features.understood, false)
  const { body: { memory } } = await call('POST', '/memories', { client_id: randomUUID(), language: 'und', recorded_at: new Date(clock) }, mary.cookie)
  const upload = (await call('POST', `/memories/${memory.id}/uploads`, { kind: 'audio', mime: 'audio/webm', client_id: randomUUID() }, mary.cookie)).body
  const sound = randomBytes(500)
  await fetch(`${base}/uploads/${upload.id}/parts/1`, { method: 'PUT', body: new Uint8Array(sound), headers: { Origin: ORIGIN, Cookie: mary.cookie, 'Content-Type': 'application/octet-stream', 'X-Part-SHA256': createHash('sha256').update(sound).digest('hex') } })
  assert.equal((await call('POST', `/uploads/${upload.id}/complete`, { parts: 1, duration_ms: 5000 }, mary.cookie)).status, 200)
  // The story is there and is heard by those to whom it is open; the assistant is not offered and has nothing to do.
  assert.equal((await share(mary, memory.id, peter)).status, 200)
  assert.equal((await get(peter, `/memories/${memory.id}`)).memory.media.length, 1)
  assert.equal((await assistant(mary.cookie, memory.id)).available, false)
  assert.equal((await allow(mary.cookie, memory.id)).status, 404)
  assert.equal((await call('PUT', `/memories/${memory.id}/talk`, { on: true }, mary.cookie)).status, 404)
  assert.equal((await call('POST', '/talk', {}, mary.cookie)).body.available, false)
  // A description stays a voice from the beginning, and a line that has to be written is refused beforehand.
  const { note } = (await sayNote(mary, `kind=memory&of=${memory.id}`)).body
  assert.equal(note.state, 'kept')
  assert.equal((await sayNote(mary, 'kind=dictate')).body.error.code, 'language_unknown')
  assert.equal((await call('POST', `/notes/${note.id}/again`, {}, mary.cookie)).body.error.code, 'language_unknown')
  assert.equal(await db.jobs.countDocuments(), 0)
  assert.equal(noteFiles(), 1)
  // Later the assistant learns the language, and the old voice becomes text.
  await call('PATCH', '/me', { version: (await get(mary, '/me')).user.version, speech_language: 'ru' }, mary.cookie)
  await call('POST', `/notes/${note.id}/again`, {}, mary.cookie)
  await work(helpers({ said: ['Про сад'] }))
  assert.equal((await get(mary, `/memories/${memory.id}`)).memory.description, 'Про сад')
})

test('the language of a story can be put right, and the assistant listens to it once more', async () => {
  const { mary, peter } = await family()
  const story = await tell(mary.cookie)
  const path = `/memories/${story.memory}`
  await allow(mary.cookie, story.memory)
  await work(helpers({ said: ['Абра кадабра'] }))
  const texts = async () => (await assistant(mary.cookie, story.memory)).transcript.map((x: any) => [x.version, x.segments.map((y: any) => y.text).join(' ')])
  const speak = (language: string, who = mary) => call('PUT', `${path}/language`, { language }, who.cookie)
  assert.deepEqual(await texts(), [[1, 'Абра кадабра']])
  assert.equal((await speak('pl', peter)).status, 404)
  assert.equal((await speak('xx')).status, 400)
  assert.equal((await speak('kk')).status, 400, 'nobody here understands Kazakh')

  // The old text stays until there is a better one, and for good if nothing better comes.
  assert.equal((await speak('pl')).body.assistant.state, 'listening')
  assert.deepEqual(await texts(), [[1, 'Абра кадабра']])
  await work(helpers({ said: [] }))
  assert.deepEqual(await texts(), [[1, 'Абра кадабра']])
  await speak('uk')
  await work(helpers({ said: ['Моя бабуся мала сад.'] }))
  assert.deepEqual(await texts(), [[2, 'Моя бабуся мала сад.']])

  // Nobody knows the language: the text goes, the voice stays.
  const unknown = (await speak('und')).body
  assert.deepEqual([unknown.language, unknown.assistant.available, unknown.assistant.transcript.length, await db.jobs.countDocuments()], ['und', false, 0, 0])
  assert.equal(allFiles().length, 1)
  await speak('uk')
  await work(helpers({ said: ['Моя бабуся мала сад.'] }))
  const [[version]] = await texts()
  assert.equal((await call('PUT', `${path}/transcript`, { media_id: story.upload, version, texts: ['Моя бабуся мала великий сад.'] }, mary.cookie)).status, 200)
  // What the author has written is not touched by anybody.
  for (const language of ['und', 'ru']) { await speak(language); await work(helpers({ said: ['Другое'] })) }
  assert.match((await texts())[0][1], /великий сад/)
})

test('one person cannot fill the memory of the server by sending many parts at once', async () => {
  const { cookie } = await signIn()
  const stories = [await startStory(cookie), await startStory(cookie), await startStory(cookie), await startStory(cookie)]
  const { port } = new URL(base)
  // Three parts begin to arrive slowly and do not finish yet.
  const slow = stories.slice(0, 3).map((x) => {
    const body = randomBytes(2000)
    const r = httpRequest({ host: '127.0.0.1', port, method: 'PUT', path: `/api/v1/uploads/${x.upload}/parts/1`, headers: { Cookie: cookie, Origin: ORIGIN, 'Content-Type': 'application/octet-stream', 'X-Part-SHA256': sha(body), 'Content-Length': body.length } })
    const done = new Promise<number>((yes) => r.on('response', (res) => { res.resume(); yes(res.statusCode!) }))
    r.write(body.subarray(0, 1000))
    return { finish: () => r.end(body.subarray(1000)), done }
  })
  await new Promise((r) => setTimeout(r, 150))
  assert.equal((await sendPart(cookie, stories[3]!.upload, 1, randomBytes(500))).body.error.code, 'too_many_requests')
  for (const x of slow) x.finish()
  assert.deepEqual(await Promise.all(slow.map((x) => x.done)), [200, 200, 200])
  assert.equal((await sendPart(cookie, stories[3]!.upload, 1, randomBytes(500))).status, 200, 'and then the next one arrives as usual')
})

test('limits count a whole IPv6 network as one address, and a program cannot fill the database with empty stories', async () => {
  const from = (ip: string) => addressOf({ ip } as Parameters<typeof addressOf>[0])
  assert.deepEqual(['2001:db8:1:2:a::1', '2001:db8:1:2::ffff', '2001:0db8:0001:0002:ffff:ffff:ffff:ffff', '2001:DB8:1:2::'].map(from), Array(4).fill('2001:0db8:0001:0002::/64'))
  assert.deepEqual([from('2001:db8:1:3::1'), from('::1'), from('fe80::1%eth0'), from('::ffff:203.0.113.5'), from('203.0.113.5')], ['2001:0db8:0001:0003::/64', '0000:0000:0000:0000::/64', 'fe80:0000:0000:0000::/64', '203.0.113.5', '203.0.113.5'])

  const { cookie } = await signIn()
  const begin = (client_id: string = randomUUID()) => call('POST', '/memories', { client_id, language: 'ru', recorded_at: new Date(clock) }, cookie)
  const first = (await begin()).body.memory
  for (let i = 1; i < 50; i++) assert.equal((await begin()).status, 200)
  assert.deepEqual([(await begin()).status, (await begin(first.client_id ?? (await db.memories.findOne({ _id: first.id }))!.client_id)).body.memory.id], [429, first.id])
  // A story that has arrived makes room for the next one.
  await sendPart(cookie, (await call('POST', `/memories/${first.id}/uploads`, { kind: 'audio', mime: 'audio/webm', client_id: randomUUID() }, cookie)).body.id, 1, randomBytes(100))
  await db.memories.updateOne({ _id: first.id }, { $set: { status: 'saved' } })
  assert.equal((await begin()).status, 200)
})

test('the author finds a story by any word in it and sees what has become of it', async () => {
  const { mary, peter } = await family()
  const look = async (body: object = {}, who = mary) => (await call('POST', '/memories/search', body, who.cookie)).body
  const river = await tell(mary.cookie)
  await allow(mary.cookie, river.memory)
  await work(helpers({ said: ['Мы жили у реки, и отец по утрам чинил старую лодку. Самовар пел на кухне.'] }))
  const wedding = await tell(mary.cookie)
  await call('PATCH', `/memories/${wedding.memory}`, { version: (await get(mary, `/memories/${wedding.memory}`)).memory.version, title: 'Свадьба Алёны', when: 'лето 1968' }, mary.cookie)
  await call('PUT', `/memories/${wedding.memory}/access/${peter.id}`, {}, mary.cookie)
  await call('POST', '/asks', { to: mary.id, about: wedding.memory, text: 'Кто играл на гармони?' }, peter.cookie)
  const collection = (await call('POST', '/collections', { title: 'Наш дом' }, mary.cookie)).body.id as string
  await call('PUT', `/collections/${collection}/memories/${river.memory}`, {}, mary.cookie)

  const all = await look()
  assert.deepEqual([all.total, all.next, all.counts], [2, null, { all: 2, open: 1, closed: 1, waiting: 1, together: 0, loose: 1, unthemed: 2 }])
  const one = all.items.find((x: { id: string }) => x.id === wedding.memory)
  assert.deepEqual([one.questions, one.people, one.collections, one.recordings, one.when], [{ waiting: 1, close: 0, assistant: 0 }, [{ id: peter.id, name: 'Пётр', heard: false, sign: null }], [], 1, 'лето 1968'])
  assert.deepEqual(all.items.find((x: { id: string }) => x.id === river.memory).collections, [{ id: collection, title: 'Наш дом' }])

  const ids = async (body: object) => (await look(body)).items.map((x: { id: string }) => x.id)
  // By what was said, by the name with another spelling, by the year, by the collection, and by all words at once.
  assert.deepEqual(await ids({ text: 'САМОВАР' }), [river.memory])
  assert.match((await look({ text: 'лодку' })).items[0].found, /чинил старую лодку/)
  assert.deepEqual(await ids({ text: 'алена 1968' }), [])
  assert.deepEqual(await ids({ text: 'алены 1968' }), [wedding.memory])
  assert.deepEqual(await ids({ text: 'дом' }), [river.memory])
  assert.deepEqual(await ids({ text: 'самовар свадьба' }), [])
  assert.deepEqual(await ids({ show: 'waiting' }), [wedding.memory])
  assert.deepEqual(await ids({ show: 'loose' }), [wedding.memory])
  const first = await look({ limit: 1, sort: 'old' })
  assert.deepEqual([first.items.length, first.next, (await look({ limit: 1, sort: 'old', skip: 1 })).next], [1, 1, null])
  // Nobody else finds anything here, not even the one to whom the story is open.
  assert.equal((await look({ text: 'свадьба' }, peter)).total, 0)
  assert.equal((await call('POST', '/memories/search', { text: 'свадьба' })).status, 401)
})

test('themes are chosen by the author, found with one touch, and seen by nobody else', async () => {
  const { mary, peter } = await family()
  const look = async (body: object = {}, who = mary) => (await call('POST', '/memories/search', body, who.cookie)).body
  const themes = async (id: string, list: unknown) => call('PATCH', `/memories/${id}`, { version: (await get(mary, `/memories/${id}`)).memory.version, themes: list }, mary.cookie)
  const river = await tell(mary.cookie)
  await allow(mary.cookie, river.memory)
  await work(helpers({ said: ['Мы с бабушкой ходили к реке, а потом в лес за грибами. Бабушка пела песни.'] }))
  const work1 = await tell(mary.cookie)

  // The words of the story are enough for a suggestion, and nothing is chosen without the author.
  const offer = await get(mary, `/memories/${river.memory}/themes`)
  assert.deepEqual([offer.themes, offer.suggested], [[], ['Nature', 'Grandparents', 'Songs and books']], 'a Russian story, and English pages')
  await db.users.updateOne({ _id: mary.id }, { $set: { language: 'ru' } })
  assert.deepEqual((await get(mary, `/memories/${river.memory}/themes`)).suggested, ['Природа', 'Бабушки и дедушки', 'Песни и книги'])
  assert.ok((await get(mary, `/memories/${river.memory}/themes`)).choices.includes('Детство'))
  assert.deepEqual((await get(mary, `/memories/${work1.memory}/themes`)).suggested, [])

  assert.deepEqual((await themes(river.memory, ['Природа', '  Наша   Ёлка ', 'наша елка'])).body.memory.themes, ['Природа', 'Наша Ёлка'])
  await themes(work1.memory, ['Работа', 'природа'])
  assert.equal((await get(mary, `/memories/${work1.memory}/themes`)).choices[0].toLowerCase(), 'природа', 'what is used most comes first')
  const all = await look()
  assert.deepEqual([all.counts.unthemed, all.themes.map((x: any) => [x.name.toLowerCase(), x.count])], [0, [['природа', 2], ['наша ёлка', 1], ['работа', 1]]])
  const ids = async (body: object) => (await look(body)).items.map((x: { id: string }) => x.id)
  assert.deepEqual(await ids({ theme: 'наша елка' }), [river.memory])
  assert.deepEqual(await ids({ text: 'работа' }), [work1.memory])
  assert.deepEqual(await ids({ theme: 'Природа', text: 'грибами' }), [river.memory])
  assert.equal((await look({ theme: 'Природа' })).total, 2)
  assert.deepEqual(await ids({ theme: 'Море' }), [])

  // Too many, too long, and empty ones are not taken.
  for (const list of [Array.from({ length: 13 }, (_, i) => `Тема ${i}`), ['я'.repeat(41)], [' '], 'Природа']) assert.equal((await themes(river.memory, list)).status, 400)

  // Not in the clear in the database, and not for the one who hears the story.
  assert.ok(!JSON.stringify(await db.memories.find().toArray()).includes('Ёлка'))
  await call('PUT', `/memories/${river.memory}/access/${peter.id}`, {}, mary.cookie)
  assert.ok(!JSON.stringify(await get(peter, `/memories/${river.memory}`)).includes('Ёлка'))
  assert.equal((await call('GET', `/memories/${river.memory}/themes`, undefined, peter.cookie)).status, 404)
  assert.deepEqual((await look({}, peter)).themes, [])
  const files = unzip(Buffer.from(await (await fetch(`${base}/me/export`, { headers: { Cookie: mary.cookie } })).arrayBuffer()))
  assert.deepEqual(JSON.parse(files.get('archive.json')!.toString()).stories.map((x: any) => x.themes.length), [2, 2])
  assert.match(files.get('ОТКРОЙТЕ МЕНЯ.html')!.toString(), /Темы: Природа, Наша Ёлка/)
  assert.deepEqual((await themes(river.memory, [])).body.memory.themes, [])
  assert.deepEqual(await ids({ show: 'unthemed' }), [river.memory])
})

test('a story is given to science or to AI only by a separate answer, and the assistant has nothing to do with it', async () => {
  const mary = await named('mary@example.com', 'Мария')
  const { memory } = await tell(mary.cookie)
  const path = `/memories/${memory}/donations`
  assert.deepEqual(await get(mary, path), { science: false, ai_training: false })
  // Only to the text that is in force now.
  for (const version of [undefined, 'v0.0']) assert.equal((await call('PUT', path, { science: true, ai_training: false, version }, mary.cookie)).body.error.code, 'agreement_changed')
  assert.deepEqual((await call('PUT', path, { science: true, ai_training: false, version: AGREEMENT_VERSION }, mary.cookie)).body, { science: true, ai_training: false })
  assert.deepEqual((await db.consents.find().toArray()).map((c) => [c.purpose, c.granted, c.text_version]), [['science', true, AGREEMENT_VERSION]])
  const [said] = await db.events.find({ type: 'ConsentChanged' }).toArray()
  assert.deepEqual(said!.data, { purposes: ['science'], granted: true, text_version: AGREEMENT_VERSION })
  // The assistant still asks for a permission of its own.
  const state = await assistant(mary.cookie, memory)
  assert.deepEqual([state.asked_before, state.allowed], [false, false])
  assert.equal((await work()).got.sound.length, 0)
  await allow(mary.cookie, memory)
  assert.deepEqual((await call('PUT', path, { science: false, ai_training: false }, mary.cookie)).body, { science: false, ai_training: false })
  assert.equal((await assistant(mary.cookie, memory)).allowed, true)
  const peter = await named('peter@example.com', 'Пётр')
  assert.equal((await call('GET', path, undefined, peter.cookie)).status, 404)

  // One person cannot give away the voices of others: naming them takes the ticks back, and new ones are refused.
  const yes = () => call('PUT', path, { science: true, ai_training: true, version: AGREEMENT_VERSION }, mary.cookie)
  const together = async (participants: object[]) => call('PATCH', `/memories/${memory}`, { version: (await get(mary, `/memories/${memory}`)).memory.version, participants }, mary.cookie)
  assert.equal((await yes()).body.science, true)
  assert.equal((await together([{ name: 'Дядя Коля', person_id: null, relative_id: null }])).status, 200)
  assert.deepEqual(await get(mary, path), { science: false, ai_training: false })
  assert.deepEqual((await db.consents.find({ purpose: { $in: ['science', 'ai_training'] } }).sort({ _id: -1 }).limit(2).toArray()).map((c) => c.granted), [false, false])
  const refused = await yes()
  assert.deepEqual([refused.status, refused.body.error.code], [409, 'others_speak'])
  assert.equal((await call('PUT', path, { science: false, ai_training: false }, mary.cookie)).status, 200, 'a tick can always be taken off')
  // Nothing comes back by itself.
  await together([])
  assert.deepEqual(await get(mary, path), { science: false, ai_training: false })
  assert.equal((await yes()).body.ai_training, true)
  assert.equal((await assistant(mary.cookie, memory)).allowed, true)
})

/** Reads a ZIP file by its list at the end, as ordinary programs do. */
function unzip(whole: Buffer) {
  const end = whole.lastIndexOf(Buffer.from([0x50, 0x4b, 5, 6]))
  const files = new Map<string, Buffer>()
  for (let i = 0, at = whole.readUInt32LE(end + 16); i < whole.readUInt16LE(end + 10); i++) {
    const [crc, size, name, extra, from] = [whole.readUInt32LE(at + 16), whole.readUInt32LE(at + 24), whole.readUInt16LE(at + 28), whole.readUInt16LE(at + 30), whole.readUInt32LE(at + 42)]
    const start = from + 30 + whole.readUInt16LE(from + 26) + whole.readUInt16LE(from + 28)
    const data = whole.subarray(start, start + size)
    assert.equal(crc32(data), crc)
    files.set(whole.subarray(at + 46, at + 46 + name).toString(), data)
    at += 46 + name + extra
  }
  return files
}

// ---- Collections and the line of life

test('whoever a collection is open to hears the stories in it, and no longer than it is open', async () => {
  const { mary, peter } = await family()
  const stranger = await named('x@example.com', 'Чужой')
  const [one, two, three] = [await tell(mary.cookie), await tell(mary.cookie), await tell(mary.cookie)]
  const foreign = await tell(peter.cookie)
  const at = (path: string, method = 'PUT', who = mary) => call(method, path, {}, who.cookie)
  const hears = async (...stories: { memory: string; upload: string }[]) => (await Promise.all(stories.map((x) => listen(peter.cookie, x)))).map((r) => r.status === 200)
  const made = (await call('POST', '/collections', { title: 'Внукам', memory: one.memory }, mary.cookie)).body
  const path = `/collections/${made.id}`
  assert.deepEqual([made.stories.length, made.people], [1, [{ id: peter.id, name: 'Пётр', open: false }]])
  assert.equal((await at(`${path}/memories/${foreign.memory}`)).status, 404, 'only stories of one\'s own')
  await at(`${path}/memories/${two.memory}`)
  for (const who of [peter, stranger]) for (const [method, p] of [['GET', path], ['PATCH', path], ['DELETE', path], ['PUT', `${path}/people/${peter.id}`], ['PUT', `${path}/memories/${foreign.memory}`]] as const) assert.equal((await call(method, p, method === 'GET' ? undefined : method === 'PATCH' ? { title: 'x' } : {}, who.cookie)).status, 404)
  assert.equal((await at(`${path}/people/${stranger.id}`)).status, 404)

  // One piece of news for the whole collection.
  knocks = []
  await db.news.deleteMany({})
  assert.equal((await at(`${path}/people/${peter.id}`)).body.people[0].open, true)
  const news = (await get(peter, '/news')).items
  assert.deepEqual([news.length, news[0].kind, news[0].collection], [1, 'collection', { id: made.id, title: 'Внукам' }])
  assert.deepEqual(await hears(one, two, three), [true, true, false])
  const seen = await get(peter, path)
  assert.deepEqual([seen.title, seen.owner.name, seen.stories.map((x: any) => x.id), seen.people], ['Внукам', 'Мария', [one.memory, two.memory], []])
  assert.equal((await get(peter, '/news')).items.length, 0, 'looking at it is enough')
  assert.deepEqual((await get(peter, '/collections')).shared, [{ id: made.id, title: 'Внукам', owner: { id: mary.id, name: 'Мария' }, stories: 2 }])
  assert.equal((await call('GET', path, undefined, stranger.cookie)).status, 404)

  // A story added later is heard too, and a story taken out is not, unless another open collection holds it.
  await at(`${path}/memories/${three.memory}`)
  assert.deepEqual([await hears(three), (await get(peter, '/news')).items[0].memory.id], [[true], three.memory])
  await at(`${path}/memories/${three.memory}`, 'DELETE')
  assert.deepEqual(await hears(three), [false])
  clock += 1000
  const other = (await call('POST', '/collections', { title: 'Наш дом', memory: two.memory }, mary.cookie)).body
  await at(`/collections/${other.id}/people/${peter.id}`)
  await at(`${path}/people/${peter.id}`, 'DELETE')
  assert.deepEqual(await hears(one, two), [false, true])
  assert.equal((await call('GET', path, undefined, peter.cookie)).status, 404)
  // Closing one story does not disturb the others.
  await at(`${path}/people/${peter.id}`)
  await share(mary, one.memory, peter, 'DELETE')
  assert.deepEqual((await get(peter, path)).stories.map((x: any) => x.id), [two.memory])

  // A deleted story is not shown; a deleted collection leaves the stories with their author.
  await at(`/memories/${two.memory}`, 'DELETE')
  assert.deepEqual((await get(mary, '/collections')).mine.map((c: any) => c.memories), [[one.memory], []])
  await at(`/memories/${two.memory}/restore`, 'POST')
  assert.equal((await at(`/collections/${other.id}`, 'DELETE')).status, 200)
  assert.deepEqual([await hears(two), (await get(mary, '/memories')).items.length], [[true], 3], 'the first collection still holds it')
  assert.equal((await call('PATCH', path, { title: ' ' }, mary.cookie)).status, 400)
  assert.equal((await call('PATCH', path, { title: 'Детям' }, mary.cookie)).body.title, 'Детям')

  await call('DELETE', `/people/${peter.id}`, {}, mary.cookie)
  assert.deepEqual([(await get(peter, '/collections')).shared, (await db.collections.findOne({}))!.people], [[], []])
  clock += 1000
  await at(`/memories/${two.memory}`, 'DELETE')
  clock += 15 * DAY
  await tidyUp(services)
  assert.deepEqual((await db.collections.findOne({}))!.memory_ids, [one.memory])
})

test('years are found in the way people speak of them', () => {
  const at = (words: string, born: number | null = 1948) => { const y = yearsOf(words, born, 2026); return y && (y.from === y.to ? y.from : `${y.from}-${y.to}`) }
  assert.deepEqual(['1956', 'летом 1956 года', '1972–2006', '1950-е', 'в 50-х годах', '50-е', 'in the 1950s', 'the 60s', '1921–1998 или живёт там сейчас'].map((x) => at(x)), [1956, 1956, '1972-2006', '1950-1959', '1950-1959', '1950-1959', '1950-1959', '1960-1969', '1921-1998'])
  assert.deepEqual(['мне было 8 лет', 'мне было лет семь или 8', 'в 8 лет', 'when I was 8', 'aged 10', 'мне исполнился 21 год', '3 года'].map((x) => at(x)), [1956, 1956, 1956, 1956, 1958, 1969, 1951])
  assert.deepEqual(['в 56-м году', '56 год', '10 лет назад', '10 years ago', '20-е', 'в 1956 мне было 8 лет'].map((x) => at(x)), [1956, 1956, 2016, 2016, '2020-2026', 1956])
  assert.deepEqual(['в детстве', '', '8 лет', 'в 2090 году', 'дом 1234567'].map((x) => at(x, null)), [null, null, null, null, null])
})

test('the line of life holds what the author has written or confirmed, in order', async () => {
  const { mary, peter } = await family()
  await call('PUT', '/me/about', { shown: true, items: [{ kind: 'born', text: 'Елатьма', when: '1948' }, { kind: 'worked', text: 'Учительница', when: '1972–2006' }, { kind: 'loves', text: 'Сад', when: '' }] }, mary.cookie)
  const next = () => { clock += 1000; return tell(mary.cookie) }
  const [garden, school, plain] = [await next(), await next(), await next()]
  const write = (story: typeof garden, when: string, version = 1) => call('PATCH', `/memories/${story.memory}`, { version, when }, mary.cookie)
  const done = (await write(school, 'мне было 7 лет')).body.memory
  assert.equal(done.when, 'мне было 7 лет')
  assert.doesNotMatch(JSON.stringify(await db.memories.find().toArray()), /было 7/)
  await allow(mary.cookie, garden.memory)
  await work()
  const life = () => get(mary, '/life')
  const order = (l: any) => l.placed.map((x: any) => x.story?.id ?? x.line.kind)
  // What a program has only supposed is not a part of a life.
  let l = await life()
  assert.deepEqual([l.born, order(l), l.undated.map((x: any) => x.id), l.people, l.places], [1948, ['born', school.memory, 'worked'], [garden.memory, plain.memory], [], []])
  await call('POST', `/memories/${garden.memory}/confirm`, { facts: [{ kind: 'date', value: '1956', note: '' }, { kind: 'person', value: 'Анна Ивановна', note: 'бабушка' }, { kind: 'place', value: 'Елатьма', note: '' }] }, mary.cookie)
  l = await life()
  assert.deepEqual(order(l), ['born', school.memory, garden.memory, 'worked'])
  assert.deepEqual([l.placed[2].story.when, l.placed[2].story.from_story, l.people[0].name, l.people[0].note, l.people[0].stories[0].id, l.places[0].name], ['1956', true, 'Анна Ивановна', 'бабушка', garden.memory, 'Елатьма'])
  // The words of the author come before the dates of the story, and may be taken back.
  const { version } = (await get(mary, `/memories/${garden.memory}`)).memory
  await write(garden, '80-е', version)
  l = await life()
  assert.deepEqual([order(l), l.placed[3].from, l.placed[3].to], [['born', school.memory, 'worked', garden.memory], 1980, 1989])
  await write(garden, '', version + 1)
  assert.equal((await life()).placed[2].from, 1956)
  // A listener is told nothing of it.
  await share(mary, garden.memory, peter)
  const gardenDoc = (await get(mary, `/memories/${garden.memory}`)).memory
  const withPeople = await call('PATCH', `/memories/${garden.memory}`, { version: gardenDoc.version, participants: [{ name: 'Пётр', person_id: peter.id, relative_id: null }, { name: 'Дядя Коля', person_id: null, relative_id: null }] }, mary.cookie)
  assert.equal(withPeople.status, 200)
  assert.equal(withPeople.body.memory.participants.length, 2)
  assert.doesNotMatch(JSON.stringify(await db.memories.findOne({ _id: garden.memory })), /Дядя Коля/)
  const sharedGarden = (await get(peter, `/memories/${garden.memory}`)).memory
  assert.equal(sharedGarden.when, undefined)
  assert.equal(sharedGarden.participated, true)
  assert.deepEqual(sharedGarden.participants, [{ name: 'Пётр' }, { name: 'Дядя Коля' }])
  assert.ok((await life()).people.some((p: any) => p.name === 'Дядя Коля'))
  assert.deepEqual((await get(peter, '/life')).placed, [])
})

/** Mary is close to Peter and to Olga, who do not know each other here. */
async function table() {
  const { mary, peter } = await family()
  const olga = await named('olga@example.com', 'Ольга')
  await call('POST', '/invites/accept', { token: await invite(mary) }, olga.cookie)
  const circle = (await call('POST', '/circles', { title: 'Лето на даче', people: [peter.id, olga.id] }, mary.cookie)).body.id as string
  return { mary, peter, olga, circle }
}
async function replyIn(who: Someone, circle: string, question_id: string | null = null) {
  clock += 1000
  const memory = (await call('POST', '/memories', { client_id: randomUUID(), language: 'ru', recorded_at: new Date(clock), circle }, who.cookie)).body.memory.id as string
  const upload = (await call('POST', `/memories/${memory}/uploads`, { kind: 'audio', mime: 'audio/webm', client_id: randomUUID(), question_id }, who.cookie)).body.id as string
  await sendPart(who.cookie, upload, 1, randomBytes(500))
  const done = await call('POST', `/uploads/${upload}/complete`, { parts: 1, duration_ms: 3000 }, who.cookie)
  assert.equal(done.status, 200)
  return { memory, upload, saved: done.body.memory }
}
const inside = async (who: Someone, circle: string) => (await get(who, `/circles/${circle}`)).items as any[]
const hears = async (who: Someone, r: { memory: string; upload: string }) => (await listen(who.cookie, r)).status === 200

test('in a family conversation everyone hears everyone, and each reply belongs to the one who recorded it', async () => {
  const { mary, peter, olga, circle } = await table()
  const stranger = await named('x@example.com', 'Чужой')
  // Only close people can be invited, and only by the one who began.
  for (const [who, people] of [[peter, [olga.id]], [mary, [stranger.id]], [mary, [mary.id]]] as const) assert.equal((await call('POST', '/circles', { title: 'Наш дед', people }, who.cookie)).status, 404)
  assert.equal((await call('POST', '/circles', { title: 'Наш дед', people: [] }, mary.cookie)).status, 400)
  assert.equal((await call('POST', '/circles', { title: 'Звоните +7 900 123 45 67', people: [peter.id] }, mary.cookie)).body.error.code, 'no_contacts')
  assert.equal((await call('PATCH', `/circles/${circle}`, { title: 'Иначе' }, peter.cookie)).status, 404)
  assert.equal((await call('GET', `/circles/${circle}`, undefined, stranger.cookie)).status, 404)
  assert.equal((await call('POST', '/memories', { client_id: randomUUID(), language: 'ru', recorded_at: new Date(clock), circle }, stranger.cookie)).status, 404)
  const [invited] = (await get(peter, '/news')).items.filter((n: any) => n.kind === 'circle')
  assert.deepEqual([invited.text, invited.circle], ['Мария: invites you to remember together', { id: circle, title: 'Лето на даче' }])

  const page = await get(peter, `/circles/${circle}`)
  assert.deepEqual([page.mine, page.begun_by.name, page.people.map((p: any) => [p.name, p.me, p.tint]), page.hear.map((p: any) => p.name), page.items], [false, 'Мария', [['Мария', false, 0], ['Пётр', true, 1], ['Ольга', false, 2]], ['Мария', 'Ольга'], []])
  assert.equal((await get(peter, '/news')).items.filter((n: any) => n.kind === 'circle').length, 0, 'whoever has looked knows')

  await device(mary, 'mary')
  const his = await replyIn(peter, circle), hers = await replyIn(olga, circle)
  assert.deepEqual([his.saved.title, his.saved.circle], ['Лето на даче', circle])
  for (const r of [his, hers]) for (const who of [mary, peter, olga]) assert.ok(await hears(who, r))
  assert.ok(!(await hears(stranger, his)))
  await soon(() => knocks.length >= 2)
  assert.deepEqual((await get(mary, '/news')).items.filter((n: any) => n.kind !== 'friends').map((n: any) => `${n.kind} ${n.who}`).sort(), ['circle_reply Ольга', 'circle_reply Пётр'])
  assert.deepEqual((await inside(mary, circle)).map((x) => [x.kind, x.person.name, x.heard, x.heard_by.length]), [['reply', 'Пётр', false, 0], ['reply', 'Ольга', false, 0]])
  assert.deepEqual((await get(mary, '/circles')).items.map((c: any) => [c.title, c.people, c.replies, c.fresh, c.asks]), [['Лето на даче', ['Пётр', 'Ольга'], 2, 2, 0]])

  // Only the author learns who has listened and who has said thanks, and there is no news about every listener.
  await call('POST', `/memories/${his.memory}/heard`, {}, mary.cookie)
  await call('PUT', `/memories/${his.memory}/sign`, { sign: 'heart' }, mary.cookie)
  assert.deepEqual((await inside(peter, circle))[0].heard_by, [{ name: 'Мария', sign: 'heart' }])
  assert.deepEqual([(await inside(olga, circle))[0].heard_by, (await inside(mary, circle))[0].heard], [[], true])
  assert.deepEqual((await get(peter, '/news')).items.map((n: any) => n.kind).filter((k: string) => k !== 'friends'), ['sign'], 'the page was open, so only the sign is news')

  // It is a story of its author: in their archive, space, and hands. The others do not see it twice.
  assert.deepEqual([(await get(peter, '/memories')).items.map((m: any) => m.circle), (await get(mary, '/memories?shared=true')).items, (await get(mary, `/people/${peter.id}`)).stories], [[circle], [], []])
  assert.ok((await usedBytes(peter.cookie)) >= 500 && (await usedBytes(mary.cookie)) === 0)
  assert.equal((await call('DELETE', `/memories/${his.memory}`, {}, mary.cookie)).status, 404)
  assert.deepEqual((await get(peter, `/memories/${his.memory}/access`)).people.map((p: any) => [p.name, p.open]), [['Мария', true], ['Ольга', true]], 'the author sees everyone who hears')
  // One person's own voice may serve science if that person wishes.
  assert.equal((await call('PUT', `/memories/${his.memory}/donations`, { science: true, ai_training: false, version: AGREEMENT_VERSION }, peter.cookie)).body.science, true)
  // The text stands under a reply for everyone, once its author has allowed the assistant.
  await allow(olga.cookie, hers.memory)
  await work()
  assert.equal((await inside(peter, circle))[1].media[0].words.segments.length, SAID.length)
  await call('DELETE', `/memories/${his.memory}`, {}, peter.cookie)
  assert.deepEqual([(await inside(mary, circle)).length, await hears(mary, his)], [1, false])
  await call('POST', `/memories/${his.memory}/restore`, {}, peter.cookie)
  assert.equal((await inside(mary, circle)).length, 2)
  assert.deepEqual(await findDamage(db, userChain(peter.id)), null)
})

test('a question in a family conversation goes to one person, and everyone hears the answer', async () => {
  const { mary, peter, olga, circle } = await table()
  const stranger = await named('x@example.com', 'Чужой')
  const put = (who: Someone, to: Someone, text = 'Кто построил дом?') => call('POST', `/circles/${circle}/asks`, { to: to.id, text }, who.cookie)
  // Peter and Olga are not close to each other, but here they may ask.
  assert.equal((await put(peter, olga)).status, 200)
  for (const [who, to] of [[peter, peter], [peter, stranger], [stranger, peter]] as const) assert.equal((await put(who, to)).status, 404)
  assert.equal((await put(peter, olga, 'Пиши на www.example.com')).body.error.code, 'no_contacts')
  assert.deepEqual((await get(olga, '/news')).items.map((n: any) => `${n.kind} ${n.who}`).sort(), ['circle Мария', 'circle_question Пётр'])
  assert.equal((await get(olga, '/circles')).items[0].asks, 1)
  const [asked] = await inside(mary, circle)
  assert.deepEqual([asked.kind, asked.from.name, asked.to.name, asked.text], ['question', 'Пётр', 'Ольга', 'Кто построил дом?'])
  // It is seen only here.
  assert.deepEqual([(await get(olga, '/asks')).to_me, (await get(peter, '/asks')).from_me, (await call('GET', `/asks/${asked.id}`, undefined, olga.cookie)).status, (await get(olga, '/overview')).mine.questions_total], [[], [], 404, 0])
  // Only the one who was asked can answer it, and only here.
  assert.equal((await replyIn(mary, circle, asked.id)).saved.media[0].question, null)
  assert.equal((await answer(olga, asked.id)).saved.media[0].question, null)
  const told = await replyIn(olga, circle, asked.id)
  assert.equal(told.saved.media[0].question, 'Пётр: Кто построил дом?')
  const seen = (await inside(mary, circle)).find((x) => x.id === told.memory)
  assert.deepEqual([seen.question.from.name, seen.question.text, await hears(peter, told)], ['Пётр', 'Кто построил дом?', true])

  const sound = randomBytes(3000)
  const aloud = await fetch(`${base}/circles/${circle}/asks/voice?${new URLSearchParams({ to: mary.id, duration_ms: '3000' })}`, { method: 'POST', body: new Uint8Array(sound), headers: { Origin: ORIGIN, Cookie: olga.cookie, 'Content-Type': 'audio/webm', 'X-Part-SHA256': createHash('sha256').update(sound).digest('hex') } })
  const spoken = ((await aloud.json()) as any).items.find((x: any) => x.kind === 'question')
  for (const who of [mary, peter, olga]) assert.ok((await hearAsk(who, spoken.id)).bytes.equals(sound))
  assert.equal((await hearAsk(stranger, spoken.id)).status, 404)
})

test('whoever comes later hears what was said before only from those who agree', async () => {
  const { mary, peter, olga, circle } = await table()
  const ivan = await named('ivan@example.com', 'Иван')
  await call('POST', '/invites/accept', { token: await invite(mary) }, ivan.cookie)
  const [hers, his] = [await replyIn(olga, circle), await replyIn(peter, circle)]
  clock += 60_000
  assert.equal((await call('PUT', `/circles/${circle}/people/${ivan.id}`, {}, peter.cookie)).status, 404)
  assert.equal((await call('PUT', `/circles/${circle}/people/${ivan.id}`, {}, mary.cookie)).body.people.length, 4)
  assert.deepEqual(await inside(ivan, circle), [])
  assert.deepEqual([(await get(peter, `/circles/${circle}`)).newcomers.map((p: any) => p.name), (await get(mary, `/circles/${circle}`)).newcomers], [['Иван'], []])
  const decide = (who: Someone, open: boolean) => call('PUT', `/circles/${circle}/newcomers/${ivan.id}`, { open }, who.cookie)
  assert.deepEqual([(await decide(peter, true)).body.newcomers, (await decide(olga, false)).body.newcomers], [[], []])
  assert.deepEqual([await hears(ivan, his), await hears(ivan, hers)], [true, false])
  clock += 60_000
  assert.ok(await hears(ivan, await replyIn(olga, circle)), 'what is said from now on is heard by all')
  // Coming back begins anew.
  await call('DELETE', `/circles/${circle}/people/${ivan.id}`, {}, mary.cookie)
  assert.ok(!(await hears(ivan, his)))
  clock += 60_000
  await call('PUT', `/circles/${circle}/people/${ivan.id}`, {}, mary.cookie)
  assert.deepEqual((await get(olga, `/circles/${circle}`)).newcomers.map((p: any) => p.name), ['Иван'])
})

test('whoever leaves a family conversation takes their own words along', async () => {
  const { mary, peter, olga, circle } = await table()
  const [ours, his, hers] = [await replyIn(mary, circle), await replyIn(peter, circle), await replyIn(olga, circle)]
  await call('POST', `/circles/${circle}/asks`, { to: olga.id, text: 'Кто построил дом?' }, mary.cookie)
  await share(mary, ours.memory, olga)
  const { id: grouped } = (await call('POST', '/collections', { title: 'Внукам', memory: ours.memory }, mary.cookie)).body
  await call('PUT', `/collections/${grouped}/people/${olga.id}`, {}, mary.cookie)
  // The one who began goes, and the conversation of the others goes on.
  assert.deepEqual((await call('DELETE', `/circles/${circle}/people/${mary.id}`, {}, mary.cookie)).body, { items: [] })
  assert.deepEqual([await hears(peter, ours), await hears(mary, his), await hears(mary, hers), await hears(olga, his), await hears(peter, hers)], [false, false, false, true, true])
  assert.ok(await hears(olga, ours), 'a collection still opens it')
  const left = await get(peter, `/circles/${circle}`)
  assert.deepEqual([left.mine, left.people.length, left.items.length], [true, 2, 2])
  assert.equal((await get(mary, `/memories/${ours.memory}`)).memory.circle, null)
  assert.equal((await call('GET', `/circles/${circle}`, undefined, mary.cookie)).status, 404)
  // A recording that was on its way when its author left becomes a story of their own.
  const late = (await call('POST', '/memories', { client_id: randomUUID(), language: 'ru', recorded_at: new Date(clock), circle }, olga.cookie)).body.memory.id
  const upload = (await call('POST', `/memories/${late}/uploads`, { kind: 'audio', mime: 'audio/webm', client_id: randomUUID() }, olga.cookie)).body.id
  await sendPart(olga.cookie, upload, 1, randomBytes(300))
  await call('DELETE', `/circles/${circle}/people/${olga.id}`, {}, peter.cookie)
  const saved = (await call('POST', `/uploads/${upload}/complete`, { parts: 1, duration_ms: 3000 }, olga.cookie)).body.memory
  assert.deepEqual([saved.status, saved.circle, saved.access.people], ['saved', null, 0])
  await call('DELETE', `/circles/${circle}/people/${peter.id}`, {}, peter.cookie)
  assert.equal(await db.circles.countDocuments(), 0)
  assert.equal(await db.memories.countDocuments(), 4, 'every reply is still in the archive of its author')
})

test('people who have parted do not hear each other in a family conversation, and a deleted account leaves the others together', async () => {
  const { mary, peter, olga, circle } = await table()
  await call('POST', '/invites/accept', { token: await invite(peter) }, olga.cookie)
  const [ours, his, hers] = [await replyIn(mary, circle), await replyIn(peter, circle), await replyIn(olga, circle)]
  await call('DELETE', `/people/${olga.id}`, {}, peter.cookie)
  assert.deepEqual([await hears(peter, hers), await hears(olga, his), await hears(mary, his), await hears(mary, hers), await hears(olga, ours)], [false, false, true, true, true])
  const next = await replyIn(peter, circle)
  assert.deepEqual([await hears(olga, next), await hears(mary, next), (await get(peter, `/circles/${circle}`)).hear.map((p: any) => p.name)], [false, true, ['Мария']])
  assert.equal((await call('POST', `/circles/${circle}/asks`, { to: olga.id, text: 'Кто построил дом?' }, peter.cookie)).status, 404)
  // Friends again: from now on they hear each other here too.
  await call('POST', '/invites/accept', { token: await invite(peter) }, olga.cookie)
  assert.ok(await hears(olga, await replyIn(peter, circle)))

  // The archive for taking away says where a story comes from, and holds no voices of others.
  await db.sessions.updateMany({}, { $set: { confirmed_at: new Date(clock) } })
  const files = unzip(Buffer.from(await (await fetch(`${base}/me/export`, { headers: { Cookie: olga.cookie } })).arrayBuffer()))
  const data = JSON.parse(files.get('archive.json')!.toString())
  assert.deepEqual([data.conversations.map((c: any) => [c.title, c.people]), data.stories.map((x: any) => x.conversation)], [[['Лето на даче', ['Мария', 'Пётр', 'Ольга']]], [circle]])
  assert.equal([...files.keys()].filter((n) => n.endsWith('.webm')).length, 1)

  // Mary began the conversation, and without her it goes on.
  assert.equal((await call('DELETE', '/me', {}, mary.cookie)).status, 200)
  assert.deepEqual([(await get(peter, `/circles/${circle}`)).people.map((p: any) => p.name), await hears(peter, await replyIn(olga, circle))], [['Пётр', 'Ольга'], true])
  // With the one who began a conversation, parting means leaving it.
  await call('DELETE', `/people/${peter.id}`, {}, olga.cookie)
  assert.deepEqual([(await get(olga, '/circles')).items.length, (await get(peter, `/circles/${circle}`)).people.length], [0, 1])
})

test('wishes for the archive are only written down, and nobody becomes a keeper without agreeing', async () => {
  const { mary, peter } = await family()
  const stranger = await named('x@example.com', 'Чужой')
  const story = await tell(mary.cookie)
  const { id: grouped } = (await call('POST', '/collections', { title: 'Внукам', memory: story.memory }, mary.cookie)).body
  const put = (change: object = {}, who = mary) => call('PUT', '/me/legacy', { mode: 'selected_collections', collections: [grouped], keepers: [{ person: peter.id }, { name: 'Ольга Белова', contact: 'соседка, дом 5' }], letter: 'Сохраните яблоню', donations: true, ...change }, who.cookie)
  assert.equal((await get(mary, '/me/legacy')).mode, null)
  await db.sessions.updateMany({}, { $set: { confirmed_at: new Date(0) } })
  assert.equal((await put()).status, 403, 'an open telephone is not enough')
  await db.sessions.updateMany({}, { $set: { confirmed_at: new Date(clock) } })
  assert.deepEqual([(await put({ keepers: [{ person: stranger.id }] })).status, (await put({}, stranger)).status, (await put({ keepers: [{ person: peter.id }, { person: peter.id }] })).status, (await put({ mode: 'open_everything' })).status], [404, 404, 400, 400])
  await db.news.deleteMany({})
  const wishes = (await put()).body
  assert.deepEqual([wishes.mode, wishes.collections, wishes.letter, wishes.donations, wishes.keepers], ['selected_collections', [grouped], 'Сохраните яблоню', true, [{ person: peter.id, name: 'Пётр', contact: '', answer: 'waiting' }, { person: null, name: 'Ольга Белова', contact: 'соседка, дом 5', answer: 'outside' }]])
  assert.doesNotMatch(JSON.stringify(await db.legacies.find().toArray()), /яблон|Ольга|соседка|selected/)

  // The keeper is asked, and is told nothing but the request. Nothing opens.
  assert.equal((await get(peter, '/news')).items[0].kind, 'keeper')
  assert.deepEqual((await get(peter, '/keeping')).items, [{ id: mary.id, name: 'Мария', agreed: false, reported: false }])
  assert.equal((await call('POST', `/keeping/${mary.id}`, {}, stranger.cookie)).status, 404)
  assert.equal((await call('POST', `/keeping/${mary.id}`, {}, peter.cookie)).body.items[0].agreed, true)
  assert.deepEqual([(await get(mary, '/news')).items[0].kind, (await get(peter, '/news')).items.length, (await listen(peter.cookie, story)).status, (await get(peter, '/me/legacy')).mode], ['keeper_yes', 0, 404, null])
  // The answer survives a change of the letter, and the keeper is not asked again.
  assert.equal((await put({ letter: 'И скамейку' })).body.keepers[0].answer, 'yes')
  assert.equal((await get(peter, '/news')).items.length, 0)
  // One may step back at any time.
  assert.deepEqual((await call('DELETE', `/keeping/${mary.id}`, {}, peter.cookie)).body.items, [])
  assert.deepEqual([(await get(mary, '/me/legacy')).keepers[0].answer, (await get(mary, '/news')).items[0].kind], ['no', 'keeper_no'])
  assert.equal((await call('POST', `/keeping/${mary.id}`, {}, peter.cookie)).status, 404, 'only the owner may ask again')

  // After parting the place is free, and the owner learns about it.
  await put({ keepers: [] })
  await put({ keepers: [{ person: peter.id }] })
  await call('DELETE', `/people/${mary.id}`, {}, peter.cookie)
  assert.deepEqual([(await get(mary, '/me/legacy')).keepers, (await get(peter, '/keeping')).items, (await get(mary, '/news')).items.map((n: any) => n.kind)], [[], [], ['keeper_free']])
  assert.equal(await findDamage(db, userChain(mary.id)), null)
  // The wishes go away together with the account.
  await call('DELETE', '/me', {}, mary.cookie)
  assert.equal(await db.legacies.countDocuments(), 0)
})

test('the documents, the server, and the account name the same versions', async () => {
  for (const language of ['en', 'ru']) for (const [file, version] of [['TERMS', TERMS_VERSION], ['DATA_AGREEMENT', AGREEMENT_VERSION]]) {
    // The page takes the version from the first number in the text.
    assert.equal(readFileSync(join(import.meta.dirname, `../../docs/${language}/${file}.md`), 'utf8').match(/\bv\d+\.\d+\b/)?.[0], version, `${language} ${file}`)
  }
  await signIn()
  assert.equal((await db.users.findOne({}))!.terms!.version, TERMS_VERSION)
})

/** Mary has chosen Peter, and he has agreed. */
async function keepers() {
  const { mary, peter } = await family()
  await call('PUT', '/me/legacy', { mode: 'archive_all', collections: [], keepers: [{ person: peter.id }], letter: '', donations: false }, mary.cookie)
  await call('POST', `/keeping/${mary.id}`, {}, peter.cookie)
  await db.news.deleteMany({})
  letters = []
  return { mary, peter }
}
const PAPER = Buffer.concat([Buffer.from('%PDF-1.7 '), randomBytes(5000)])
async function sendPaper(cookie: string, person: string, body = PAPER, type = 'application/pdf') {
  const r = await fetch(`${base}/keeping/${person}/death/document?type=${encodeURIComponent(type)}`, { method: 'PUT', headers: { Cookie: cookie, Origin: ORIGIN, 'Content-Type': 'application/octet-stream', 'X-Part-SHA256': createHash('sha256').update(body).digest('hex') }, body: new Uint8Array(body) })
  return { status: r.status, body: await r.json() as any }
}

test('the word of a keeper changes nothing, and the person ends it with one press', async () => {
  const { mary, peter } = await keepers()
  const stranger = await named('x@example.com', 'Чужой')
  letters = []
  const story = await tell(mary.cookie)
  const path = `/keeping/${mary.id}/death`
  assert.deepEqual([(await call('POST', path, {}, stranger.cookie)).status, (await call('GET', path, undefined, stranger.cookie)).status, (await call('POST', `/keeping/${peter.id}/death`, {}, mary.cookie)).status], [404, 404, 404])
  await db.sessions.updateMany({ user_id: peter.id }, { $set: { confirmed_at: new Date(0) } })
  assert.equal((await call('POST', path, {}, peter.cookie)).status, 403, 'an open telephone is not enough')
  await db.sessions.updateMany({}, { $set: { confirmed_at: new Date(clock) } })

  // Two presses at once are one report.
  const both = await Promise.all([1, 2].map(() => call('POST', path, {}, peter.cookie)))
  assert.deepEqual(both.map((r) => [r.status, r.body.report.status]), [[200, 'open'], [200, 'open']])
  assert.equal(await db.deaths.countDocuments(), 1)
  assert.deepEqual([letters.length, letters[0]!.to], [1, 'mary@example.com'])
  assert.deepEqual([(await get(mary, '/news')).items[0].kind, (await get(mary, '/me')).reported.by, (await get(peter, '/keeping')).items[0].reported], ['death', 'Пётр', true])
  assert.equal((await listen(peter.cookie, story)).status, 404, 'nothing opens')
  assert.equal((await listen(mary.cookie, story)).status, 200)

  // Whoever holds the telephone of the person cannot destroy or change what they left.
  const refused = [await call('DELETE', '/me', {}, mary.cookie), await call('DELETE', `/memories/${story.memory}`, {}, mary.cookie), await call('PUT', '/me/legacy', { mode: 'delete_after_transfer', keepers: [] }, mary.cookie)]
  assert.deepEqual(refused.map((r) => r.body.error.code), ['alive_first', 'alive_first', 'alive_first'])

  // They are asked again every week.
  await askAgain(services)
  assert.equal(letters.length, 1)
  clock += 8 * 24 * 3_600_000
  await askAgain(services)
  await askAgain(services)
  assert.deepEqual([letters.length, (await get(mary, '/news')).items.length], [2, 1])

  assert.equal((await sendPaper(peter.cookie, mary.id)).body.report.document, true)
  assert.equal(allFiles().filter((f) => f.includes('deaths')).length, 1)
  assert.equal((await call('POST', '/me/alive', {}, mary.cookie)).status, 200)
  await removeErasedFiles(services)
  assert.equal(allFiles().filter((f) => f.includes('deaths')).length, 0, 'the document is destroyed')
  assert.deepEqual([(await get(mary, '/me')).reported, (await get(mary, '/news')).items.length, (await get(peter, '/news')).items[0].kind, (await db.users.findOne({ _id: mary.id }))!.death_status], [null, 0, 'alive', 'ALIVE'])
  assert.equal((await call('DELETE', `/memories/${story.memory}`, {}, mary.cookie)).status, 200)

  // After two mistakes of this kind nobody listens to the keeper any more.
  await db.sessions.updateMany({}, { $set: { confirmed_at: new Date(clock) } })
  await call('POST', path, {}, peter.cookie)
  await call('POST', '/me/alive', {}, mary.cookie)
  assert.equal((await call('POST', path, {}, peter.cookie)).body.error.code, 'no_more_reports')
  assert.equal(await findDamage(db, userChain(mary.id)), null)
})

test('a document is agreed with by two people, after a month, and even then the person has the last word', async () => {
  const { mary, peter } = await keepers()
  const checkers = [await named('one@example.com', 'Первая'), await named('two@example.com', 'Второй')]
  const path = `/keeping/${mary.id}/death`
  assert.equal((await sendPaper(peter.cookie, mary.id)).status, 404, 'there is no report yet')
  await call('POST', path, {}, peter.cookie)
  assert.deepEqual([(await sendPaper(peter.cookie, mary.id, Buffer.from('<html>'))).status, (await sendPaper(peter.cookie, mary.id, PAPER, 'text/html')).status, (await sendPaper(mary.cookie, mary.id)).status], [400, 400, 404])
  await sendPaper(peter.cookie, mary.id)
  for (const f of allFiles().filter((x) => x.includes('deaths'))) assert.ok(!readFileSync(f).includes('%PDF'))

  for (const c of checkers) assert.equal((await call('GET', '/admin/deaths', undefined, c.cookie)).status, 403)
  await db.users.updateMany({ _id: { $in: [...checkers.map((c) => c.id), peter.id, mary.id] } }, { $set: { role: 'moderator' } })
  const letIn = async () => { for (const c of [...checkers, peter, mary]) assert.equal((await call('POST', '/admin/enter', {}, c.cookie)).status, 200) }
  await letIn()
  assert.deepEqual([(await get(peter, '/admin/deaths')).items, (await get(mary, '/admin/deaths')).items], [[], []], 'nobody checks their own case')
  const queue = await get(checkers[0]!, '/admin/deaths')
  const [item] = queue.items
  // Everyone who checks learns at once that there is a report, without a name, and those who are part of it do not.
  await db.users.updateMany({ _id: { $in: checkers.map((c) => c.id) } }, { $set: { language: 'ru' } })
  const bell = async (who: Someone) => ((await get(who, '/news')).items as { id: string; kind: string; text: string }[]).filter((n) => ['report', 'check'].includes(n.kind))
  assert.deepEqual([(await bell(peter)).length, (await bell(mary)).length], [0, 0])
  assert.deepEqual([item.status, item.days_left, item.reminders, item.checks, item.mine], ['open', 30, 1, 0, false])
  assert.ok(!/Мария|Пётр|example\.com/.test(JSON.stringify(queue)), 'there are no names before the document may be opened')
  const look = () => fetch(`${base}/admin/deaths/${item.id}/document`, { headers: { Cookie: checkers[0]!.cookie } })
  let sha256 = (await db.deaths.findOne({}))!.document!.sha256
  const say = (who: { cookie: string }, good = true, of = sha256, reason = 'Имя и даты сверены') => call('POST', `/admin/deaths/${item.id}`, { good, sha256: of, reason }, who.cookie)
  // While the person may still answer, nobody opens the document and nobody decides about it.
  clock += WAIT_MS - 60_000
  await db.sessions.updateMany({}, { $set: { confirmed_at: new Date(clock) } })
  await letIn()
  knocks = []
  for (const c of checkers) await device(c, c.id)
  const early = await look()
  await askAgain(services)
  assert.ok(!knocks.some((k) => checkers.some((c) => k.endsWith(c.id))) && !(await bell(checkers[0]!)).some((n) => n.kind === 'check'), 'nothing to do yet')
  assert.deepEqual([early.status, early.headers.get('x-document'), ((await early.json()) as { error: { code: string } }).error.code], [409, null, 'too_early'])
  assert.deepEqual([(await say(checkers[0]!)).body.error.code, (await say(checkers[0]!, false)).body.error.code], ['too_early', 'too_early'])
  clock += 60_001
  await askAgain(services)
  await askAgain(services)
  await soon(() => checkers.every((c) => knocks.some((k) => k.endsWith(c.id))))
  assert.deepEqual(checkers.map((c) => knocks.filter((k) => k.endsWith(c.id)).length), [1, 1], 'each is called once')
  const [waiting] = await bell(checkers[0]!)
  assert.deepEqual([waiting!.kind, waiting!.text], ['check', 'Документ о смерти ждёт вашей проверки.'])
  await call('POST', '/news/seen', { ids: [waiting!.id] }, checkers[0]!.cookie)
  assert.equal((await bell(checkers[0]!))[0]!.kind, 'check', 'it stays until there is a decision')
  const seen = await look()
  sha256 = seen.headers.get('x-document')!
  assert.ok(Buffer.from(await seen.arrayBuffer()).equals(PAPER))
  assert.match(decodeURIComponent(seen.headers.get('x-person')!), /Мария/)
  const opened = async (chain: string) => db.events.countDocuments({ chain, type: 'DeathDocumentOpened' })
  assert.deepEqual([await opened(STAFF), await opened(userChain(mary.id))], [1, 1], 'every look is written down, and a refused one is no look')
  assert.equal((await say(checkers[0]!, true, sha256, '')).status, 400, 'a reason is needed')

  // A document that does not fit is destroyed, and another one is asked for.
  assert.equal((await say(checkers[0]!, false)).status, 200)
  assert.equal((await get(peter, '/news')).items[0].kind, 'death_document')
  await sendPaper(peter.cookie, mary.id)
  await removeErasedFiles(services)
  assert.equal(allFiles().filter((f) => f.includes('deaths')).length, 1, 'only the new one is left')

  clock += 60_000
  assert.equal((await say(checkers[0]!, true, 'another')).status, 409)
  await say(checkers[0]!)
  assert.deepEqual([(await bell(checkers[0]!)).some((n) => n.kind === 'check'), (await bell(checkers[1]!)).some((n) => n.kind === 'check')], [false, true], 'now only the second person is needed')
  await say(checkers[0]!)
  assert.equal((await db.deaths.findOne({}))!.status, 'open', 'one person is not two')
  await say(checkers[1]!)
  assert.deepEqual([(await db.deaths.findOne({}))!.status, (await db.users.findOne({ _id: mary.id }))!.death_status, (await get(peter, '/news')).items[0].kind], ['verified', 'DEATH_VERIFIED', 'death_checked'])
  assert.deepEqual((await db.events.find({ chain: STAFF, type: /^DeathDocument/ }).sort({ seq: 1 }).toArray()).map((e) => [e.type, e.actor.id === checkers[0]!.id, e.data.reason ?? null]), [
    ['DeathDocumentOpened', true, null], ['DeathDocumentRefused', true, 'Имя и даты сверены'], ['DeathDocumentChecked', true, 'Имя и даты сверены'], ['DeathDocumentChecked', true, 'Имя и даты сверены'], ['DeathDocumentChecked', false, 'Имя и даты сверены'],
  ])
  assert.equal((await get(peter, '/memories?shared=true')).items.length, 0, 'still nothing opens')
  assert.equal((await call('POST', '/me/alive', {}, mary.cookie)).status, 200)
  assert.deepEqual([(await db.deaths.findOne({}))!.status, (await db.users.findOne({ _id: mary.id }))!.death_status], ['false', 'ALIVE'])
  assert.equal(await findDamage(db, userChain(mary.id)), null)
})

test('a keeper may take the words back, and whoever stops being a keeper takes them along', async () => {
  const { mary, peter } = await keepers()
  const path = `/keeping/${mary.id}/death`
  await call('POST', path, {}, peter.cookie)
  assert.equal((await call('DELETE', path, {}, peter.cookie)).body.report, null)
  assert.deepEqual([(await get(mary, '/me')).reported, (await get(mary, '/news')).items.length], [null, 0])
  await call('POST', path, {}, peter.cookie)
  await sendPaper(peter.cookie, mary.id)
  await call('DELETE', `/people/${mary.id}`, {}, peter.cookie)
  assert.deepEqual([(await get(mary, '/me')).reported, (await db.deaths.find().toArray()).map((d) => d.status)], [null, ['withdrawn', 'withdrawn']])
  assert.equal((await call('GET', path, undefined, peter.cookie)).status, 404)
  await call('DELETE', '/me', {}, mary.cookie)
  assert.equal(await db.deaths.countDocuments(), 0)
})

test('whoever sends without end waits, and an ordinary person never notices it', async () => {
  const mary = await named('mary@example.com', 'Мария')
  const jobOf = async (memory: string) => (await db.jobs.findOne({ memory_id: memory, kind: 'listen' }))!
  const first = await tell(mary.cookie)
  await allow(mary.cookie, first.memory)
  assert.equal((await jobOf(first.memory)).later, false)
  assert.ok((await db.uses.findOne({}))!.sent > 0)
  await work()
  // A story deleted at once is counted, and brought back it is counted no more.
  await call('DELETE', `/memories/${first.memory}`, {}, mary.cookie)
  assert.ok((await db.uses.findOne({}))!.dropped > 0)
  await call('POST', `/memories/${first.memory}/restore`, {}, mary.cookie)
  assert.equal((await db.uses.findOne({}))!.dropped, 0)

  // Much in one day: the words of others come first.
  const MB = 1024 ** 2
  await countUse(services, undefined, mary.id, { sent: 240 * MB })
  const second = await tell(mary.cookie)
  await allow(mary.cookie, second.memory)
  const job = await jobOf(second.memory)
  assert.deepEqual([job.later, job.urgent, job.run_at <= new Date(clock)], [true, false, true])
  // Upload, take the text, delete, again and again: the words come only a day later.
  await countUse(services, undefined, mary.id, { dropped: 200 * MB })
  const third = await tell(mary.cookie)
  await allow(mary.cookie, third.memory)
  assert.ok((await jobOf(third.memory)).run_at.getTime() > clock + 23 * 3_600_000)

  // More than a day of speech in one day: the rest waits on the device until tomorrow, and nothing is lost.
  await countUse(services, undefined, mary.id, { sent: 600 * MB })
  const { id } = (await call('POST', '/memories', { client_id: randomUUID(), language: 'ru', recorded_at: new Date(clock) }, mary.cookie)).body.memory
  const upload = (await call('POST', `/memories/${id}/uploads`, { kind: 'audio', mime: 'audio/webm', client_id: randomUUID() }, mary.cookie)).body.id
  assert.equal((await sendPart(mary.cookie, upload, 1, Buffer.from('voice'))).body.error.code, 'enough_today')
  clock += 24 * 3_600_000
  assert.equal((await sendPart(mary.cookie, upload, 1, Buffer.from('voice'))).status, 200)
})

test('Facebook, Telegram, and Yahoo are asked only who the person is, and their addresses open nobody else\'s account', async () => {
  const keys = Object.fromEntries(['FACEBOOK', 'TELEGRAM', 'YAHOO'].flatMap((n) => [[`${n}_CLIENT_ID`, 'client'], [`${n}_CLIENT_SECRET`, 'secret']]))
  const real = readConfig(keys)
  assert.deepEqual(Object.keys(real.providers), ['facebook', 'telegram', 'yahoo'])
  // Facebook needs no question in advance, so its address can be looked at without the internet.
  const there = new URL((await createProviders(real).start('facebook', 'sign_in')).url)
  assert.deepEqual([there.host, there.searchParams.get('scope'), there.searchParams.get('code_challenge_method'), there.searchParams.has('nonce')], ['www.facebook.com', 'openid email public_profile', 'S256', true])

  const before = services.config.providers
  const config = { ...services.config, providers: { ...before } }
  for (const name of ['facebook', 'telegram', 'yahoo'] as const) config.providers[name] = { issuer: `${provider.url}/${name}`, clientId: 'client', clientSecret: 'secret' }
  const providers = createProviders(config)
  const come = async (name: 'facebook' | 'telegram' | 'yahoo', person: Person) => {
    const trip = await providers.start(name, 'sign_in')
    return { account: await providers.finish(name, provider.agree(trip.url, person), { ...trip, relayed: false }), asked: new URL(trip.url).searchParams }
  }
  const telegram = await come('telegram', { sub: 't1', name: 'Мария', preferred_username: 'maria' })
  assert.deepEqual([telegram.account, telegram.asked.has('nonce'), telegram.asked.get('scope')], [{ subject: 't1', label: '@maria', trustedEmail: null, name: 'Мария' }, false, 'openid profile'])
  for (const name of ['facebook', 'yahoo'] as const) {
    assert.deepEqual((await come(name, { sub: 'x', email: 'Anna@Example.com', email_verified: true })).account, { subject: 'x', label: 'anna@example.com', trustedEmail: null, name: null })
  }
})

test('the whole archive can be taken away at any time and needs no Vestigia', async () => {
  const { mary, peter } = await family()
  await call('PATCH', '/me', { version: (await get(mary, '/me')).user.version, language: 'ru' }, mary.cookie)
  const [one, two, gone] = [await tell(mary.cookie), await tell(mary.cookie), await tell(mary.cookie)]
  await call('DELETE', `/memories/${gone.memory}`, {}, mary.cookie)
  for (const story of [one, two]) await call('PATCH', `/memories/${story.memory}`, { version: story.saved.version, title: 'Сад: "яблони" <b>' }, mary.cookie)
  await allow(mary.cookie, one.memory)
  await work()
  const sound = randomBytes(9000)
  await askAloud(peter, mary, sound)
  await call('PUT', '/me/about', { shown: false, items: [{ kind: 'born', text: 'Елатьма', when: '1948' }] }, mary.cookie)
  const foreign = await tell(peter.cookie)
  await call('PUT', `/memories/${foreign.memory}/access/${mary.id}`, {}, peter.cookie)
  const { id: grouped } = (await call('POST', '/collections', { title: 'Внукам', memory: one.memory }, mary.cookie)).body
  await call('PUT', `/collections/${grouped}/people/${peter.id}`, {}, mary.cookie)
  await call('PATCH', `/collections/${grouped}`, { description: 'Всё о нашем саде' }, mary.cookie)
  await call('PUT', '/me/tree', { items: [{ id: 'r1', role: 'parent', label: '', name: 'Анна <Иванова>', years: '1920', note: 'Пекла хлеб', person_id: null }, { id: 'r2', role: 'sibling', label: 'Брат', name: 'Петя', years: '', note: '', person_id: peter.id }] }, mary.cookie)
  await call('PUT', `/people/${peter.id}/note`, { note: 'Любит рыбалку' }, mary.cookie)
  await call('PATCH', `/memories/${one.memory}`, { version: (await get(mary, `/memories/${one.memory}`)).memory.version, participants: [{ name: 'Дядя Коля', person_id: null, relative_id: null }] }, mary.cookie)
  const words = randomBytes(3000)
  assert.equal((await sayNote(mary, `kind=collection&of=${grouped}`, words)).status, 200)
  const hello = randomBytes(7000)
  assert.equal((await fetch(`${base}/me/about/greeting?duration_ms=4200`, { method: 'POST', body: new Uint8Array(hello), headers: { 'Content-Type': 'audio/webm', 'X-Part-SHA256': createHash('sha256').update(hello).digest('hex'), Cookie: mary.cookie, Origin: ORIGIN } })).status, 200)

  assert.equal((await fetch(`${base}/me/export`)).status, 401)
  await db.sessions.updateMany({}, { $set: { confirmed_at: new Date(0) } })
  assert.equal((await fetch(`${base}/me/export`, { headers: { Cookie: mary.cookie } })).status, 403, 'an open telephone is not enough')
  await db.sessions.updateMany({}, { $set: { confirmed_at: new Date(clock) } })
  const take = async () => { const r = await fetch(`${base}/me/export`, { headers: { Cookie: mary.cookie } }); return { r, files: unzip(Buffer.from(await r.arrayBuffer())) } }
  const { r, files } = await take()
  assert.deepEqual([r.headers.get('content-type'), /attachment; filename="vestigia-archive-.*\.zip"/.test(r.headers.get('content-disposition')!)], ['application/zip', true])
  const names = [...files.keys()]
  const data = JSON.parse(files.get('archive.json')!.toString())
  const fileOf = (id: string) => data.stories.find((x: any) => x.id === id).recordings[0].file as string
  const voices = [fileOf(one.memory), fileOf(two.memory), names.find((n) => n.startsWith('Вопросы/'))!]
  assert.equal(names.filter((n) => n.endsWith('.webm')).length, 5)
  assert.deepEqual([data.spoken_notes[0].about, files.get(data.spoken_notes[0].file)!.equals(words)], ['Внукам', true])
  assert.ok(files.get(voices[0]!)!.equals(one.whole) && files.get(voices[1]!)!.equals(two.whole) && files.get(voices[2]!)!.equals(sound))
  assert.ok(names.every((n) => !/[\\:*?"<>|]/.test(n)) && voices[0] !== voices[1], names.join())
  assert.deepEqual([data.stories.length, data.person.about[0].text, data.questions.to_me.length], [2, 'Елатьма', 1])
  assert.deepEqual(data.collections, [{ id: grouped, title: 'Внукам', description: 'Всё о нашем саде', open_to: ['Пётр'], stories: [one.memory] }])
  assert.deepEqual(data.person.tree, [{ id: 'r1', role: 'parent', label: '', name: 'Анна <Иванова>', years: '1920', note: 'Пекла хлеб', close: null }, { id: 'r2', role: 'sibling', label: 'Брат', name: 'Петя', years: '', note: '', close: 'Пётр' }])
  assert.deepEqual(data.close_people.map((p: any) => [p.name, p.note]), [['Пётр', 'Любит рыбалку']])
  assert.deepEqual([one, two].map((o) => data.stories.find((x: any) => x.id === o.memory).participants), [['Дядя Коля'], []])
  assert.deepEqual([data.person.greeting.file, files.get(data.person.greeting.file)!.equals(hello), data.person.greeting.sha256], ['О себе/приветствие.webm', true, createHash('sha256').update(hello).digest('hex')])
  const [recording] = data.stories.find((x: any) => x.id === one.memory).recordings
  assert.equal(createHash('sha256').update(files.get(recording.file)!).digest('hex'), recording.sha256)
  assert.equal(recording.transcripts[0].segments.length, SAID.length)
  const page = files.get('ОТКРОЙТЕ МЕНЯ.html')!.toString()
  assert.ok(page.includes('Самое первое, что я помню') && !page.includes('<b>&') && page.includes('&#60;b&#62;'))
  for (const x of ['Анна &#60;Иванова&#62;', 'Мама или папа · 1920', 'Любит рыбалку', 'Всё о нашем саде', 'В рассказе участвуют: Дядя Коля']) assert.ok(page.includes(x), x)
  const tree = files.get(data.person.tree_picture)!.toString()
  assert.ok(tree.startsWith('<svg') && tree.includes('Анна') && tree.includes('1920') && !tree.includes('<Иванова') && page.includes(data.person.tree_picture.split('/').map(encodeURIComponent).join('/')))
  for (const [, src] of page.matchAll(/src="([^"]+)"/g)) assert.ok(files.has(decodeURIComponent(src!)), src)
  assert.ok(!JSON.stringify(data).includes(gone.memory) && !JSON.stringify(data).includes(foreign.memory))

  // One damaged recording does not keep the others.
  const [broken] = allFiles().filter((f) => f.includes(two.upload))
  writeFileSync(broken!, readFileSync(broken!).fill(0, 100, 200))
  const again = (await take()).files
  assert.ok(again.get(voices[0]!)!.equals(one.whole) && !again.has(voices[1]!) && again.get('НЕ УДАЛОСЬ ПРОЧИТАТЬ.txt')!.toString().includes(voices[1]!))
})

test('a long conversation is shortened rarely and in large pieces', () => {
  const told = Array.from({ length: 60 }, (_, i) => ({ question: `Вопрос ${i}?`, text: `Ответ ${i} ${'слово '.repeat(60)}` }))
  let kept = 0
  let before: string[] = []
  for (let n = 1; n <= told.length; n++) {
    const turns = turnsOf('ru', told.slice(0, n)).map((x) => x.content)
    assert.ok(turns.join('').length < 9000 && turns.at(-1)!.startsWith(`Ответ ${n - 1} `))
    if (before.every((x, i) => x === turns[i])) kept++
    before = turns
  }
  assert.ok(kept > 52, String(kept))

  // A long answer is read while it grows: what has been read stays the same most of the time.
  const words = Array.from({ length: 1200 }, (_, i) => `слово${i}`)
  let [same, last] = [0, '']
  for (let n = 40; n <= words.length; n += 40) {
    const read = turnsOf('ru', [{ question: null, text: words.slice(0, n).join(' ') }]).at(-1)!.content
    assert.ok(read.length < 2800 && read.startsWith('слово0 ') && read.endsWith(` слово${n - 1}`))
    if (read.startsWith(last)) same++
    last = read
  }
  assert.ok(same > 18, String(same))
})

test('video is off whatever the settings say, a film cannot come as a voice, and what was recorded before stays', async () => {
  const mary = await named('mary@example.com', 'Мария')
  const offered = async () => (await get(mary, '/me')).user.features.video
  const begin = async () => {
    const { id } = (await call('POST', '/memories', { client_id: randomUUID(), language: 'ru', recorded_at: new Date(clock) }, mary.cookie)).body.memory
    return call('POST', `/memories/${id}/uploads`, { kind: 'video', mime: 'video/webm', client_id: randomUUID() }, mary.cookie)
  }
  assert.deepEqual([readConfig({}).video, readConfig({ VIDEO: 'on' }).video], [false, false])
  assert.deepEqual([await offered(), (await begin()).body.error.code], [false, 'video_off'])
  const made = (...args: string[]) => spawnSync(FFMPEG, ['-v', 'error', '-f', 'lavfi', '-i', 'testsrc=d=1:s=64x48', '-f', 'lavfi', '-i', 'sine=d=1', ...args, 'pipe:1'], { maxBuffer: 64 * 1024 ** 2 }).stdout
  for (const film of [made('-c:v', 'libvpx', '-c:a', 'libopus', '-f', 'webm'), made('-c:v', 'libx264', '-c:a', 'aac', '-movflags', 'frag_keyframe+empty_moov', '-f', 'mp4')]) {
    const story = await startStory(mary.cookie)
    assert.equal((await sendPart(mary.cookie, story.upload, 1, film)).body.error.code, 'video_off')
  }
  assert.equal((await sendPart(mary.cookie, (await startStory(mary.cookie)).upload, 1, recorded('sine=d=1'))).status, 200, 'a voice is taken as before')
  // A greeting and a spoken note are voices too.
  const film = made('-c:v', 'libvpx', '-c:a', 'libopus', '-f', 'webm')
  const own = await tell(mary.cookie, [recorded('sine=d=1')])
  assert.equal((await sayNote(mary, `kind=memory&of=${own.memory}`, film)).body.error.code, 'video_off')
  const greeting = await fetch(`${base}/me/about/greeting?duration_ms=1000`, { method: 'POST', body: new Uint8Array(film), headers: { Origin: ORIGIN, Cookie: mary.cookie, 'Content-Type': 'audio/webm', 'X-Part-SHA256': sha(film) } })
  assert.equal(((await greeting.json()) as any).error.code, 'video_off')
  services.config.video = true
  try {
    assert.equal(await offered(), true)
    const upload = (await begin()).body.id
    await sendPart(mary.cookie, upload, 1, Buffer.from('moving pictures'))
    services.config.video = false
    const { memory } = (await call('POST', `/uploads/${upload}/complete`, { parts: 1, duration_ms: 3000 }, mary.cookie)).body
    assert.equal(memory.media[0].kind, 'video')
    assert.equal((await listen(mary.cookie, { memory: memory.id, upload })).status, 200)
  } finally { services.config.video = false }
})

test('the first page counts only what is mine and confirmed, and tells nothing about others', async () => {
  const mary = await named('mary@example.com', 'Мария')
  const peter = await named('peter@example.com', 'Пётр')
  const [first] = [await tell(mary.cookie), await tell(mary.cookie), await tell(peter.cookie)]
  await call('PUT', `/memories/${first.memory}/talk`, { on: true }, mary.cookie)
  await work()
  let page = await get(mary, '/overview')
  assert.deepEqual([page.mine.stories, page.mine.latest.length, page.mine.people, page.mine.years, page.project.totals], [2, 2, 0, null, null])
  assert.equal(page.talk.memory, first.memory)
  await call('PUT', `/memories/${first.memory}/talk`, { on: false }, mary.cookie)
  await work()
  page = await get(mary, '/overview')
  assert.deepEqual([page.talk, page.mine.people], [null, 0], 'guesses are not counted')
  await call('POST', `/memories/${first.memory}/confirm`, { facts: [{ kind: 'person', value: 'Иван Петрович' }, { kind: 'person', value: 'иван петрович' }, { kind: 'date', value: 'лето 1948 года' }, { kind: 'date', value: '1966' }, { kind: 'place', value: 'Сосновка' }] }, mary.cookie)
  page = await get(mary, '/overview')
  assert.deepEqual([page.mine.people, page.mine.places, page.mine.years], [1, 1, [1948, 1966]])
  assert.equal((await get(peter, '/overview')).mine.stories, 1)
  // From ten people on, the totals say nothing about anyone in particular.
  const { _id: _, ...someone } = (await db.users.findOne({ _id: peter.id }))!
  await db.users.insertMany(Array.from({ length: 8 }, (_x, i) => ({ ...someone, _id: randomUUID(), email: `n${i}@example.com`, email_key: `n${i}` }) as never))
  assert.deepEqual([(await get(mary, '/overview')).project.totals.people, (await get(mary, '/overview')).project.totals.stories], [10, 3])
})

// ---- The operator panel

/** Someone who looks after the server and has entered the panel. */
async function crew(email: string, role: 'admin' | 'moderator') {
  const who = await named(email, role === 'admin' ? 'Оператор' : 'Проверяющий')
  await db.users.updateOne({ _id: who.id }, { $set: { role } })
  assert.equal((await call('POST', '/admin/enter', {}, who.cookie)).status, 200)
  return who
}
const adminCall = (r: (typeof adminRoutes)[number], cookie: string, body: object = {}) => call(r.method.toUpperCase(), r.path.replace(':id', randomUUID()), r.method === 'get' ? undefined : body, cookie)
const FOR_CHECKERS = ['/admin/enter', '/admin/health', '/admin/deaths', '/admin/deaths/:id/document', '/admin/deaths/:id']

test('the panel lets in only those who look after the server, for a short time, and says so by letter', async () => {
  const [mary, admin, checker] = [await named('mary@example.com', 'Мария'), await crew('admin@example.com', 'admin'), await crew('checker@example.com', 'moderator')]
  for (const r of adminRoutes) {
    assert.deepEqual([(await adminCall(r, mary.cookie)).status, (await adminCall(r, mary.cookie)).body.error.code], [403, 'staff_only'], r.path)
    if (!FOR_CHECKERS.includes(r.path)) assert.equal((await adminCall(r, checker.cookie)).body.error.code, 'staff_only', `a checker may not use ${r.path}`)
    else assert.notEqual((await adminCall(r, checker.cookie)).body.error?.code, 'staff_only', r.path)
  }
  assert.deepEqual([(await get(mary, '/me')).user.features.panel, (await get(checker, '/me')).user.features.panel, (await get(admin, '/me')).user.features.panel], [null, 'moderator', 'admin'])
  assert.ok(!('failures' in (await get(checker, '/admin/health'))) && 'failures' in (await get(admin, '/admin/health')))

  // A letter comes for every new device, and only once for each.
  const panelLetters = () => letters.filter((l) => /panel/.test(l.subject)).map((l) => l.to)
  assert.deepEqual(panelLetters(), ['admin@example.com', 'checker@example.com'])
  await call('POST', '/admin/enter', {}, admin.cookie)
  assert.equal(panelLetters().length, 2)
  const second = await signIn('admin@example.com')
  assert.equal((await call('GET', '/admin/health', undefined, second.cookie)).body.error.code, 'panel_closed', 'each device enters by itself')
  await call('POST', '/admin/enter', {}, second.cookie)
  assert.equal(panelLetters().length, 3)
  // A letter that does not go out does not stop the work, and it is counted.
  clock += 61_000
  const third = await signIn('admin@example.com')
  mailWorks = false
  assert.equal((await call('POST', '/admin/enter', {}, third.cookie)).status, 200)
  assert.equal((await get(admin, '/admin/health')).letters.failed, 1)

  // After half an hour only looking is left; after an hour without a request nothing is.
  clock += FRESH_MS + 1
  for (const r of adminRoutes.filter((x) => !['get'].includes(x.method) && x.path !== '/admin/accounts/find')) {
    assert.deepEqual([(await adminCall(r, admin.cookie)).status, (await adminCall(r, admin.cookie)).body.error.code], [403, 'confirmation_required'], r.path)
  }
  assert.equal((await call('GET', `/admin/deaths/${randomUUID()}/document`, undefined, admin.cookie)).body.error.code, 'confirmation_required')
  assert.equal((await call('GET', '/admin/health', undefined, admin.cookie)).status, 200)
  clock += IDLE_MS + 1
  for (const r of adminRoutes.filter((x) => x.method === 'get' && !x.path.endsWith('/document'))) assert.equal((await adminCall(r, admin.cookie)).body.error.code, 'panel_closed', r.path)
  assert.equal((await call('POST', '/admin/enter', {}, admin.cookie)).body.error.code, 'confirmation_required')
  // Whoever loses the role loses the panel at once.
  await db.sessions.updateMany({}, { $set: { confirmed_at: new Date(clock) } })
  await call('POST', '/admin/enter', {}, checker.cookie)
  await call('POST', '/admin/enter', {}, admin.cookie)
  assert.equal((await call('PUT', `/admin/accounts/${checker.id}/role`, { role: 'participant', reason: 'Больше не проверяет' }, admin.cookie)).status, 200)
  assert.equal((await call('GET', '/admin/health', undefined, checker.cookie)).body.error.code, 'staff_only')
  // There is a limit of its own.
  await db.limits.deleteMany({})
  const many = await Promise.all(Array.from({ length: 130 }, () => call('POST', '/admin/invites', {}, admin.cookie)))
  assert.ok(many.some((r) => r.status === 429))
})

test('the panel is blind: no name, title, word, or key ever comes out of it', async () => {
  for (const file of ['admin', 'panel', 'tally']) {
    const source = readFileSync(join(import.meta.dirname, `../server/${file}.ts`), 'utf8')
    assert.ok(!/from '\.\/(vault|memories|assistant|listening|export|reading|legacy|about|people|collections)\.ts'|masterKey|wrapped_key|storage\.(read|write)/.test(source), `${file}.ts`)
  }
  assert.ok(!adminRoutes.some((r) => /impersonat|sign-in|export|memor/.test(r.path)))

  const { mary, peter } = await family()
  const story = await tell(mary.cookie)
  await call('PATCH', `/memories/${story.memory}`, { version: story.saved.version, title: 'Бабушкин сад' }, mary.cookie)
  await allow(mary.cookie, story.memory)
  await work()
  await call('PUT', `/memories/${story.memory}/donations`, { science: true, ai_training: true, version: AGREEMENT_VERSION }, mary.cookie)
  await ask(peter, mary, 'Каким был прадедушка?')
  await call('PUT', '/me/about', { shown: true, items: [{ kind: 'born', text: 'Елатьма', when: '1948' }] }, mary.cookie)
  await call('POST', '/collections', { title: 'Внукам', memory: story.memory }, mary.cookie)
  await call('PUT', '/me/legacy', { mode: 'archive_all', collections: [], keepers: [{ person: peter.id }], letter: 'Берегите яблоню', donations: false }, mary.cookie)
  await call('POST', `/keeping/${mary.id}`, {}, peter.cookie)
  await call('POST', `/keeping/${mary.id}/death`, {}, peter.cookie)
  await sendPaper(peter.cookie, mary.id)
  await db.jobs.insertOne({ _id: randomUUID(), memory_id: story.memory, owner_id: mary.id, kind: 'listen', media_id: story.upload, ticket: 'secret-ticket', attempts: 3, error: 'ENOENT', run_at: new Date(clock), locked_until: null })
  await countUse(services, undefined, mary.id, { sent: services.config.dayBytes, dropped: services.config.dayBytes })
  const admin = await crew('admin@example.com', 'admin')
  const hashes = [...(await db.sessions.find().toArray()).map((x) => x.token_hash), ...(await db.memories.find().toArray()).map((x) => x.wrapped_key)]

  // While the panel is being looked at, neither the main key nor a file can be touched.
  const [key, read] = [services.config.masterKey, services.storage.read]
  const touched: string[] = []
  Object.defineProperty(services.config, 'masterKey', { configurable: true, get: () => { touched.push('key'); return key } })
  services.storage.read = (...a) => { touched.push('file'); return read(...a) }
  try {
    const replies = [
      ...(await Promise.all(adminRoutes.filter((r) => r.method === 'get' && !r.path.includes(':id')).map((r) => adminCall(r, admin.cookie)))),
      await call('POST', '/admin/accounts/find', { email: 'mary@example.com' }, admin.cookie), await call('POST', '/admin/accounts/find', { id: mary.id }, admin.cookie),
      await call('PUT', `/admin/accounts/${mary.id}/quota`, { quota_bytes: 5e9, reason: 'Тестовая семья' }, admin.cookie),
      await call('GET', '/admin/journal', undefined, admin.cookie),
    ]
    assert.deepEqual(replies.map((r) => r.status), replies.map(() => 200))
    const all = JSON.stringify(replies.map((r) => r.body))
    for (const secret of ['Бабушкин', 'Сосновка', 'Иван Петрович', 'прадедушка', 'Елатьма', 'Внукам', 'яблоню', 'Мария', 'Пётр', 'example.com', 'secret-ticket', 'wrapped', 'sealed', 'hash', story.memory, story.upload, peter.id, ...hashes]) assert.ok(!all.includes(secret), secret)
    assert.deepEqual(touched, [])
    const [found] = replies.filter((r) => r.body.account)
    assert.deepEqual(Object.keys(found!.body.account).sort(), ['blocked', 'created_at', 'death_status', 'fair_use', 'id', 'paused', 'quota_bytes', 'role', 'second_copy', 'stories', 'tester', 'used_bytes'])
  } finally {
    Object.defineProperty(services.config, 'masterKey', { configurable: true, writable: true, value: key })
    services.storage.read = read
  }
  assert.equal((await listen(admin.cookie, story)).status, 404, 'an operator hears no more than a stranger')
  // Only whole addresses and whole ids: there is nothing to look through.
  for (const part of [{ email: 'mary' }, { email: 'm@example.com' }, { id: mary.id.slice(0, 8) }, {}, { email: 'mary@example.com', id: mary.id }]) assert.ok([400, 404].includes((await call('POST', '/admin/accounts/find', part, admin.cookie)).status))
})

test('what the operator does to an account needs a reason and stands in both logs', async () => {
  const mary = await named('mary@example.com', 'Мария')
  const admin = await crew('admin@example.com', 'admin')
  const other = await crew('other@example.com', 'admin')
  const put = (what: string, body: object, who = mary.id) => call('PUT', `/admin/accounts/${who}/${what}`, body, admin.cookie)
  for (const [what, body] of [['quota', { quota_bytes: 1 }], ['pause', { paused: true }], ['block', { blocked: true }], ['role', { role: 'moderator' }]] as const) {
    for (const why of [{}, { reason: '' }, { reason: '  a ' }]) assert.equal((await put(what, { ...body, ...why })).status, 400, what)
  }
  assert.equal(await db.events.countDocuments({ chain: userChain(mary.id), 'actor.kind': 'admin' }), 0)
  assert.equal((await put('role', { role: 'admin', reason: 'Повысить' })).status, 400, 'an operator is not made on a page')
  for (const who of [admin.id, other.id]) for (const [what, body] of [['block', { blocked: true }], ['role', { role: 'participant' }]] as const) assert.equal((await put(what, { ...body, reason: 'Проверка' }, who)).status, 404)

  // More space.
  assert.equal((await put('quota', { quota_bytes: 5 * 1024 ** 3, reason: 'Тестовая семья' })).body.account.quota_bytes, 5 * 1024 ** 3)
  // The words wait, the voice does not.
  const reason = 'Очень много записей подряд'
  assert.equal((await put('pause', { paused: true, reason })).body.account.paused, true)
  const story = await tell(mary.cookie)
  await allow(mary.cookie, story.memory)
  assert.equal((await work()).got.sound.length, 0)
  assert.equal((await db.jobs.findOne({ kind: 'listen' }))!.held, true)
  assert.equal((await put('pause', { paused: false, reason: 'Всё в порядке' })).body.account.paused, false)
  assert.equal((await work()).got.sound.length, 1)
  // Paused while a recording already waits.
  const next = await tell(mary.cookie)
  await allow(mary.cookie, next.memory)
  await put('pause', { paused: true, reason })
  assert.equal((await work()).got.sound.length, 0)
  await put('pause', { paused: false, reason })

  // A blocked person tells nothing and hears nothing here, but may take everything away, say that they are alive, and leave.
  assert.equal((await put('block', { blocked: true, reason: 'Рассылка рекламы' })).body.account.blocked, true)
  assert.equal((await get(mary, '/me')).user.features.blocked, true)
  for (const [method, path] of [['GET', '/memories'], ['POST', '/memories'], ['GET', '/people'], ['POST', '/invites'], ['PATCH', '/me']]) assert.equal((await call(method!, path!, method === 'GET' ? undefined : {}, mary.cookie)).body.error.code, 'account_blocked')
  const taken = await fetch(`${base}/me/export`, { headers: { Cookie: mary.cookie } })
  assert.equal(taken.status, 200)
  const archive = unzip(Buffer.from(await taken.arrayBuffer()))
  assert.ok([...archive.values()].some((f) => f.equals(story.whole)))
  assert.equal((await call('POST', '/me/alive', {}, mary.cookie)).status, 200)
  assert.equal((await signIn('mary@example.com')).body.is_new, false)
  assert.equal((await put('block', { blocked: false, reason: 'Ошибка' })).body.account.blocked, false)
  assert.equal((await get(mary, '/memories')).items.length, 2)
  await put('role', { role: 'moderator', reason: 'Помогает проверять' })

  // The same lines, with the same reasons, for the staff and for the person.
  const lines = async (chain: string) => (await db.events.find({ chain, 'actor.kind': 'admin', 'subject.id': mary.id }).sort({ seq: 1 }).toArray()).map((e) => [e.type, e.data.reason])
  const expected = [['QuotaChanged', 'Тестовая семья'], ['ListeningPaused', reason], ['ListeningResumed', 'Всё в порядке'], ['ListeningPaused', reason], ['ListeningResumed', reason], ['AccountBlocked', 'Рассылка рекламы'], ['AccountUnblocked', 'Ошибка'], ['RoleChanged', 'Помогает проверять']]
  assert.deepEqual(await lines(STAFF), expected)
  assert.deepEqual(await lines(userChain(mary.id)), expected)
  const seen = (await get(mary, '/me/events?limit=100')).items.filter((e: any) => e.actor === 'admin')
  assert.deepEqual([seen.length, seen[0].data.reason, JSON.stringify(seen).includes(admin.id)], [8, 'Помогает проверять', false])

  // The log of the staff cannot be changed quietly.
  const journal = await get(admin, '/admin/journal')
  assert.deepEqual([journal.damaged_at, journal.items[0].type, journal.items[0].user_id, journal.items[0].mine, journal.items[0].data.reason], [null, 'RoleChanged', mary.id, true, 'Помогает проверять'])
  assert.ok(!routes.some((r) => /journal/.test(r.path) && r.method !== 'get'))
  assert.equal(await findDamage(db, userChain(mary.id)), null)
  const line = journal.items.find((e: any) => e.type === 'AccountBlocked').seq
  await db.events.updateOne({ chain: STAFF, seq: line }, { $set: { 'data.reason': 'Другое' } })
  assert.equal((await get(admin, '/admin/journal')).damaged_at, line)
})

test('an invitation from the project lets in one person, and can be taken back', async () => {
  const admin = await crew('admin@example.com', 'admin')
  services.config.registration = 'invited'
  try {
    const issue = async (note: string) => { const r = await call('POST', '/admin/invites', { note }, admin.cookie); return { ...r.body, token: r.body.link?.split('/#invite=')[1] } }
    assert.equal((await call('POST', '/admin/invites', {}, admin.cookie)).status, 400, 'a note is needed')
    const first = await issue('тестовая семья №4')
    assert.ok(!JSON.stringify(await db.issued.find().toArray()).includes(first.token))
    assert.deepEqual((await call('POST', '/invites/look', { token: first.token })).body, { name: '', state: 'open' })
    const guest = await call('POST', '/auth/start', { language: 'ru', invite: first.token })
    assert.equal(guest.status, 200)
    assert.equal((await call('POST', '/auth/start', { language: 'ru', invite: first.token })).status, 403)
    clock += 1000
    const second = await issue('соседка')
    assert.deepEqual(second.items.map((x: any) => [x.note, x.state]), [['соседка', 'waiting'], ['тестовая семья №4', 'used']])
    assert.ok(!JSON.stringify(second.items).includes(guest.body.user.id), 'who came with it is not said')
    // Taken back.
    assert.equal((await call('DELETE', `/admin/invites/${second.items[0].id}`, {}, admin.cookie)).status, 400)
    assert.equal((await call('DELETE', `/admin/invites/${second.items[0].id}`, { reason: 'Передумали' }, admin.cookie)).body.items[0].state, 'revoked')
    assert.equal((await call('POST', '/auth/start', { language: 'ru', invite: second.token })).status, 403)
    assert.equal((await call('DELETE', `/admin/invites/${second.items[1].id}`, { reason: 'Поздно' }, admin.cookie)).body.error.code, 'invite_used')
    // Whoever only looked in may come back with it.
    await call('DELETE', '/me', {}, guest.cookie)
    assert.equal((await get(admin, '/admin/invites')).items[1].state, 'waiting')
    clock += 15 * 24 * 3_600_000
    await db.sessions.updateMany({}, { $set: { confirmed_at: new Date(clock) } })
    await call('POST', '/admin/enter', {}, admin.cookie)
    assert.equal((await get(admin, '/admin/invites')).items[1].state, 'expired')
    for (const chain of [STAFF, userChain(admin.id)]) assert.equal(await db.events.countDocuments({ chain, type: /^Invite(Issued|Revoked)$/ }), 3)
  } finally { services.config.registration = 'open' }
})

test('the operator sees how the server is doing: in numbers, and in one word for each failure', async () => {
  const { mary, peter } = await family()
  const [story, second] = [await tell(mary.cookie), await tell(mary.cookie)]
  await allow(mary.cookie, story.memory)
  for (let i = 0; i < 3; i++) { await work(helpers({ fail: true })); clock += 5 * 60_000 }
  await db.media.updateOne({ _id: second.upload }, { $set: { listening_tries: 3, listening_error: 'FFMPEG_1' }, $push: { copies: { provider: 'cloud', path: 'x', checked_at: new Date(clock), ok: false } } })
  await db.erasures.insertMany([{ _id: 'memories/a' }, { _id: 'memories/b', here: true }])
  const admin = await crew('admin@example.com', 'admin')
  let page = await get(admin, '/admin/health')
  assert.ok(page.disk.free > 0 && page.disk.total > page.disk.free && page.database_bytes > 0)
  assert.equal(page.files_bytes, story.whole.length + second.whole.length)
  assert.deepEqual([page.second_copy.copied, page.second_copy.waiting, page.second_copy.damaged, page.second_copy.checked_at, page.erasures], [1, 1, 1, null, { here: 1, cloud: 1 }])
  // A greeting is a recording as well.
  await db.abouts.insertOne({ _id: 'x', shown: false, wrapped_key: '', sealed: '', greeting: { mime: 'audio/webm', size: 5, duration_ms: 900, sha256: '', copies: { cloud: { checked_at: new Date(clock), ok: false } } }, updated_at: new Date(clock) })
  const { second_copy, files_bytes } = await get(admin, '/admin/health')
  assert.deepEqual([second_copy.copied, second_copy.waiting, second_copy.damaged, files_bytes - page.files_bytes], [2, 1, 2, 5])
  assert.equal(page.work.failed, 2)
  assert.deepEqual(page.failures.map((f: any) => [f.kind, f.attempts, Object.keys(f).length]), [['listen', 3, 5], ['copy', 3, 5]])
  assert.ok(page.failures.every((f: any) => /^[\w-]{1,40}$/.test(f.error)))
  // Repeating is written down too.
  for (const f of page.failures) assert.equal((await call('POST', `/admin/work/${f.id}/repeat`, { reason: 'Повтор после сбоя' }, admin.cookie)).status, 200)
  assert.equal((await call('POST', `/admin/work/${page.failures[0].id}/repeat`, { reason: 'Повтор после сбоя' }, admin.cookie)).status, 404, 'what is fine already is left alone')
  await work()
  page = await get(admin, '/admin/health')
  assert.deepEqual([page.work.failed, page.failures, page.work.done.find((x: any) => x.kind === 'listen').count], [0, [], 1])
  for (const chain of [STAFF, userChain(mary.id)]) assert.equal(await db.events.countDocuments({ chain, type: 'WorkRepeated' }), 2)
  const free = services.config.minFreeBytes
  services.config.minFreeBytes = Number.MAX_SAFE_INTEGER
  try { assert.equal((await get(admin, '/admin/health')).disk.state, 'stopped') } finally { services.config.minFreeBytes = free }

  // The numbers about people name nobody.
  await call('PUT', `/memories/${story.memory}/donations`, { science: true, ai_training: false, version: AGREEMENT_VERSION }, mary.cookie)
  await ask(peter, mary)
  await db.sessions.updateMany({}, { $set: { confirmed_at: new Date(clock) } })
  await fetch(`${base}/me/export`, { headers: { Cookie: mary.cookie } }).then((r) => r.arrayBuffer())
  const leaving = await call('POST', '/auth/start', { language: 'ru' })
  let numbers = await get(admin, '/admin/statistics')
  assert.deepEqual(numbers.people.ways, { email: 3, only_card: 1 })
  assert.equal(numbers.people.total, 4)
  await call('DELETE', '/me', {}, leaving.cookie)
  numbers = await get(admin, '/admin/statistics')
  assert.deepEqual([numbers.people.total, numbers.people.new_7, numbers.people.active_7, numbers.people.removed, numbers.people.terms], [3, 3, 3, 1, [{ version: TERMS_VERSION, people: 3 }]])
  const bytes = story.whole.length + second.whole.length
  assert.deepEqual([numbers.volume.stories, numbers.volume.voice_ms, numbers.volume.bytes, numbers.volume.p95_bytes, numbers.volume.grown_7, numbers.volume.languages], [2, 24_000, bytes, bytes, bytes, [{ language: 'ru', stories: 2, voice_ms: 24_000 }]])
  assert.deepEqual(numbers.family, { bonds: 1, questions: 1, answered: 0, circles: 0, keepers: 0, exports: 1 })
  assert.deepEqual(numbers.corpus, { science: [{ language: 'ru', version: AGREEMENT_VERSION, stories: 1, voice_ms: 12_000 }], ai_training: [] })

  // Whoever takes the texts and deletes the voices is seen by number only.
  assert.deepEqual((await get(admin, '/admin/signals')).people, [])
  await countUse(services, undefined, mary.id, { sent: 200 * 1024 ** 2, dropped: 180 * 1024 ** 2 })
  assert.deepEqual((await get(admin, '/admin/signals')).people.map((x: any) => [x.user_id, x.full_days]), [[mary.id, 0]])
  await Promise.all(Array.from({ length: 11 }, () => call('POST', '/auth/start', { language: 'ru' })))
  assert.ok((await get(admin, '/admin/signals')).refused.some((x: any) => x.what === 'start-address'))
})

test('those who check documents learn about a report in their own account, and about nobody\'s name', async () => {
  const { mary, peter } = await keepers()
  const [admin, checker] = [await crew('admin@example.com', 'admin'), await crew('checker@example.com', 'moderator')]
  await db.users.updateOne({ _id: peter.id }, { $set: { role: 'moderator' } })
  await device(checker, 'checker')
  await call('POST', `/keeping/${mary.id}/death`, {}, peter.cookie)
  await soon(() => knocks.some((k) => k.endsWith('checker')))
  assert.ok(knocks.some((k) => k.endsWith('checker')))
  const reports = async (who: Someone) => (await newsFor(who)).filter((n) => n.kind === 'report')
  for (const who of [admin, checker]) {
    const [n] = await reports(who)
    assert.ok(n && !/Мария|Пётр/.test(n.text))
  }
  assert.deepEqual([(await reports(peter)).length, (await reports(mary)).length], [0, 0], 'the keeper and the person themselves do not check it')
  await call('POST', '/news/seen', { ids: (await reports(admin)).map((n) => n.id) }, admin.cookie)
  assert.deepEqual([(await reports(admin)).length, (await reports(checker)).length], [0, 1])
  await call('POST', '/me/alive', {}, mary.cookie)
  assert.equal((await reports(checker)).length, 0, 'the person is well, so it is no longer news')
})

// ---- Before the launch: nobody passes, nothing stays, and the log says nothing about people

/** Words that belong to Mary alone. They are looked for in every answer, in the log, and in what is left after her. */
const HERS = /Мария|mary@|Сосновка|Касимов|Елатьма|Рыбак|Наш дом|Сад у реки|Иван Петрович|самовар/i
/** An archive with something in every corner. */
async function fullLife() {
  const { mary, peter } = await family()
  const story = await tell(mary.cookie)
  await call('PATCH', `/memories/${story.memory}`, { version: 1, title: 'Сад у реки', description: 'Про самовар', themes: ['Самовар'] }, mary.cookie)
  await allow(mary.cookie, story.memory)
  await work()
  const gone = await tell(mary.cookie, [Buffer.from('gone')])
  await call('DELETE', `/memories/${gone.memory}`, {}, mary.cookie)
  const open = await startStory(mary.cookie)
  await sendPart(mary.cookie, open.upload, 1, Buffer.from('half'))
  const collection = (await call('POST', '/collections', { title: 'Наш дом', memory: story.memory }, mary.cookie)).body.id as string
  const circle = (await call('POST', '/circles', { title: 'Наш дом летом', people: [peter.id] }, mary.cookie)).body.id as string
  await replyIn(mary, circle)
  const question = (await askAloud(mary, peter, Buffer.from('aloud'))).body
  const asked = (await db.asks.findOne({ from: mary.id }))!._id
  assert.ok(question)
  const note = (await sayNote(mary, `kind=memory&of=${story.memory}`)).body.note?.id ?? (await db.notes.findOne({ owner_id: mary.id }))!._id
  const topic = (await call('POST', '/talk/topics', { topic: 'Елатьма' }, mary.cookie)).body.id as string
  await call('POST', '/readings', { memories: [story.memory] }, mary.cookie)
  const reading = (await get(mary, '/readings')).links[0].id as string
  await connect(mary.cookie, { memories: [story.memory], fresh: true })
  const agent = (await db.agents.findOne({ user_id: mary.id }))!._id
  await call('PUT', '/me/about', { shown: false, items: [{ kind: 'born', text: 'Елатьма', when: '1948' }] }, mary.cookie)
  await call('PUT', '/me/tree', { items: [{ id: 'r1', role: 'grandparent', label: '', name: 'Матвей', years: '', note: 'Рыбак', person_id: null }] }, mary.cookie)
  const treeLink = (await call('POST', '/me/tree/links', { days: 7, hide_notes: false }, mary.cookie)).body.id as string
  const sound = Buffer.from('greeting')
  await fetch(`${base}/me/about/greeting?duration_ms=4200`, { method: 'POST', body: new Uint8Array(sound), headers: { Origin: ORIGIN, Cookie: mary.cookie, 'Content-Type': 'audio/webm', 'X-Part-SHA256': sha(sound) } })
  const photoBytes = Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a, 0, 0, 0, 0, 0, 0, 0, 0])
  const photoRes = await fetch(`${base}/me/about/photos?caption=${encodeURIComponent('Наш дом')}`, { method: 'POST', body: new Uint8Array(photoBytes), headers: { Origin: ORIGIN, Cookie: mary.cookie, 'Content-Type': 'image/png', 'X-Part-SHA256': sha(photoBytes) } })
  const photo = ((await photoRes.json()) as { photo: { id: string } }).photo.id
  await call('PUT', `/people/${peter.id}/note`, { note: 'Рыбак из Касимова' }, mary.cookie)
  await call('PUT', '/me/legacy', { version: 0, main: { person_id: peter.id, name: '', contact: '' }, second: null, mode: 'archive_all', collections: [], letter: 'Береги самовар', donations: false }, mary.cookie)
  await device(mary, 'mary-phone')
  const session = (await db.sessions.findOne({ user_id: mary.id }))!._id
  return { mary, peter, story, ids: { memories: story.memory, uploads: open.upload, media: story.upload, collections: collection, circles: circle, asks: asked, notes: note, 'talk/topics': topic, readings: reading, agents: agent, 'auth/sessions': session, 'me/tree/links': treeLink, photo } as Record<string, string> }
}
/** Everything that is kept, without what counts attempts and remembers that a session is alive. */
async function whole() {
  const all: string[] = []
  for await (const { name, doc } of db.everything(['limits', 'counters', 'sessions', 'uses'])) all.push(`${name} ${JSON.stringify(doc)}`)
  return all
}

test('the space of a person is counted from what really lies here, and comes back in full', async () => {
  const { mary, peter, story } = await fullLife()
  const photo = Buffer.concat([Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]), Buffer.alloc(50)])
  assert.equal((await fetch(`${base}/memories/${story.memory}/photos`, { method: 'POST', body: new Uint8Array(photo), headers: { Origin: ORIGIN, Cookie: mary.cookie, 'Content-Type': 'image/png', 'X-Part-SHA256': sha(photo) } })).status, 200)
  const used = await usedBytes(mary.cookie)
  assert.ok(used > story.whole.length)
  assert.equal(await recount(db), 0, 'everything was counted as it came')
  // As it was before voices of questions, greetings and dictations were counted.
  await db.users.updateOne({ _id: mary.id }, { $set: { used_bytes: story.whole.length } })
  await db.users.updateOne({ _id: peter.id }, { $inc: { used_bytes: 77 } })
  assert.deepEqual([await recount(db), await recount(db)], [2, 0])
  assert.equal(await usedBytes(mary.cookie), used)
  // Nothing is given back twice, whatever is deleted.
  await call('DELETE', '/me/about/greeting', {}, mary.cookie)
  await call('DELETE', `/people/${peter.id}`, {}, mary.cookie)
  await call('DELETE', `/memories/${story.memory}`, {}, mary.cookie)
  clock += 15 * 24 * 3_600_000
  await tidyUp(services)
  assert.equal(await recount(db), 0)
  assert.ok((await db.users.findOne({ _id: mary.id }))!.used_bytes < used)
})

test('nobody opens or changes what belongs to another, at any address', async () => {
  const { mary, peter, ids } = await fullLife()
  const stranger = await named('x@example.com', 'Чужой')
  /** What a request needs to be understood, so that it is refused for the right reason. */
  const bodies: Record<string, unknown> = {
    'put /agents/:id': { memories: [], fresh: false }, 'put /memories/:id/talk': { on: true }, 'put /memories/:id/language': { language: 'en' }, 'put /memories/:id/consents': { assistant: true },
    'put /memories/:id/donations': { science: true, ai_training: true, version: AGREEMENT_VERSION }, 'post /memories/:id/assistant/skip': { question_id: randomUUID() }, 'post /memories/:id/confirm': { facts: [] },
    'put /memories/:id/transcript': { media_id: ids.media, version: 1, texts: [] }, 'patch /circles/:id': { title: 'Чужое' }, 'put /circles/:id/newcomers/:person': { open: true },
    'post /circles/:id/asks': { to: mary.id, text: 'Что было потом?' }, 'patch /collections/:id': { title: 'Чужое' }, 'patch /memories/:id': { version: 1, title: 'Чужое' },
    'post /memories/:id/branches': { media: ids.media, client_id: randomUUID() }, 'post /memories/:id/uploads': { kind: 'audio', mime: 'audio/webm', client_id: randomUUID() }, 'post /uploads/:id/complete': { parts: 1, duration_ms: 3000 }, 'put /memories/:id/sign': { sign: 'heart' }, 'put /people/:person/note': { note: 'Чужое' },
  }
  /** These agree to forget what is not there and tell nothing: the answer is the same for a made-up number. */
  const silent = ['delete /readings/:id', 'delete /asks/:id', 'delete /auth/sessions/:id', 'delete /friends/requests/:person', 'delete /agents/:id', 'delete /people/:person', 'delete /keeping/:person', 'delete /me/tree/links/:id']
  const sound = Buffer.from('not hers')
  const own = routes.filter((r) => r.who !== 'anyone' && /:(id|person)/.test(r.path) && !r.path.startsWith('/admin') && !r.path.startsWith('/agents/requests'))
  assert.ok(own.length > 60)
  const before = await whole()
  const wrong: string[] = []
  const attempt = async (who: Someone, r: (typeof own)[number]) => {
    const name = `${r.method} ${r.path}`
    const [, kind] = r.path.match(/^\/(.+?)\/:/)!
    const path = r.path.replace(':id', ids[kind!] ?? 'missing').replace(':person', mary.id).replace(':memory', ids.memories!).replace(':media', ids.media!).replace(':photo', ids.photo!).replace(':n', '2')
    assert.ok(!path.includes('missing'), `Say what belongs to Mary at ${name}`)
    const raw = /\/voice$|\/parts\/|\/document$/.test(r.path) && r.method !== 'get'
    const reply = await fetch(`${base}${path}${r.path.endsWith('asks/voice') ? `?to=${mary.id}&duration_ms=3000` : ''}`, {
      method: r.method.toUpperCase(), headers: { Origin: ORIGIN, Cookie: who.cookie, ...(raw ? { 'Content-Type': r.path.endsWith('document') ? 'application/pdf' : 'audio/webm', 'X-Part-SHA256': sha(sound) } : r.method === 'get' ? {} : { 'Content-Type': 'application/json' }) },
      ...(r.method === 'get' ? {} : { body: raw ? new Uint8Array(sound) : JSON.stringify(bodies[name] ?? {}) }),
    })
    const text = await reply.text()
    if (!(reply.status === 404 || (silent.includes(name) && reply.status === 200)) || HERS.test(text)) wrong.push(`${name}: ${reply.status} ${text.slice(0, 160)}`)
  }
  for (const r of own) await attempt(stranger, r)
  assert.equal(wrong.join('\n'), '', 'a stranger')
  // Being close opens nothing by itself.
  for (const r of own.filter((r) => /^\/(memories|uploads|collections|notes|agents|talk|readings|auth)\//.test(r.path))) await attempt(peter, r)
  assert.equal(wrong.join('\n'), '', 'someone close')
  // Lists without a number in the address know only their own owner.
  for (const r of routes.filter((r) => r.who === 'member' && r.method === 'get' && !r.path.includes(':') && !r.path.startsWith('/admin'))) {
    const text = await (await fetch(base + r.path, { headers: { Cookie: stranger.cookie } })).text()
    if (HERS.test(text) || Object.values(ids).some((id) => text.includes(id)) || text.includes(mary.id)) wrong.push(`${r.path}: ${text.slice(0, 160)}`)
  }
  assert.deepEqual(wrong, [])
  // The card for making friends is drawn for the visitor when they look at it, and it is their own.
  const now = (await whole()).filter((x) => !x.startsWith(`friend_cards {"_id":"${stranger.id}"`))
  assert.deepEqual([now.filter((x) => !before.includes(x)), before.filter((x) => !now.includes(x))], [[], []], 'nothing has changed')
})

test('after an account is deleted there is nothing of it in the database, in the storage, or among the keys', async () => {
  const { mary, peter, ids } = await fullLife()
  const his = await tell(peter.cookie)
  assert.ok((await whole()).some((x) => x.includes(mary.id)))
  assert.equal((await call('DELETE', '/me', {}, mary.cookie)).status, 200)
  await removeErasedFiles(services)
  await tidyUp(services)
  const left: string[] = []
  for await (const { name, doc } of db.everything([])) {
    const text = JSON.stringify(doc)
    // The others go on remembering together under the same title, and nothing in it says who began.
    if (name === 'circles' && !text.includes(mary.id)) continue
    // Nobody may rewrite the log of another person. The number of the one who left leads nowhere any more.
    if (name === 'events' && (doc as { chain: string }).chain === `user:${peter.id}` && !HERS.test(text)) continue
    if (HERS.test(text) || [mary.id, ...Object.values(ids)].some((id) => text.includes(id))) left.push(`${name} ${text.slice(0, 300)}`)
  }
  assert.deepEqual(left, [])
  assert.ok((await listen(peter.cookie, his)).bytes.equals(his.whole))
  assert.equal(allFiles().length, 1, 'only the recording of Peter')
})

test('the technical log holds no words, names, addresses, or numbers of people', async () => {
  const said: string[] = []
  const kept = { log: console.log, error: console.error }
  console.log = (...x: unknown[]) => { said.push(x.map(String).join(' ')) }
  console.error = console.log
  services.config.production = true
  try {
    const { mary, peter, story, ids } = await fullLife()
    // A model that answers with a piece of the story instead of what it was asked for.
    const lost = helpers({ said: ['Мой отец Иван Петрович ставил самовар'] })
    lost.mind.answer = async () => JSON.parse('Мой отец Иван Петрович ставил самовар')
    await call('PUT', `/memories/${story.memory}/language`, { language: 'en' }, mary.cookie)
    for (let i = 0; i < 4; i++) { await work(lost); clock += 10 * 60_000 }
    assert.ok(said.some((x) => /could not finish "think".*SyntaxError/.test(x)), 'the failure itself is seen')
    // A failure of our own that nobody foresaw.
    const find = db.collections.find
    db.collections.find = (() => { throw new SyntaxError('Unexpected "самовар"') }) as never
    assert.equal((await call('GET', '/collections', undefined, mary.cookie)).status, 500)
    db.collections.find = find
    await call('GET', `/memories/${story.memory}?word=самовар`, undefined, peter.cookie)
    const text = said.join('\n')
    assert.ok(text.includes('"path":"/memories/:id"') && /\n\s+at /.test(text))
    assert.doesNotMatch(text, HERS)
    for (const id of [mary.id, peter.id, ...Object.values(ids)]) assert.ok(!text.includes(id), id)
    assert.doesNotMatch(text, /@example|127\.0\.0\.1:\d+\/|session=/)
  } finally {
    Object.assign(console, kept)
    services.config.production = false
  }
  // The database quotes the address that is already taken.
  const refused = await db.users.insertOne({ _id: 'one', email: 'mary@example.com' } as never).then(() => null, (e: unknown) => e)
  assert.match(String(refused), /mary@/)
  assert.match(mishap(refused, true), /^MongoServerError 11000\n\s+at /)
  assert.doesNotMatch(mishap(refused, true), /mary@/)
  assert.equal(mishap(new Error('Resend answered 500')), 'Resend answered 500')
})

test('in an emergency all doors are closed at once, and nobody loses their stories', async () => {
  const { mary, peter, story } = await fullLife()
  const [only] = [await call('POST', '/auth/start', { language: 'ru' })]
  const { access } = await connect(mary.cookie, { memories: [story.memory], fresh: false })
  const told = (await db.memories.countDocuments()) + (await db.media.countDocuments())
  const done = await closeDoors(services)
  // One link for a chat and one to the family tree.
  assert.deepEqual([done.people, done.stayed, done.links], [2, 1, 2])
  assert.deepEqual([await db.readings.countDocuments(), await db.treeLinks.countDocuments()], [0, 0])
  for (const who of [mary, peter]) assert.equal((await call('GET', '/me', undefined, who.cookie)).status, 401)
  assert.equal((await call('GET', '/me', undefined, only.cookie)).status, 200, 'this person would never come back')
  assert.equal((await mcp(access, 'tools/list')).status, 401)
  assert.equal(await db.devices.countDocuments(), 0)
  const again = await signIn('mary@example.com')
  assert.equal(again.body.user.id, mary.id)
  assert.ok((await listen(again.cookie, story)).bytes.equals(story.whole))
  assert.equal((await db.memories.countDocuments()) + (await db.media.countDocuments()), told)
  assert.ok((await get(again as never, '/me/events')).items.some((e: any) => e.type === 'EveryoneSignedOut'))
})

test('a letter to everybody comes once, by post and in the application, each in their own language', async () => {
  const { mary, peter } = await family()
  await call('PATCH', '/me', { version: (await get(mary, '/me')).user.version, language: 'ru' }, mary.cookie)
  const start = await call('POST', '/auth/start', { language: 'ru' })
  const file = 'Важное\r\n\r\nПервая строка.\r\nВторая.\r\n---\r\nImportant\r\n\r\nThe first line.\r\n'
  for (const bad of ['Важное\n\nТекст', file.replace('Первая', '[дата]')]) assert.throws(() => readNotice(bad))
  const notice = readNotice(file)
  letters = []
  mailWorks = false
  assert.deepEqual(await tellEveryone(services, services.mailer, notice, 0), { people: 3, letters: 0, failed: 2 })
  mailWorks = true
  assert.deepEqual(await tellEveryone(services, services.mailer, notice, 0), { people: 3, letters: 2, failed: 0 })
  assert.deepEqual(await tellEveryone(services, services.mailer, notice, 0), { people: 3, letters: 0, failed: 0 })
  assert.deepEqual(letters.map((l) => [l.to, l.subject]).sort(), [['mary@example.com', 'Важное'], ['peter@example.com', 'Important']])
  assert.deepEqual([(await newsFor(mary))[0]!.text, (await newsFor(peter)).filter((n) => n.kind === 'notice').length, (await newsFor(start))[0]!.kind], ['Важное\n\nПервая строка.\nВторая.', 1, 'notice'])
})

test('the words for the keeper can be spoken, but only by the owner who has just confirmed it', async () => {
  const { mary, peter } = await family()
  const wishes = { mode: 'archive_all', collections: [], keepers: [{ person: peter.id }], letter: 'Береги сад.', donations: true }
  assert.equal((await call('PUT', '/me/legacy', wishes, mary.cookie)).status, 200)
  clock += 11 * 60_000
  assert.equal((await sayNote(mary, 'kind=legacy')).body.error.code, 'confirmation_required')
  await call('POST', '/auth/code', { email: 'mary@example.com', language: 'en' })
  await call('POST', '/auth/confirm', { code: lastCode() }, mary.cookie)
  const { note } = (await sayNote(mary, 'kind=legacy')).body
  await work(helpers({ said: ['И самовар тоже.'] }))
  const now = await get(mary, '/me/legacy')
  assert.deepEqual([now.letter, now.mode, now.donations, now.keepers.map((k: any) => [k.person, k.answer])], ['Береги сад. И самовар тоже.', 'archive_all', true, [[peter.id, 'waiting']]])
  assert.equal((await get(mary, '/notes?kind=legacy')).items[0].state, 'written')
  // The keeper learns nothing of it, neither the words nor the voice.
  assert.deepEqual((await get(peter, '/notes?kind=legacy')).items, [])
  assert.equal((await call('GET', `/notes/${note.id}/voice`, undefined, peter.cookie)).status, 404)
  await call('PUT', `/notes/${note.id}/keep`, {}, mary.cookie)
  assert.equal((await get(mary, '/notes?kind=legacy')).items[0].state, 'kept')
  // Without any wishes yet the spoken words are simply the first of them.
  await db.sessions.updateMany({ user_id: peter.id }, { $set: { confirmed_at: new Date(clock) } })
  await sayNote(peter, 'kind=legacy')
  await work(helpers({ said: ['Всё сохранить.'] }))
  assert.deepEqual([(await get(peter, '/me/legacy')).letter, (await get(peter, '/me/legacy')).mode], ['Всё сохранить.', null])
})

test('closed-beta testers send blind feedback, vote on published proposals, and read in-app developer notices', async () => {
  const admin = await named('boss@example.com', 'Админ')
  await db.users.updateOne({ _id: admin.id }, { $set: { role: 'admin' } })
  const mary = await named('mary@example.com', 'Мария')
  assert.equal((await get(mary, '/me')).user.features.tester, false)
  assert.equal((await call('POST', '/feedback', { kind: 'bug', text: 'Кнопка мелковата', place: 'about', device: 'phone' }, mary.cookie)).status, 403)
  assert.equal((await call('GET', '/ideas', undefined, mary.cookie)).status, 403)

  // Operator enables tester tools for Mary through the panel.
  assert.equal((await call('POST', '/admin/enter', {}, admin.cookie)).status, 200)
  const enabled = await call('PUT', `/admin/accounts/${mary.id}/tester`, { tester: true, reason: 'Первая семья на тесте' }, admin.cookie)
  assert.equal(enabled.body.account.tester, true)
  assert.equal((await get(mary, '/me')).user.features.tester, true)

  // Mary sends anonymous feedback: no user_id stored, UUIDs stripped from place, no email sent.
  const lettersBefore = letters.length
  const sent = await call('POST', '/feedback', { kind: 'idea', text: 'Сделать крупнее шрифт в настройках', place: `#/memory/${randomUUID()}`, device: 'phone' }, mary.cookie)
  assert.equal(sent.status, 200)
  assert.equal(letters.length, lettersBefore, 'feedback never floods the developer mailbox')
  const stored = await db.feedbacks.findOne({})
  assert.ok(stored && !('user_id' in stored) && stored.place === 'memory')

  // Operator promotes the feedback to a public tester proposal; Mary votes and toggles vote.
  const board1 = (await get(admin, '/admin/feedback'))
  assert.equal(board1.open_count, 1)
  const promoted = await call('POST', '/admin/ideas', { title: 'Выбор размера текста', description: 'Три размера текста в настройках', feedback_id: stored!._id }, admin.cookie)
  assert.equal(promoted.body.open_count, 0)
  const ideaId = promoted.body.ideas[0].id as string
  const voted = await call('POST', `/ideas/${ideaId}/vote`, {}, mary.cookie)
  assert.deepEqual([voted.body.idea.votes, voted.body.idea.voted], [1, true])
  const storedIdea = await db.ideas.findOne({ _id: ideaId })
  assert.ok(storedIdea && !storedIdea.voters.includes(mary.id), 'voter ID is hashed')
  const unvoted = await call('POST', `/ideas/${ideaId}/vote`, {}, mary.cookie)
  assert.deepEqual([unvoted.body.idea.votes, unvoted.body.idea.voted], [0, false])

  // Operator sends an in-app notice to testers; Mary sees it and dismisses it.
  const withNotice = await call('POST', '/admin/tester/notices', { text: 'Проверьте новые темы в настройках!' }, admin.cookie)
  const noticeId = withNotice.body.notices[0].id as string
  assert.equal((await get(mary, '/tester/notices')).items.length, 1)
  assert.equal((await call('POST', `/tester/notices/${noticeId}/dismiss`, {}, mary.cookie)).status, 200)
  assert.equal((await get(mary, '/tester/notices')).items.length, 0)
})
