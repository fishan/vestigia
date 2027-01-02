import assert from 'node:assert/strict'
import { createHash, randomUUID } from 'node:crypto'
import { existsSync, mkdirSync, mkdtempSync, rmSync, symlinkSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { test } from 'node:test'
import { startMongo } from '../scripts/mongo.ts'
import { closeDoors } from '../server/alarm.ts'
import { createApp } from '../server/app.ts'
import { readConfig } from '../server/config.ts'
import { openDb } from '../server/db.ts'
import { CONFIRMATION_MS } from '../server/http.ts'
import { tryAgain } from '../server/listening.ts'
import type { Mail } from '../server/mail.ts'
import { createProviders } from '../server/providers.ts'
import { localStorage } from '../server/storage.ts'
import { counted } from '../server/tally.ts'

function tinyPng(sizePad = 12_000) {
  return Buffer.concat([Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]), Buffer.alloc(sizePad, 0x41)])
}

test('localStorage blocks symlink/junction escapes on write, read, file, and remove', async () => {
  const work = mkdtempSync(join(tmpdir(), 'vestigia-sec-store-'))
  const storeDir = join(work, 'store')
  const outsideDir = join(work, 'outside')
  mkdirSync(storeDir)
  mkdirSync(outsideDir)
  try {
    symlinkSync(outsideDir, join(storeDir, 'about_photos'), 'junction')
    const st = localStorage(storeDir)

    await assert.rejects(
      () => st.write('about_photos/escaped', (async function* () { yield Buffer.from('NOPE') })()),
      /Unexpected path/,
    )
    assert.equal(existsSync(join(outsideDir, 'escaped')), false)

    await assert.rejects(() => st.file('about_photos/escaped'), /Unexpected path/)
    assert.throws(() => st.read('about_photos/escaped', 0, 10), /Unexpected path/)
    await assert.rejects(() => st.remove('about_photos/escaped'), /Unexpected path/)

    // Normal paths inside storage continue working cleanly
    await st.write('normal_dir/item-1', (async function* () { yield Buffer.from('OK') })())
    const blob = await st.file('normal_dir/item-1')
    assert.equal(await blob.text(), 'OK')
    await st.remove('normal_dir/item-1')
  } finally {
    rmSync(work, { recursive: true, force: true })
  }
})

test('security regressions: tree UUID isolation, tree link rate-limit/confirmation/block/alarm, photo quota, and HMAC vote hashes', async () => {
  const work = mkdtempSync(join(tmpdir(), 'vestigia-sec-api-'))
  const mongoDir = join(work, 'mongo')
  const filesDir = join(work, 'files')
  mkdirSync(mongoDir)
  mkdirSync(filesDir)
  const port = 4500 + Math.floor(Math.random() * 300)
  const origin = `http://127.0.0.1:${port}`
  const mongo = await startMongo(mongoDir, 27500 + Math.floor(Math.random() * 300))
  const config = readConfig({
    NODE_ENV: 'test',
    PORT: String(port),
    HOST: '127.0.0.1',
    APP_ORIGIN: origin,
    REGISTRATION: 'open',
    MONGO_URL: mongo.url,
    MONGO_DB: 'vestigia_sec_test',
    AI_DIR: 'nowhere',
    MIN_FREE_GB: '0',
  })
  const db = await openDb(config)
  const mail: Mail[] = []
  let now = new Date()
  const services = counted({
    db,
    config,
    mailer: async (m) => { mail.push(m) },
    providers: createProviders(config),
    push: { key: 'k', knock: async () => 'sent' as const },
    storage: localStorage(filesDir),
    now: () => now,
  })
  const server = createApp(services).listen(port, '127.0.0.1')
  await new Promise((r) => server.once('listening', r))

  const api = async (method: string, path: string, body?: object, cookie = '') => {
    const r = await fetch(`${origin}/api/v1${path}`, {
      method,
      headers: {
        Origin: origin,
        ...(cookie ? { Cookie: cookie } : {}),
        ...(body !== undefined ? { 'Content-Type': 'application/json' } : {}),
      },
      ...(body !== undefined ? { body: JSON.stringify(body) } : {}),
    })
    return { status: r.status, data: await r.json().catch(() => null), cookies: r.headers.getSetCookie?.() ?? [] }
  }

  const signup = async (email: string, name: string) => {
    const n = mail.length
    const c1 = await api('POST', '/auth/code', { email, language: 'en' })
    const bc = c1.cookies.map((x) => x.split(';')[0]).join('; ')
    const code = mail[n]!.text.match(/\b(\d{6})\b/)![1]!
    const v = await api('POST', '/auth/verify', { email, code, language: 'en' }, bc)
    const sc = v.cookies.find((x) => x.startsWith('session='))!.split(';')[0]!
    const p = await api('PATCH', '/me', { version: v.data.user.version, display_name: name, language: 'en' }, sc)
    return { id: p.data.user.id as string, cookie: sc }
  }

  try {
    const alice = await signup('alice@sec.test', 'Alice')
    const bob = await signup('bob@sec.test', 'Bob')
    const carol = await signup('carol@sec.test', 'Carol')

    for (const other of [bob, carol]) {
      const inv = await api('POST', '/invites', {}, alice.cookie)
      const tok = String(inv.data.link).split('#invite=')[1]!
      await api('POST', '/invites/accept', { token: tok }, other.cookie)
    }

    // 1. Third-party user UUIDs must NEVER leak in GET /people/:id tree
    await api('PUT', '/me/tree', {
      items: [
        { id: 'r-carol', role: 'sibling', label: 'Sister', name: 'Carol', years: '', note: '', person_ids: [carol.id] },
        { id: 'r-bob', role: 'spouse', label: 'Husband', name: 'Bob', years: '', note: '', person_ids: [bob.id] },
      ],
    }, alice.cookie)
    await api('PUT', `/me/tree/sharing/${bob.id}`, {}, alice.cookie)
    const bobView = await api('GET', `/people/${alice.id}`, undefined, bob.cookie)
    assert.equal(bobView.status, 200)
    const carolCard = bobView.data.tree.find((r: { id: string }) => r.id === 'r-carol')
    const bobCard = bobView.data.tree.find((r: { id: string }) => r.id === 'r-bob')
    assert.deepEqual(carolCard.person_ids, [], 'Third-party user UUID must be stripped')
    assert.deepEqual(bobCard.person_ids, [bob.id], 'Viewer own UUID may remain for self-matching')

    // 2. Profile photo upload enforces quota_bytes and updates used_bytes on upload & delete
    await db.users.updateOne({ _id: bob.id }, { $set: { quota_bytes: 5_000, used_bytes: 0 } })
    const bigPng = tinyPng(25_000)
    const overQuota = await fetch(`${origin}/api/v1/me/about/photos?caption=big`, {
      method: 'POST',
      body: new Uint8Array(bigPng),
      headers: { Origin: origin, Cookie: bob.cookie, 'Content-Type': 'image/png', 'X-Part-SHA256': createHash('sha256').update(bigPng).digest('hex') },
    })
    assert.equal(overQuota.status, 413)
    assert.equal((await db.users.findOne({ _id: bob.id }))!.used_bytes, 0)

    await db.users.updateOne({ _id: bob.id }, { $set: { quota_bytes: 100_000, used_bytes: 0 } })
    const okUp = await fetch(`${origin}/api/v1/me/about/photos?caption=ok`, {
      method: 'POST',
      body: new Uint8Array(bigPng),
      headers: { Origin: origin, Cookie: bob.cookie, 'Content-Type': 'image/png', 'X-Part-SHA256': createHash('sha256').update(bigPng).digest('hex') },
    })
    assert.equal(okUp.status, 200)
    const upBody = await okUp.json()
    assert.ok((await db.users.findOne({ _id: bob.id }))!.used_bytes >= bigPng.length)
    const delUp = await api('DELETE', `/me/about/photos/${upBody.photo.id}`, undefined, bob.cookie)
    assert.equal(delUp.status, 200)
    assert.equal((await db.users.findOne({ _id: bob.id }))!.used_bytes, 0)

    // 3. Feedback voter hash uses server HMAC (not unsalted sha256) and enforces rate limit
    await db.users.updateOne({ _id: carol.id }, { $set: { tester: true } })
    const ideaId = '01950000-0000-7000-8000-000000000099'
    await db.ideas.insertOne({ _id: ideaId, title: 'HMAC vote test', description: '', status: 'open', voters: [], at: now })
    const v1 = await api('POST', `/ideas/${ideaId}/vote`, {}, carol.cookie)
    assert.equal(v1.status, 200)
    const doc = await db.ideas.findOne({ _id: ideaId })
    const unsalted = createHash('sha256').update(`${ideaId}:${carol.id}`).digest('hex')
    assert.equal(doc!.voters.includes(unsalted), false, 'Voter hash must not be unsalted sha256')
    assert.equal(doc!.voters.length, 1)

    // 4. Temporary tree links: requires confirmation, logs event, refuses blocked owners, rate-limits /tree/:token, and is wiped by closeDoors()
    const created = await api('POST', '/me/tree/links', { days: 7, hide_notes: true }, alice.cookie)
    assert.equal(created.status, 200)
    const tok = created.data.token as string
    const okPublic = await api('GET', `/tree/${tok}`)
    assert.equal(okPublic.status, 200)
    assert.equal(okPublic.data.items.every((r: { person_ids: string[] }) => r.person_ids.length === 0), true)

    // Audit event recorded
    const events = await db.events.find({ chain: `user:${alice.id}`, type: 'AboutChanged' }).toArray()
    assert.ok(events.some((e) => e.data?.tree_link === true), 'Creating tree link must record audit event')

    // Blocked owner cannot be viewed publicly
    await db.users.updateOne({ _id: alice.id }, { $set: { blocked_at: now } })
    assert.equal((await api('GET', `/tree/${tok}`)).status, 404)
    await db.users.updateOne({ _id: alice.id }, { $set: { blocked_at: null } })

    // Stale confirmation rejected for creating new link
    now = new Date(now.getTime() + CONFIRMATION_MS + 60_000)
    const staleLink = await api('POST', '/me/tree/links', { days: 7, hide_notes: true }, alice.cookie)
    assert.equal(staleLink.status, 403)
    assert.equal(staleLink.data.error.code, 'confirmation_required')

    // 5. Recordings shorter than 2 seconds are rejected and their draft memory + upload files are deleted immediately
    const shortCid = randomUUID()
    const shortMem = await api('POST', '/memories', { client_id: shortCid, language: 'ru', recorded_at: now.toISOString() }, alice.cookie)
    assert.equal(shortMem.status, 200)
    const shortUp = await api('POST', `/memories/${shortMem.data.memory.id}/uploads`, { kind: 'audio', mime: 'audio/webm', client_id: shortCid }, alice.cookie)
    assert.equal(shortUp.status, 200)
    const chunk = Buffer.alloc(1024, 0x20)
    const putPart = await fetch(`${origin}/api/v1/uploads/${shortUp.data.id}/parts/1`, {
      method: 'PUT',
      headers: { Origin: origin, Cookie: alice.cookie, 'Content-Type': 'audio/webm', 'X-Part-SHA256': createHash('sha256').update(chunk).digest('hex') },
      body: new Uint8Array(chunk),
    })
    assert.equal(putPart.status, 200)
    const tooShort = await api('POST', `/uploads/${shortUp.data.id}/complete`, { parts: 1, duration_ms: 1999 }, alice.cookie)
    assert.equal(tooShort.status, 400)
    assert.equal(tooShort.data.error.code, 'recording_too_short')
    assert.equal(await db.memories.countDocuments({ _id: shortMem.data.memory.id }), 0, 'Short draft memory must be deleted')
    assert.equal(await db.uploads.countDocuments({ _id: shortUp.data.id }), 0, 'Short upload must be deleted')

    // 6. listening.ts tryAgain() resets transient failures but never endlessly retries permanent FFMPEG/NO_SOUND errors
    await db.media.insertMany([
      { _id: 'perm-corrupt', memory_id: 'm1', owner_id: alice.id, client_id: 'c1', question_sealed: null, role: 'original', part: 1, kind: 'audio', mime: 'audio/webm', size: 5, duration_ms: 1000, sha256: 'a', derived_from: null, copies: [], storage_version: 1, created_at: now, listening_tries: 3, listening_error: 'FFMPEG_3199971767' } as any,
      { _id: 'transient-err', memory_id: 'm2', owner_id: alice.id, client_id: 'c2', question_sealed: null, role: 'original', part: 1, kind: 'audio', mime: 'audio/webm', size: 5000, duration_ms: 1000, sha256: 'b', derived_from: null, copies: [], storage_version: 1, created_at: now, listening_tries: 3, listening_error: 'EBUSY' } as any,
    ])
    await tryAgain(services)
    const permAfter = await db.media.findOne({ _id: 'perm-corrupt' })
    const transAfter = await db.media.findOne({ _id: 'transient-err' })
    assert.equal(permAfter?.listening_tries, 3, 'Permanent FFMPEG failure must stay skipped across restarts')
    assert.equal(transAfter?.listening_tries, undefined, 'Transient listening failure must be retried after restart')

    // 7. Invite reuse ban-bypass & fair-use bypass prevention in REGISTRATION=invited mode
    const prevReg = services.config.registration
    services.config.registration = 'invited'
    try {
      const makeInvite = async (tok: string) => {
        const hash = createHash('sha256').update(tok).digest('hex')
        await db.invites.insertOne({ _id: hash, from: null, for: null, expires_at: new Date(now.getTime() + 7 * 86_400_000) })
        return { tok, hash }
      }
      const signupWithInvite = async (email: string, tok: string) => {
        const n = mail.length
        const c1 = await api('POST', '/auth/code', { email, language: 'en' })
        const bc = c1.cookies.map((x) => x.split(';')[0]).join('; ')
        const code = mail[n]!.text.match(/\b(\d{6})\b/)![1]!
        const v = await api('POST', '/auth/verify', { email, code, language: 'en', invite: tok }, bc)
        return { status: v.status, id: v.data?.user?.id as string | undefined, cookie: v.cookies.find((x) => x.startsWith('session='))?.split(';')[0] ?? '' }
      }

      // 7a. Blocked user deleting their account MUST NOT release their invite
      const invBlocked = await makeInvite('invite-blocked-user-token-0001')
      const bad = await signupWithInvite('bad@sec.test', invBlocked.tok)
      assert.equal(bad.status, 200)
      await db.users.updateOne({ _id: bad.id! }, { $set: { blocked_at: now } })
      await db.sessions.updateMany({ user_id: bad.id! }, { $set: { confirmed_at: now } })
      assert.equal((await api('DELETE', '/me', {}, bad.cookie)).status, 200)
      const invBlockedDoc = await db.invites.findOne({ _id: invBlocked.hash })
      assert.equal(invBlockedDoc?.for, bad.id, 'Blocked user must NOT get their invite released on DELETE /me')
      assert.equal((await signupWithInvite('bad2@sec.test', invBlocked.tok)).status, 403)

      // 7b. Active user (who uploaded/used service) deleting account MUST NOT release invite
      const invUsed = await makeInvite('invite-used-user-token-000002')
      const active = await signupWithInvite('active@sec.test', invUsed.tok)
      assert.equal(active.status, 200)
      await db.uses.insertOne({ _id: `${active.id!}:2027-01-02`, user_id: active.id!, sent: 1024, dropped: 0, expires_at: new Date(now.getTime() + 7 * 86_400_000) })
      await db.sessions.updateMany({ user_id: active.id! }, { $set: { confirmed_at: now } })
      assert.equal((await api('DELETE', '/me', {}, active.cookie)).status, 200)
      assert.equal((await db.invites.findOne({ _id: invUsed.hash }))?.for, active.id, 'Active user must NOT get invite released')

      // 7c. Unblocked user who only looked in (0 activity) still gets invite released
      const invPeek = await makeInvite('invite-peek-user-token-000003')
      const peek = await signupWithInvite('peek@sec.test', invPeek.tok)
      assert.equal(peek.status, 200)
      await db.sessions.updateMany({ user_id: peek.id! }, { $set: { confirmed_at: now } })
      assert.equal((await api('DELETE', '/me', {}, peek.cookie)).status, 200)
      assert.equal((await db.invites.findOne({ _id: invPeek.hash }))?.for, null, 'Empty unblocked user returns invite')
    } finally {
      services.config.registration = prevReg
    }

    // 8. Quota accounting for voice notes, spoken asks, and voice greeting (+ greeting rate limit)
    const audio = Buffer.alloc(12_000, 0x33)
    const audioSha = createHash('sha256').update(audio).digest('hex')
    await db.users.updateOne({ _id: bob.id }, { $set: { quota_bytes: 5_000, used_bytes: 0 } })
    // 8a. POST /notes rejects over-quota and tracks used_bytes
    const noteOver = await fetch(`${origin}/api/v1/notes?kind=person&of=${alice.id}&duration_ms=3000`, {
      method: 'POST',
      body: new Uint8Array(audio),
      headers: { Origin: origin, Cookie: bob.cookie, 'Content-Type': 'audio/webm', 'X-Part-SHA256': audioSha },
    })
    assert.equal(noteOver.status, 413)
    assert.equal((await db.users.findOne({ _id: bob.id }))!.used_bytes, 0)

    // 8b. POST /asks/voice rejects over-quota
    const askOver = await fetch(`${origin}/api/v1/asks/voice?to=${alice.id}&duration_ms=3000`, {
      method: 'POST',
      body: new Uint8Array(audio),
      headers: { Origin: origin, Cookie: bob.cookie, 'Content-Type': 'audio/webm', 'X-Part-SHA256': audioSha },
    })
    assert.equal(askOver.status, 413)
    assert.equal((await db.users.findOne({ _id: bob.id }))!.used_bytes, 0)

    // 8c. POST /me/about/greeting rejects over-quota
    const greetOver = await fetch(`${origin}/api/v1/me/about/greeting?duration_ms=3000`, {
      method: 'POST',
      body: new Uint8Array(audio),
      headers: { Origin: origin, Cookie: bob.cookie, 'Content-Type': 'audio/webm', 'X-Part-SHA256': audioSha },
    })
    assert.equal(greetOver.status, 413)
    assert.equal((await db.users.findOne({ _id: bob.id }))!.used_bytes, 0)

    // With sufficient quota: note + ask + greeting increment used_bytes and deleting refunds cleanly to 0
    await db.users.updateOne({ _id: bob.id }, { $set: { quota_bytes: 200_000, used_bytes: 0 } })
    const noteOk = await fetch(`${origin}/api/v1/notes?kind=person&of=${alice.id}&duration_ms=3000`, {
      method: 'POST',
      body: new Uint8Array(audio),
      headers: { Origin: origin, Cookie: bob.cookie, 'Content-Type': 'audio/webm', 'X-Part-SHA256': audioSha },
    })
    assert.equal(noteOk.status, 200)
    const noteBody = await noteOk.json()
    assert.equal((await db.users.findOne({ _id: bob.id }))!.used_bytes, audio.length)
    assert.equal((await api('DELETE', `/notes/${noteBody.note.id}`, undefined, bob.cookie)).status, 200)
    assert.equal((await db.users.findOne({ _id: bob.id }))!.used_bytes, 0)

    const askOk = await fetch(`${origin}/api/v1/asks/voice?to=${alice.id}&duration_ms=3000`, {
      method: 'POST',
      body: new Uint8Array(audio),
      headers: { Origin: origin, Cookie: bob.cookie, 'Content-Type': 'audio/webm', 'X-Part-SHA256': audioSha },
    })
    assert.equal(askOk.status, 200)
    const askBody = await askOk.json()
    assert.equal((await db.users.findOne({ _id: bob.id }))!.used_bytes, audio.length)
    assert.equal((await api('DELETE', `/asks/${askBody.from_me[0].id}`, undefined, bob.cookie)).status, 200)
    assert.equal((await db.users.findOne({ _id: bob.id }))!.used_bytes, 0)

    const greetOk = await fetch(`${origin}/api/v1/me/about/greeting?duration_ms=3000`, {
      method: 'POST',
      body: new Uint8Array(audio),
      headers: { Origin: origin, Cookie: bob.cookie, 'Content-Type': 'audio/webm', 'X-Part-SHA256': audioSha },
    })
    assert.equal(greetOk.status, 200)
    assert.equal((await db.users.findOne({ _id: bob.id }))!.used_bytes, audio.length)
    assert.equal((await api('DELETE', '/me/about/greeting', undefined, bob.cookie)).status, 200)
    assert.equal((await db.users.findOne({ _id: bob.id }))!.used_bytes, 0)

    // Greeting rate limit (20/hour)
    let greet429 = false
    for (let i = 0; i < 22; i++) {
      const r = await fetch(`${origin}/api/v1/me/about/greeting?duration_ms=3000`, {
        method: 'POST',
        body: new Uint8Array(audio),
        headers: { Origin: origin, Cookie: bob.cookie, 'Content-Type': 'audio/webm', 'X-Part-SHA256': audioSha },
      })
      if (r.status === 429) { greet429 = true; break }
    }
    assert.equal(greet429, true, 'POST /me/about/greeting must enforce rate limiting')

    // 9. OAuth / MCP hardening: no Open Redirect on unapproved client, https-only Origin on /mcp, bounded refresh grace window & /oauth/token rate limit
    const regEvil = await fetch(`${origin}/oauth/register`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ client_name: 'Unapproved', redirect_uris: ['https://untrusted.example/cb'] }),
    })
    assert.equal(regEvil.status, 201)
    const evilClient = (await regEvil.json()).client_id as string
    const openRedir = await fetch(`${origin}/oauth/authorize?client_id=${evilClient}&redirect_uri=${encodeURIComponent('https://untrusted.example/cb')}&response_type=bad`, { redirect: 'manual' })
    assert.equal(openRedir.status, 400, 'Unapproved HTTPS client must NOT trigger 302 open redirect on invalid request')
    assert.equal(openRedir.headers.get('location'), null)

    // POST /mcp rejects http:// origin for known company domain
    const httpOrigin = await fetch(`${origin}/mcp`, {
      method: 'POST',
      headers: { Origin: 'http://claude.ai', 'Content-Type': 'application/json' },
      body: JSON.stringify({ jsonrpc: '2.0', id: 1, method: 'ping', params: {} }),
    })
    assert.equal(httpOrigin.status, 403, 'POST /mcp must require https: for external Origin')

    // Refresh token grace-window replay cap (1st + 1 retry allowed; 3rd replay revokes all agent keys)
    const regGood = await fetch(`${origin}/oauth/register`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ client_name: 'Claude', redirect_uris: ['https://claude.ai/cb'] }),
    })
    const goodClient = (await regGood.json()).client_id as string
    const verifier = 'v'.repeat(43)
    const challenge = createHash('sha256').update(verifier).digest('base64url')
    const authRes = await fetch(`${origin}/oauth/authorize?response_type=code&client_id=${goodClient}&redirect_uri=${encodeURIComponent('https://claude.ai/cb')}&code_challenge=${challenge}&code_challenge_method=S256&resource=${encodeURIComponent(`${origin}/mcp`)}`, { redirect: 'manual' })
    const reqId = authRes.headers.get('location')!.split('/#connect=')[1]!
    await db.sessions.updateMany({ user_id: alice.id }, { $set: { confirmed_at: now } })
    const approved = await api('POST', `/agents/requests/${reqId}`, { memories: [], fresh: false }, alice.cookie)
    const authCode = new URL(approved.data.url).searchParams.get('code')!
    const tokRes = await fetch(`${origin}/oauth/token`, {
      method: 'POST',
      body: new URLSearchParams({ grant_type: 'authorization_code', code: authCode, client_id: goodClient, redirect_uri: 'https://claude.ai/cb', code_verifier: verifier, resource: `${origin}/mcp` }),
    })
    const tokData = await tokRes.json()
    const doRefresh = () => fetch(`${origin}/oauth/token`, {
      method: 'POST',
      body: new URLSearchParams({ grant_type: 'refresh_token', refresh_token: tokData.refresh_token, client_id: goodClient }),
    })
    const r1 = await doRefresh()
    const r2 = await doRefresh()
    const r3 = await doRefresh()
    assert.deepEqual([r1.status, r2.status, r3.status], [200, 200, 400], 'Refresh token must allow at most 1 retry in GRACE_MS and revoke on 3rd replay')
    const r1Access = (await r1.json()).access_token as string
    const afterRevoke = await fetch(`${origin}/mcp`, {
      method: 'POST',
      headers: { Authorization: `Bearer ${r1Access}`, 'Content-Type': 'application/json' },
      body: JSON.stringify({ jsonrpc: '2.0', id: 1, method: 'ping', params: {} }),
    })
    assert.equal(afterRevoke.status, 401, 'All agent keys must be revoked after excessive refresh replay')

    // POST /oauth/token enforces IP rate limit
    let tok429 = false
    for (let i = 0; i < 125; i++) {
      const r = await fetch(`${origin}/oauth/token`, { method: 'POST', body: new URLSearchParams({ grant_type: 'refresh_token', refresh_token: 'x', client_id: 'y' }) })
      if (r.status === 429) { tok429 = true; break }
    }
    assert.equal(tok429, true, 'POST /oauth/token must enforce IP rate limiting')

    // 10. Public GET /read/:token enforces per-IP rate limiting before DB lookups
    let read429 = false
    for (let i = 0; i < 125; i++) {
      const r = await fetch(`${origin}/read/${'a'.repeat(43)}`)
      if (r.status === 429) { read429 = true; break }
    }
    assert.equal(read429, true, 'GET /read/:token must enforce IP rate limiting')

    // 11. Emergency closeDoors() revokes sessions and temporary tree links, and /tree/:token enforces IP rate limit
    const alarmRes = await closeDoors({ db, now: () => now })
    assert.ok(alarmRes.links >= 1)
    assert.equal((await api('GET', `/tree/${tok}`)).status, 404)
    let hit429 = false
    for (let i = 0; i < 65; i++) {
      const r = await api('GET', `/tree/invalid-token-${i}`)
      if (r.status === 429) { hit429 = true; break }
    }
    assert.equal(hit429, true, 'Public /tree/:token must enforce IP rate limiting')
  } finally {
    server.close()
    await db.close().catch(() => {})
    await mongo.stop().catch(() => {})
    rmSync(work, { recursive: true, force: true })
  }
})
