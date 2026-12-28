import assert from 'node:assert/strict'
import { mkdtempSync, rmSync } from 'node:fs'
import type { AddressInfo } from 'node:net'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { after, before, beforeEach, test } from 'node:test'
import { createApp } from '../server/app.ts'
import { readConfig } from '../server/config.ts'
import { openDb, type Db } from '../server/db.ts'
import { findDamage, record, userChain } from '../server/events.ts'
import type { Mail } from '../server/mail.ts'
import { routes } from '../server/routes.ts'
import { startMongo } from '../scripts/mongo.ts'

const ORIGIN = 'http://localhost:5173'
const folder = mkdtempSync(join(tmpdir(), 'vestigia-test-'))
let mongo: Awaited<ReturnType<typeof startMongo>>
let db: Db
let base: string
let server: ReturnType<ReturnType<typeof createApp>['listen']>
let letters: Mail[] = []
let mailWorks = true
let clock = Date.now()

before(async () => {
  mongo = await startMongo(folder, 27100 + Math.floor(Math.random() * 800))
  const config = readConfig({ NODE_ENV: 'test', MONGO_URL: mongo.url, MONGO_DB: 'test' })
  db = await openDb(config)
  const mailer = async (m: Mail) => { if (!mailWorks) throw new Error('down'); letters.push(m) }
  server = createApp({ db, config, mailer, now: () => new Date(clock) }).listen(0, '127.0.0.1')
  await new Promise((r) => server.once('listening', r))
  base = `http://127.0.0.1:${(server.address() as AddressInfo).port}/api/v1`
})
after(async () => {
  server?.close()
  await db?.close()
  await mongo?.stop()
  rmSync(folder, { recursive: true, force: true, maxRetries: 5, retryDelay: 200 })
})
beforeEach(async () => {
  letters = []
  mailWorks = true
  clock = Date.now()
  await Promise.all([db.users, db.sessions, db.codes, db.events, db.chains, db.limits].map((c) => (c as Db['users']).deleteMany({})))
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
  assert.deepEqual(open, ['/auth/code', '/auth/verify'])
  for (const r of routes.filter((r) => r.who !== 'anyone')) {
    for (const cookie of ['', 'session=made-up']) {
      const reply = await call(r.method.toUpperCase(), r.path.replace(':id', 'x'), r.method === 'get' ? undefined : {}, cookie)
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

test('a session expires', async () => {
  const { cookie } = await signIn()
  clock += 30 * 24 * 3_600_000 + 1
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
  const good = { NODE_ENV: 'production', APP_SECRET: 'x'.repeat(32), RESEND_API_KEY: 'key', APP_ORIGIN: 'https://app.example' }
  assert.equal(readConfig(good).production, true)
  for (const broken of [{ APP_SECRET: undefined }, { RESEND_API_KEY: undefined }, { APP_ORIGIN: 'http://app.example' }]) assert.throws(() => readConfig({ ...good, ...broken }))
})
