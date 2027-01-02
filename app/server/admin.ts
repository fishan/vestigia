import { randomUUID } from 'node:crypto'
import { z } from 'zod'
import { newId, newToken, sha256 } from './crypto.ts'
import type { Issued, User } from './db.ts'
import { findDamage, record, STAFF } from './events.ts'
import { MB, paceOf } from './fair.ts'
import { decide, deathQueue, openDocument } from './farewell.ts'
import { ApiError, limit, SESSION_MS, type Core, type Member, type Route } from './http.ts'
import { act, enter, reason, staff } from './panel.ts'
import { MAX_ATTEMPTS, MAX_TRIES, tallies } from './tally.ts'

/**
 * The operator panel, docs/en/ADMIN.md. It shows how the server is doing and never what people tell: this file does not import
 * anything that opens keys or files, and it returns numbers, technical codes, and ids. A test watches over both.
 */
const HOUR = 3_600_000
const DAY = 24 * HOUR
const INVITE_MS = 14 * DAY
const missing = () => new ApiError('not_found', 'Not found.')
const id = z.uuid()
type Sum = { count: number; ms: number; bytes: number }
const ago = (s: Core, ms: number) => new Date(s.now().getTime() - ms)

// ---- 1. Health

const failedJobs = (s: Core) => ({ attempts: { $gte: MAX_ATTEMPTS }, $or: [{ locked_until: null }, { locked_until: { $lt: s.now() } }] })
const failedCopies = { listening_tries: { $gte: MAX_TRIES } }

async function health(s: Member) {
  const { db, config } = s
  const inCloud = { 'copies.provider': 'cloud' }
  const notInCloud = { 'copies.provider': { $ne: 'cloud' } }
  const spoken = { voice: { $exists: true } }
  const greeted = { greeting: { $type: 'object' as const } }
  const [free, total, database, stories, questions, greetings, copied, waiting, damaged, asksCopied, asksWaiting, asksDamaged, greetingsCopied, greetingsWaiting, greetingsDamaged, notes, notesCopied, notesDamaged, checked, oldest, erasures, erasuresHere, jobs, failed, copies, day] = await Promise.all([
    s.storage.free(), s.storage.total?.() ?? null, db.size(),
    db.media.aggregate<{ bytes: number }>([{ $group: { _id: null, bytes: { $sum: { $add: ['$size', { $ifNull: ['$listening.size', 0] }] } } } }]).toArray(),
    db.asks.aggregate<{ bytes: number }>([{ $match: spoken }, { $group: { _id: null, bytes: { $sum: '$voice.size' } } }]).toArray(),
    db.abouts.aggregate<{ bytes: number }>([{ $match: greeted }, { $group: { _id: null, bytes: { $sum: '$greeting.size' } } }]).toArray(),
    db.media.countDocuments(inCloud), db.media.countDocuments(notInCloud), db.media.countDocuments({ 'copies.ok': false }),
    db.asks.countDocuments({ 'voice.copies.cloud': { $exists: true } }), db.asks.countDocuments({ ...spoken, 'voice.copies.cloud': { $exists: false } }), db.asks.countDocuments({ $or: [{ 'voice.copies.cloud.ok': false }, { 'voice.copies.local.ok': false }] }),
    db.abouts.countDocuments({ 'greeting.copies.cloud': { $exists: true } }), db.abouts.countDocuments({ ...greeted, 'greeting.copies.cloud': { $exists: false } }), db.abouts.countDocuments({ $or: [{ 'greeting.copies.cloud.ok': false }, { 'greeting.copies.local.ok': false }] }),
    db.notes.aggregate<{ bytes: number; count: number }>([{ $group: { _id: null, bytes: { $sum: '$size' }, count: { $sum: 1 } } }]).toArray(), db.notes.countDocuments({ 'copies.cloud': { $exists: true } }), db.notes.countDocuments({ $or: [{ 'copies.cloud.ok': false }, { 'copies.local.ok': false }] }),
    // The time of the local copy changes only when both copies are read through and compared.
    db.media.aggregate<{ at: Date }>([{ $match: inCloud }, { $unwind: '$copies' }, { $match: { 'copies.provider': 'local', $expr: { $gt: ['$copies.checked_at', { $add: ['$created_at', DAY] }] } } }, { $group: { _id: null, at: { $max: '$copies.checked_at' } } }]).toArray(),
    db.media.find(notInCloud).sort({ created_at: 1 }).limit(1).project<{ created_at: Date }>({ created_at: 1 }).toArray(),
    db.erasures.countDocuments({ here: { $ne: true } }), db.erasures.countDocuments({ here: true }),
    db.jobs.aggregate<{ _id: string; waiting: number; held: number }>([{ $match: { attempts: { $lt: MAX_ATTEMPTS } } }, { $group: { _id: '$kind', waiting: { $sum: 1 }, held: { $sum: { $cond: [{ $eq: ['$held', true] }, 1, 0] } } } }]).toArray(),
    db.jobs.countDocuments(failedJobs(s)), db.media.countDocuments(failedCopies), tallies(s, DAY),
  ])
  const failures = (name: string) => day[`${name}:failed`]?.count ?? 0
  const all = s.auth.user.role === 'admin'
  return {
    disk: { free, total, stops_below: config.minFreeBytes, state: free < config.minFreeBytes ? 'stopped' : free < config.minFreeBytes * 3 ? 'near' : 'good' },
    database_bytes: database, files_bytes: (stories[0]?.bytes ?? 0) + (questions[0]?.bytes ?? 0) + (greetings[0]?.bytes ?? 0) + (notes[0]?.bytes ?? 0),
    second_copy: { on: config.secondCopy, copied: copied + asksCopied + greetingsCopied + notesCopied, waiting: waiting + asksWaiting + greetingsWaiting + (notes[0]?.count ?? 0) - notesCopied, waiting_since: oldest[0]?.created_at ?? null, damaged: damaged + asksDamaged + greetingsDamaged + notesDamaged, checked_at: checked[0]?.at ?? null },
    // Gone from this computer, and still to go from the cloud.
    erasures: { here: erasures, cloud: erasuresHere },
    work: {
      queue: jobs.map((j) => ({ kind: j._id, waiting: j.waiting, held: j.held })), failed: failed + copies,
      done: Object.entries(day).filter(([name]) => name.startsWith('job:')).map(([name, x]) => ({ kind: name.slice(4), count: x.count, average_ms: Math.round(x.ms / x.count) })),
    },
    // Only whoever can do something about it needs the list.
    ...(all ? { failures: await failuresOf(s) } : {}),
    letters: { sent: day['mail:sent']?.count ?? 0, failed: failures('mail') },
    knocks_failed: failures('push'),
    sign_in: s.providers.names.map((name) => ({ name, failed: failures(`provider:${name}`) })),
  }
}

async function failuresOf(s: Core) {
  const [jobs, media] = await Promise.all([
    s.db.jobs.find(failedJobs(s)).sort({ run_at: -1 }).limit(50).project<{ _id: string; kind: string; attempts: number; error?: string; run_at: Date }>({ kind: 1, attempts: 1, error: 1, run_at: 1 }).toArray(),
    s.db.media.find(failedCopies).sort({ _id: -1 }).limit(50).project<{ _id: string; listening_tries: number; listening_error?: string; created_at: Date }>({ listening_tries: 1, listening_error: 1, created_at: 1 }).toArray(),
  ])
  return [
    ...jobs.map((j) => ({ id: j._id, kind: j.kind, attempts: j.attempts, error: j.error ?? 'UNKNOWN', at: j.run_at })),
    ...media.map((m) => ({ id: m._id, kind: 'copy', attempts: m.listening_tries, error: m.listening_error ?? 'UNKNOWN', at: m.created_at })),
  ]
}

async function repeat(s: Member) {
  const body = z.strictObject({ reason }).parse(s.req.body)
  const _id = id.parse(s.req.params.id)
  await s.db.transaction(async (tx) => {
    const job = await s.db.jobs.findOneAndUpdate({ _id, ...failedJobs(s) }, { $set: { attempts: 0, run_at: s.now(), ticket: randomUUID() }, $unset: { error: true } }, { session: tx })
    const media = job ? null : await s.db.media.findOneAndUpdate({ _id, ...failedCopies }, { $unset: { listening_tries: true, listening_error: true } }, { session: tx })
    const owner = job?.owner_id ?? media?.owner_id
    if (!owner) throw missing()
    await act(s, tx, 'WorkRepeated', owner, { work: _id, kind: job?.kind ?? 'copy', reason: body.reason })
  })
  return health(s)
}

// ---- 2. Numbers, never names

async function statistics(s: Member) {
  const { db } = s
  const seen = (days: number) => db.sessions.distinct('user_id', { expires_at: { $gt: new Date(s.now().getTime() + SESSION_MS - days * DAY) } }).then((x) => x.length)
  const grown = (days: number) => db.media.aggregate<{ bytes: number }>([{ $match: { created_at: { $gt: ago(s, days * DAY) } } }, { $group: { _id: null, bytes: { $sum: '$size' } } }]).toArray().then((x) => x[0]?.bytes ?? 0)
  const sound = [{ $lookup: { from: 'media_files', localField: '_id', foreignField: 'stories.id', pipeline: [{ $project: { duration_ms: 1, size: 1 } }], as: 'media' } }, { $set: { ms: { $sum: '$media.duration_ms' }, bytes: { $sum: '$media.size' } } }]
  const [people, new7, new30, active7, active30, removed, withEmail, providers, onlyCard, terms, used, languages, bytes7, bytes30, bonds, asked, answered, circles, keepers, exports, corpus] = await Promise.all([
    db.users.countDocuments(), db.users.countDocuments({ created_at: { $gt: ago(s, 7 * DAY) } }), db.users.countDocuments({ created_at: { $gt: ago(s, 30 * DAY) } }), seen(7), seen(30),
    db.counters.findOne({ _id: 'accounts-removed' }), db.users.countDocuments({ email: { $type: 'string' } }),
    db.identities.aggregate<{ _id: string; count: number }>([{ $group: { _id: '$provider', count: { $sum: 1 } } }]).toArray(),
    db.users.aggregate<{ count: number }>([{ $match: { email: null } }, { $lookup: { from: 'identities', localField: '_id', foreignField: 'user_id', as: 'ways' } }, { $match: { ways: [] } }, { $count: 'count' }]).toArray(),
    db.users.aggregate<{ _id: string | null; count: number }>([{ $group: { _id: { $ifNull: ['$terms.version', null] }, count: { $sum: 1 } } }]).toArray(),
    db.users.find({}, { projection: { used_bytes: 1 } }).map((u) => u.used_bytes).toArray(),
    db.memories.aggregate<{ _id: string } & Sum>([{ $match: { status: 'saved' } }, { $project: { language: 1 } }, ...sound, { $group: { _id: '$language', count: { $sum: 1 }, ms: { $sum: '$ms' }, bytes: { $sum: '$bytes' } } }, { $sort: { count: -1 } }]).toArray(),
    grown(7), grown(30), db.bonds.countDocuments(),
    // A question is left by a person, not by their AI, and to someone else.
    db.asks.countDocuments({ $expr: { $ne: ['$from', '$to'] } }), db.asks.countDocuments({ answer: { $ne: null }, $expr: { $ne: ['$from', '$to'] } }),
    db.circles.countDocuments(),
    db.legacies.aggregate<{ count: number }>([{ $unwind: '$keepers' }, { $match: { 'keepers.answer': 'yes' } }, { $count: 'count' }]).toArray(), db.events.countDocuments({ type: 'ArchiveTaken' }),
    db.consents.aggregate<{ _id: { purpose: 'science' | 'ai_training'; language: string; version: string } } & Sum>([
      { $match: { purpose: { $in: ['science', 'ai_training'] } } }, { $sort: { memory_id: 1, purpose: 1, _id: -1 } },
      // The latest answer counts.
      { $group: { _id: { memory: '$memory_id', purpose: '$purpose' }, granted: { $first: '$granted' }, version: { $first: '$text_version' } } }, { $match: { granted: true } },
      { $lookup: { from: 'memories', localField: '_id.memory', foreignField: '_id', pipeline: [{ $match: { status: 'saved' } }, { $project: { language: 1 } }, ...sound], as: 'memory' } }, { $unwind: '$memory' },
      { $group: { _id: { purpose: '$_id.purpose', language: '$memory.language', version: '$version' }, count: { $sum: 1 }, ms: { $sum: '$memory.ms' } } }, { $sort: { count: -1 } },
    ]).toArray(),
  ])
  used.sort((a, b) => a - b)
  const total = used.reduce((sum, x) => sum + x, 0)
  const given = (purpose: string) => corpus.filter((c) => c._id.purpose === purpose).map((c) => ({ language: c._id.language, version: c._id.version, stories: c.count, voice_ms: c.ms }))
  return {
    people: {
      total: people, new_7: new7, new_30: new30, active_7: active7, active_30: active30, removed: removed?.count ?? 0,
      ways: { email: withEmail, ...Object.fromEntries(providers.map((p) => [p._id, p.count])), only_card: onlyCard[0]?.count ?? 0 },
      terms: terms.map((x) => ({ version: x._id, people: x.count })),
    },
    volume: {
      stories: languages.reduce((sum, x) => sum + x.count, 0), voice_ms: languages.reduce((sum, x) => sum + x.ms, 0), bytes: total,
      average_bytes: used.length ? Math.round(total / used.length) : 0, p95_bytes: used[Math.max(0, Math.ceil(used.length * 0.95) - 1)] ?? 0, grown_7: bytes7, grown_30: bytes30,
      languages: languages.map((x) => ({ language: x._id, stories: x.count, voice_ms: x.ms })),
    },
    family: { bonds, questions: asked, answered, circles, keepers: keepers[0]?.count ?? 0, exports },
    corpus: { science: given('science'), ai_training: given('ai_training') },
  }
}

// ---- 3. Invitations, space, and fair use

const stateOf = (s: Core, x: Issued) => (x.revoked_at ? 'revoked' : x.used_at ? 'used' : x.expires_at <= s.now() ? 'expired' : 'waiting')
async function invites(s: Core) {
  const list = await s.db.issued.find().sort({ _id: -1 }).limit(100).toArray()
  // Who came with it is not said.
  return { items: list.map((x) => ({ id: x._id, note: x.note, state: stateOf(s, x), at: x.at, expires_at: x.expires_at })) }
}

async function issue(s: Member) {
  const { note } = z.strictObject({ note: z.string().trim().min(3).max(60) }).parse(s.req.body)
  const at = s.now()
  const token = newToken()
  const invite: Issued = { _id: newId(at.getTime()), hash: sha256(token), note, by: s.auth.user._id, at, expires_at: new Date(at.getTime() + INVITE_MS), used_at: null, revoked_at: null }
  await s.db.transaction(async (tx) => {
    // It is from the project and not from a person, so whoever comes with it is close to nobody yet.
    await s.db.invites.insertOne({ _id: invite.hash, from: null, for: null, expires_at: invite.expires_at }, { session: tx })
    await s.db.issued.insertOne(invite, { session: tx })
    await act(s, tx, 'InviteIssued', null, { invite: invite._id, reason: note })
  })
  // The link is told only now: later we cannot repeat it ourselves.
  return { link: `${s.config.phoneOrigin ?? s.config.origin}/#invite=${token}`, ...(await invites(s)) }
}

async function revoke(s: Member) {
  const body = z.strictObject({ reason }).parse(s.req.body)
  await s.db.transaction(async (tx) => {
    const invite = await s.db.issued.findOne({ _id: id.parse(s.req.params.id), revoked_at: null }, { session: tx })
    if (!invite) throw missing()
    const { deletedCount } = await s.db.invites.deleteOne({ _id: invite.hash, for: null }, { session: tx })
    if (!deletedCount) throw new ApiError('invite_used', 'This invitation has already been used or has expired.')
    await s.db.issued.updateOne({ _id: invite._id }, { $set: { revoked_at: s.now() } }, { session: tx })
    await act(s, tx, 'InviteRevoked', null, { invite: invite._id, reason: body.reason })
  })
  return invites(s)
}

/** Those who send very much, or take the text and delete the voice. And attempts that the limits have turned away: how many, not from where. */
async function signals(s: Member) {
  const full = s.config.dayBytes * 0.9
  const [uses, week] = await Promise.all([
    s.db.uses.aggregate<{ _id: string; sent: number; dropped: number; full_days: number }>([
      { $match: { expires_at: { $gt: s.now() } } },
      { $group: { _id: '$user_id', sent: { $sum: '$sent' }, dropped: { $sum: '$dropped' }, full_days: { $sum: { $cond: [{ $gte: ['$sent', full] }, 1, 0] } } } },
      { $match: { $or: [{ full_days: { $gt: 0 } }, { dropped: { $gt: 50 * MB }, $expr: { $gt: [{ $multiply: ['$dropped', 2] }, '$sent'] } }] } }, { $sort: { sent: -1 } }, { $limit: 50 },
    ]).toArray(),
    tallies(s, 7 * DAY),
  ])
  return {
    people: uses.map((u) => ({ user_id: u._id, sent: u.sent, dropped: u.dropped, full_days: u.full_days })),
    refused: Object.entries(week).filter(([name]) => name.startsWith('refused:')).map(([name, x]) => ({ what: name.slice(8), count: x.count })).sort((a, b) => b.count - a.count),
  }
}

/** Only what belongs to the service. No name, no address, no titles. */
async function showAccount(s: Core, user: User) {
  const [stories, recordings, copied, pace] = await Promise.all([
    s.db.memories.countDocuments({ owner_id: user._id, status: 'saved' }), s.db.media.countDocuments({ owner_id: user._id }), s.db.media.countDocuments({ owner_id: user._id, copies: { $elemMatch: { provider: 'cloud', ok: true } } }), paceOf(s, user._id),
  ])
  return {
    account: {
      id: user._id, created_at: user.created_at, role: user.role, tester: Boolean(user.tester), death_status: user.death_status, used_bytes: user.used_bytes, quota_bytes: user.quota_bytes, stories,
      fair_use: pace, paused: Boolean(user.listening_paused), blocked: Boolean(user.blocked_at), second_copy: { recordings, copied },
    },
  }
}

async function find(s: Member) {
  // Exactly one account, by exactly what the person has told us. There is no list to look through, and guessing is limited.
  const wanted = z.union([z.strictObject({ id }), z.strictObject({ email: z.string().trim().toLowerCase().max(200).pipe(z.email()) })]).parse(s.req.body)
  await limit(s, 'panel-find', s.auth.user._id, 40, HOUR)
  const user = await s.db.users.findOne('id' in wanted ? { _id: wanted.id } : { email: wanted.email })
  if (!user) throw missing()
  await s.db.transaction((tx) => record(s.db, tx, { chain: STAFF, type: 'AccountLookedUp', actor: { kind: 'admin', id: s.auth.user._id }, subject: { kind: 'user', id: user._id }, at: s.now() }))
  return showAccount(s, user)
}

/** Changes one thing in one account, together with both logs. */
async function change(s: Member, only: object, set: Partial<User>, type: string, data: Record<string, unknown>, also?: (tx: Parameters<Parameters<Core['db']['transaction']>[0]>[0], userId: string) => Promise<unknown>) {
  const _id = id.parse(s.req.params.id)
  const user = await s.db.transaction(async (tx) => {
    const after = await s.db.users.findOneAndUpdate({ $and: [{ _id }, only] }, { $set: set }, { returnDocument: 'after', session: tx })
    if (!after) throw missing()
    await also?.(tx, _id)
    await act(s, tx, type, _id, data)
    return after
  })
  return showAccount(s, user)
}
/** Nobody works on their own account or on the one of another operator. */
const others = (s: Member) => ({ _id: { $ne: s.auth.user._id }, role: { $ne: 'admin' } })

async function setQuota(s: Member) {
  const body = z.strictObject({ quota_bytes: z.number().int().min(0).max(10 * 1024 ** 4), reason }).parse(s.req.body)
  return change(s, {}, { quota_bytes: body.quota_bytes }, 'QuotaChanged', { quota_bytes: body.quota_bytes, reason: body.reason })
}
async function setPause(s: Member) {
  const body = z.strictObject({ paused: z.boolean(), reason }).parse(s.req.body)
  // The voice is accepted as before and the whole archive can be taken away. Only the words wait.
  return change(s, {}, { listening_paused: body.paused }, body.paused ? 'ListeningPaused' : 'ListeningResumed', { reason: body.reason }, (tx, owner_id) =>
    body.paused ? s.db.jobs.updateMany({ owner_id, kind: { $in: ['listen', 'follow'] } }, { $set: { held: true } }, { session: tx })
      : s.db.jobs.updateMany({ owner_id, held: true }, { $set: { run_at: s.now() }, $unset: { held: true } }, { session: tx }))
}
async function setBlock(s: Member) {
  const body = z.strictObject({ blocked: z.boolean(), reason }).parse(s.req.body)
  return change(s, others(s), { blocked_at: body.blocked ? s.now() : null }, body.blocked ? 'AccountBlocked' : 'AccountUnblocked', { reason: body.reason })
}
async function setRole(s: Member) {
  // An operator is made only at the computer of the server: scripts/staff.ts.
  const body = z.strictObject({ role: z.enum(['participant', 'moderator']), reason }).parse(s.req.body)
  return change(s, others(s), { role: body.role }, 'RoleChanged', { role: body.role, reason: body.reason })
}
async function setTester(s: Member) {
  const body = z.strictObject({ tester: z.boolean(), reason }).parse(s.req.body)
  return change(s, {}, { tester: body.tester }, body.tester ? 'TesterEnabled' : 'TesterDisabled', { reason: body.reason })
}

// ---- 5. The log

async function journal(s: Member) {
  const { cursor } = z.object({ cursor: z.coerce.number().int().positive().optional() }).parse(s.req.query)
  const list = await s.db.events.find({ chain: STAFF, ...(cursor ? { seq: { $lt: cursor } } : {}) }).sort({ seq: -1 }).limit(51).toArray()
  const items = list.slice(0, 50)
  return {
    items: items.map((e) => ({ seq: e.seq, at: e.at, type: e.type, by: e.actor.id, mine: e.actor.id === s.auth.user._id, user_id: e.subject.id, data: e.data })),
    next_cursor: list.length > 50 ? items.at(-1)!.seq : null,
    // Every line holds the hash of the one before it, so a line that was changed or taken out shows.
    ...(cursor ? {} : { damaged_at: await findDamage(s.db, STAFF) }),
  }
}

export const adminRoutes: Route[] = [
  staff('post', '/enter', 'moderator', 'enter', enter),
  staff('get', '/health', 'moderator', 'look', health),
  staff('post', '/work/:id/repeat', 'admin', 'act', repeat),
  staff('get', '/statistics', 'admin', 'look', statistics),
  staff('get', '/invites', 'admin', 'look', invites),
  staff('post', '/invites', 'admin', 'act', issue),
  staff('delete', '/invites/:id', 'admin', 'act', revoke),
  staff('get', '/signals', 'admin', 'look', signals),
  staff('post', '/accounts/find', 'admin', 'look', find),
  staff('put', '/accounts/:id/quota', 'admin', 'act', setQuota),
  staff('put', '/accounts/:id/pause', 'admin', 'act', setPause),
  staff('put', '/accounts/:id/block', 'admin', 'act', setBlock),
  staff('put', '/accounts/:id/role', 'admin', 'act', setRole),
  staff('put', '/accounts/:id/tester', 'admin', 'act', setTester),
  // 4. The only place where a document is seen at all, and only after the person has had 30 days to answer: farewell.ts.
  staff('get', '/deaths', 'moderator', 'look', deathQueue),
  staff('get', '/deaths/:id/document', 'moderator', 'act', openDocument),
  staff('post', '/deaths/:id', 'moderator', 'act', decide),
  staff('get', '/journal', 'admin', 'look', journal),
]
