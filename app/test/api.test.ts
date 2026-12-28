import assert from 'node:assert/strict'
import { createHash, randomBytes, randomUUID } from 'node:crypto'
import { existsSync, mkdtempSync, readdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs'
import type { AddressInfo } from 'node:net'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { after, before, beforeEach, test } from 'node:test'
import { createApp } from '../server/app.ts'
import { readConfig } from '../server/config.ts'
import { openDb, type Db } from '../server/db.ts'
import { findDamage, record, userChain } from '../server/events.ts'
import type { Services } from '../server/http.ts'
import type { Mail } from '../server/mail.ts'
import { memoryRoutes, tidyUp } from '../server/memories.ts'
import { createProviders } from '../server/providers.ts'
import { routes as accountRoutes } from '../server/routes.ts'
import { localStorage } from '../server/storage.ts'
import { startMongo } from '../scripts/mongo.ts'
import { startProvider, type Person } from './provider.ts'

const ORIGIN = 'http://localhost:5173'
const routes = [...accountRoutes, ...memoryRoutes]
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
let clock = Date.now()

before(async () => {
  provider = await startProvider()
  mongo = await startMongo(folder, 27100 + Math.floor(Math.random() * 800))
  const config = readConfig({ NODE_ENV: 'test', MONGO_URL: mongo.url, MONGO_DB: 'test' })
  for (const name of ['google', 'microsoft'] as const) config.providers[name] = { issuer: `${provider.url}/${name}`, clientId: 'client', clientSecret: 'secret' }
  db = await openDb(config)
  const mailer = async (m: Mail) => { if (!mailWorks) throw new Error('down'); letters.push(m) }
  services = { db, config, mailer, providers: createProviders(config), storage: localStorage(files), now: () => new Date(clock) }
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
  mailWorks = true
  provider.setWorks(true)
  clock = Date.now()
  rmSync(files, { recursive: true, force: true })
  await Promise.all([db.users, db.sessions, db.codes, db.events, db.chains, db.limits, db.identities, db.providerRequests, db.joins, db.cards, db.memories, db.media, db.uploads, db.erasures].map((c) => (c as Db['users']).deleteMany({})))
})

type Reply = { status: number; body: any; cookie: string; headers: Headers }
async function call(method: string, path: string, body?: unknown, cookie = '', origin: string | null = ORIGIN): Promise<Reply> {
  const r = await fetch(base + path, {
    method,
    headers: { ...(body === undefined ? {} : { 'Content-Type': 'application/json' }), ...(cookie ? { Cookie: cookie } : {}), ...(origin ? { Origin: origin } : {}), 'User-Agent': 'Mozilla/5.0 (Windows NT 10.0) Chrome/140 Safari/537' },
    ...(body === undefined ? {} : { body: typeof body === 'string' ? body : JSON.stringify(body) }),
  })
  return { status: r.status, body: await r.json(), cookie: (r.headers.get('set-cookie') ?? '').split(';')[0]!, headers: r.headers }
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
  assert.deepEqual(open, ['/auth/code', '/auth/verify', '/auth/start', '/auth/card/sign-in', '/auth/join', '/auth/join/separate', '/auth/providers', '/auth/providers/:provider', '/auth/:provider/callback'])
  for (const r of routes.filter((r) => r.who !== 'anyone')) {
    for (const cookie of ['', 'session=made-up']) {
      const reply = await call(r.method.toUpperCase(), r.path.replace(':id', 'x').replace(':provider', 'google').replace(':n', '1').replace(':media', 'x'), r.method === 'get' ? undefined : {}, cookie)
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

test('guessing a code stops after five attempts, even if they arrive together', async () => {
  const email = 'anna@example.com'
  await call('POST', '/auth/code', { email, language: 'en' })
  const code = lastCode()
  await Promise.all(Array.from({ length: 8 }, () => call('POST', '/auth/verify', { email, code: wrongFor(code), language: 'en' })))
  assert.equal((await call('POST', '/auth/verify', { email, code, language: 'en' })).status, 401)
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
async function startWithCard() {
  const reply = await call('POST', '/auth/start', { language: 'ru' })
  assert.equal(reply.status, 200)
  return { cookie: reply.cookie, card: reply.body.card.number as string, token: reply.body.card.token as string, id: reply.body.user.id as string }
}
const cardOf = async (cookie: string) => (await call('GET', '/auth/methods', undefined, cookie)).body.card

test('a person without email gets an account and comes back with a card', async () => {
  const { cookie, card, token, id } = await startWithCard()
  assert.match(card, /^\d{12}$/)
  assert.deepEqual(await cardOf(cookie), { state: 'unsaved', ready_at: null, only: true })
  await call('POST', '/auth/card/saved', {}, cookie)
  assert.equal((await cardOf(cookie)).state, 'saved')
  const written = card.replace(/(.{4})(?=.)/g, '$1 - ')
  for (const shown of [{ number: written }, { token }]) {
    const back = await call('POST', '/auth/card/sign-in', shown)
    assert.equal((await call('GET', '/me', undefined, back.cookie)).body.user.id, id)
  }
  const stored = JSON.stringify([await db.cards.find().toArray(), await db.events.find().toArray()])
  assert.ok(!stored.includes(card) && !stored.includes(token))
})

test('nobody leaves without a way back', async () => {
  const { cookie } = await startWithCard()
  assert.equal((await call('DELETE', '/auth/sessions/current', {}, cookie)).body.error.code, 'card_first')
  await call('POST', '/auth/card/saved', {}, cookie)
  assert.equal((await call('DELETE', '/auth/sessions/current', {}, cookie)).status, 200)
})

test('card numbers cannot be guessed, and accounts cannot be made in bulk', async () => {
  clock = Math.floor(clock / 3_600_000) * 3_600_000
  const { card } = await startWithCard()
  const slip = card.slice(0, 11) + ((Number(card[11]) + 1) % 10)
  for (const wrong of [slip, '', '1234', '000000000000', 'x'.repeat(12)]) {
    assert.equal((await call('POST', '/auth/card/sign-in', { number: wrong })).body.error.code, 'wrong_card', wrong)
  }
  for (let i = 0; i < 25; i++) await call('POST', '/auth/card/sign-in', { number: slip })
  assert.equal((await call('POST', '/auth/card/sign-in', { number: card })).status, 429)
  for (let i = 0; i < 9; i++) await startWithCard()
  assert.equal((await call('POST', '/auth/start', { language: 'ru' })).status, 429)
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
  assert.equal((await call('POST', '/auth/card/sign-in', { number: anna.card })).status, 401)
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
  await call('POST', '/auth/card/sign-in', { number: card })
  assert.equal((await cardOf(cookie)).state, 'saved')
  await call('POST', '/auth/card/lost', {}, cookie)
  clock += 7 * DAY
  assert.equal((await call('POST', '/auth/card', {}, cookie)).status, 200)
  assert.equal((await call('POST', '/auth/card/sign-in', { number: card })).status, 401)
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
  const upload = await call('POST', `/memories/${memory.id}/uploads`, { kind, mime: `${kind}/webm` }, cookie)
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
    ['POST', `/memories/${open.memory}/uploads`, { kind: 'audio', mime: 'audio/webm' }], ['POST', `/uploads/${open.upload}/complete`, { parts: 1, duration_ms: 1 }],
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
  const begin = () => call('POST', `/memories/${a!.body.memory.id}/uploads`, { kind: 'audio', mime: 'audio/webm' }, cookie)
  const [x, y] = await Promise.all([begin(), begin()])
  assert.equal(x!.body.id, y!.body.id)
  const part = randomBytes(100_000)
  const sent = await Promise.all([1, 2, 3].map(() => sendPart(cookie, x!.body.id, 1, part)))
  assert.deepEqual(sent.map((r) => r.status), [200, 200, 200])
  assert.equal(await usedBytes(cookie), part.length)
  assert.equal((await sendPart(cookie, x!.body.id, 1, randomBytes(10))).body.error.code, 'part_differs')
  const finish = () => call('POST', `/uploads/${x!.body.id}/complete`, { parts: 1, duration_ms: 5 }, cookie)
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
  assert.equal((await call('POST', `/uploads/${story.upload}/complete`, { parts: 2, duration_ms: 1 }, cookie)).body.error.code, 'parts_missing')
  assert.equal((await sendPart(cookie, story.upload, 1, Buffer.from('a'))).status, 200)
  assert.equal((await call('POST', `/uploads/${story.upload}/complete`, { parts: 2, duration_ms: 1 }, cookie)).status, 200)
  assert.equal((await listen(cookie, story)).bytes.toString(), 'ab')
  const other = await startStory(cookie)
  assert.equal((await call('POST', `/memories/${other.memory}/uploads`, { kind: 'audio', mime: 'text/html' }, cookie)).status, 400)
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
  assert.equal((await call('POST', '/auth/card/sign-in', { number: last })).status, 401)
  for (let i = 0; i < 4; i++) await confirm(wrong)
  assert.equal((await confirm(last)).status, 429)
  assert.equal((await call('POST', '/auth/confirm', { token }, cookie)).status, 200)
})
