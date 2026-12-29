import type { ClientSession } from 'mongodb'
import { z } from 'zod'
import { newId } from './crypto.ts'
import type { Death } from './db.ts'
import { record, userChain } from './events.ts'
import { ApiError, limit, type Core, type Member, type Route, type Services } from './http.ts'
import { aliveLetter } from './mail.ts'
import { checkSent, readBody, sendRecording } from './memories.ts'
import { knock, tell, untell } from './news.ts'
import { act, reason } from './panel.ts'
import { newKey, openKey, putFile } from './vault.ts'

/**
 * A keeper tells us that a person has died. The word of a keeper opens nothing and passes nothing on, and neither does a checked document:
 * carrying out the wishes waits for the lawyers. The person is asked again and again, and one press of theirs ends everything.
 */
const DAY = 24 * 3_600_000
/** The person has this long to answer before anybody may look at the document. */
export const WAIT_MS = 30 * DAY
const AGAIN_MS = 7 * DAY
const MAX_FALSE = 2
const CHECKERS = 2
const MAX_DOCUMENT = 10 * 1024 ** 2
const BEGINS: Record<string, string> = { 'application/pdf': '25504446', 'image/jpeg': 'ffd8ff', 'image/png': '89504e47' }

const id = z.uuid()
const missing = () => new ApiError('not_found', 'Not found.')
const documentPath = (d: Pick<Death, '_id'>, document: { id: string }) => `deaths/${d._id}/${document.id}`
const OPEN = { status: { $in: ['open', 'verified'] as Death['status'][] } }
const checkableFrom = (d: Death) => new Date(d.at.getTime() + WAIT_MS)

export const openReport = (s: Core, userId: string, tx?: ClientSession) => s.db.deaths.findOne({ user_id: userId, ...OPEN }, { session: tx })

/** While somebody says that the person is no longer alive, whoever holds their telephone must not delete or change what they left. */
export async function mustBeHere(s: Member) {
  if (await openReport(s, s.auth.user._id)) throw new ApiError('alive_first', 'Please say first that you are well.')
}

/** What the person sees on every page until they answer. */
export async function reportedTo(s: Core, userId: string) {
  const d = await openReport(s, userId)
  if (!d) return null
  return { by: (await s.db.users.findOne({ _id: d.by }))?.display_name ?? '', at: d.at }
}

/** What a keeper sees beside the name of the person. */
export async function reportFor(s: Core, owner: string, keeper: string) {
  const d = await openReport(s, owner)
  return d && { status: d.status, at: d.at, mine: d.by === keeper, document: Boolean(d.document), from: checkableFrom(d) }
}

async function dropDocument(s: Core, tx: ClientSession, d: Death) {
  if (d.document) await s.db.erasures.insertOne({ _id: documentPath(d, d.document) }, { session: tx })
}

const event = (s: Core, tx: ClientSession, d: Death, type: string, actor: { kind: 'user' | 'admin' | 'system'; id: string | null }) =>
  record(s.db, tx, { chain: userChain(d.user_id), type, actor, subject: { kind: 'death_report', id: d._id }, at: s.now() })

/** Ends a report. Its document is destroyed: nobody needs it any longer. */
async function end(s: Core, tx: ClientSession, d: Death, status: 'false' | 'withdrawn', type: string, actor: string) {
  const { matchedCount } = await s.db.deaths.updateOne({ _id: d._id, ...OPEN }, { $set: { status, closed_at: s.now(), document: null, checks: [] } }, { session: tx })
  if (!matchedCount) return false
  await dropDocument(s, tx, d)
  await s.db.users.updateOne({ _id: d.user_id }, { $set: { death_status: 'ALIVE' } }, { session: tx })
  await untell(s, tx, { to: d.user_id, kind: 'death' })
  await untell(s, tx, { kind: 'report', subject: d._id })
  await event(s, tx, d, type, { kind: 'user', id: actor })
  return true
}

/** The keeper is no longer one, so their word is taken back too. */
export async function leaveReport(s: Core, tx: ClientSession, owner: string, keeper: string) {
  const d = await s.db.deaths.findOne({ user_id: owner, by: keeper, status: 'open' }, { session: tx })
  if (d) await end(s, tx, d, 'withdrawn', 'DeathReportWithdrawn', keeper)
}

export async function removeReports(s: Core, tx: ClientSession, userId: string) {
  for (const d of await s.db.deaths.find({ user_id: userId }, { session: tx }).toArray()) {
    await dropDocument(s, tx, d)
    await untell(s, tx, { kind: 'report', subject: d._id })
  }
  await s.db.deaths.deleteMany({ user_id: userId }, { session: tx })
}

/** On all devices, and by letter to those who have a mailbox. */
async function askThePerson(s: Services, d: Death) {
  await untell(s, undefined, { to: d.user_id, kind: 'death' })
  await tell(s, undefined, d.user_id, 'death', null)
  knock(s, d.user_id)
  const user = await s.db.users.findOne({ _id: d.user_id })
  if (user?.email) await s.mailer({ to: user.email, ...aliveLetter(user.language, user.display_name, s.config.origin) }).catch((e) => console.error('A letter was not sent:', e instanceof Error ? e.message : 'unknown error'))
}

/** Regular work: silence may only mean that the person has not looked yet. */
export async function askAgain(s: Services) {
  const now = s.now().getTime()
  for (const d of await s.db.deaths.find({ status: 'open', told_at: { $lt: new Date(now - AGAIN_MS) }, at: { $gt: new Date(now - WAIT_MS - AGAIN_MS) } }).toArray()) {
    const { modifiedCount } = await s.db.deaths.updateOne({ _id: d._id, told_at: d.told_at }, { $set: { told_at: s.now() }, $inc: { asked: 1 } })
    if (modifiedCount) await askThePerson(s, d)
  }
  // From this moment on a document may be opened, so those who check are called, once for each document.
  for (const d of await s.db.deaths.find({ status: 'open', document: { $ne: null }, at: { $lte: new Date(now - WAIT_MS) }, $expr: { $ne: ['$called', '$document.id'] } }).toArray()) {
    const { modifiedCount } = await s.db.deaths.updateOne({ _id: d._id, 'document.id': d.document!.id }, { $set: { called: d.document!.id } })
    if (modifiedCount) for (const who of await checkersOf(s, d)) knock(s, who)
  }
}

/** Nobody checks a report about themselves or one that they have written. */
const checkersOf = async (s: Core, d: Death) => (await s.db.users.find({ role: { $ne: 'participant' }, blocked_at: null, _id: { $nin: [d.user_id, d.by] } }, { projection: { _id: 1 } }).toArray()).map((u) => u._id)

/** Documents that wait for this very person. They stay in the news until there is a decision; see news.ts. */
export const waitingFor = (s: Core, me: string) => s.db.deaths.find({ status: 'open', document: { $ne: null }, at: { $lte: new Date(s.now().getTime() - WAIT_MS) }, checks: { $ne: me }, ...others(me) }, { projection: { _id: 1 } }).sort({ at: 1 }).limit(20).toArray()

/** Only for someone whom the person has chosen and who has agreed. */
async function entrustedBy(s: Member) {
  const owner = id.parse(s.req.params.person)
  if (!(await s.db.legacies.countDocuments({ _id: owner, keepers: { $elemMatch: { person: s.auth.user._id, answer: 'yes' } } }))) throw missing()
  return owner
}

async function report(s: Member) {
  const owner = await entrustedBy(s)
  const me = s.auth.user._id
  await limit(s, 'death', me, 4, WAIT_MS)
  if ((await s.db.deaths.countDocuments({ by: me, status: 'false' })) >= MAX_FALSE) throw new ApiError('no_more_reports', 'Two such messages turned out to be wrong.')
  const at = s.now()
  const d: Death = { _id: newId(at.getTime()), user_id: owner, by: me, status: 'open', at, told_at: at, asked: 1, closed_at: null, document: null, checks: [] }
  const checkers = await checkersOf(s, d)
  const fresh = await s.db.transaction(async (tx) => {
    // Touching the person makes two reports at the same moment follow one another.
    await s.db.users.updateOne({ _id: owner }, { $set: { death_status: 'DEATH_REPORTED' } }, { session: tx })
    if (await openReport(s, owner, tx)) return false
    await s.db.deaths.insertOne(d, { session: tx })
    await event(s, tx, d, 'DeathReported', { kind: 'user', id: me })
    for (const who of checkers) await tell(s, tx, who, 'report', null, d._id)
    return true
  })
  if (fresh) {
    await askThePerson(s, d)
    for (const who of checkers) knock(s, who)
  }
  return { report: await reportFor(s, owner, me) }
}

/** The report stays open to both keepers, whoever of them began it. */
async function currentReport(s: Member) {
  const owner = await entrustedBy(s)
  const d = await s.db.deaths.findOne({ user_id: owner, status: 'open' })
  if (!d) throw missing()
  return { owner, d }
}

async function addDocument(s: Member) {
  const { owner, d } = await currentReport(s)
  await limit(s, 'death-document', s.auth.user._id, 20, DAY)
  const { type: mime } = z.object({ type: z.enum(['application/pdf', 'image/jpeg', 'image/png']) }).parse(s.req.query)
  const body = await readBody(s.req, MAX_DOCUMENT)
  checkSent(s.req, body)
  if (!body.toString('hex', 0, 4).startsWith(BEGINS[mime]!)) throw new ApiError('invalid_request', 'This is another kind of file.')
  if ((await s.storage.free()) - body.length < s.config.minFreeBytes) throw new ApiError('quota_exceeded', 'There is no space left.')
  const document = { id: newId(s.now().getTime()), mime, wrapped_key: newKey(s.config.masterKey, d._id), at: s.now() }
  async function* once() { yield body }
  // A new document takes the place of the old one, and those who have looked at the old one look again.
  const { sha256, size } = await putFile(s.storage, openKey(s.config.masterKey, d._id, document.wrapped_key), documentPath(d, document), once())
  await s.db.transaction(async (tx) => {
    const before = await s.db.deaths.findOneAndUpdate({ _id: d._id, status: 'open' }, { $set: { document: { ...document, size, sha256 }, checks: [] } }, { session: tx })
    // The report may have ended while the document was on its way.
    await dropDocument(s, tx, before ?? { ...d, document: { ...document, size, sha256 } })
    if (before) await event(s, tx, d, 'DeathDocumentAdded', { kind: 'user', id: s.auth.user._id })
  })
  return { report: await reportFor(s, owner, s.auth.user._id) }
}

async function withdraw(s: Member) {
  const { owner, d } = await currentReport(s)
  const me = s.auth.user._id
  if (d.by !== me) throw missing()
  await s.db.transaction((tx) => end(s, tx, d, 'withdrawn', 'DeathReportWithdrawn', me))
  return { report: await reportFor(s, owner, me) }
}

/** The person themselves. Nothing is asked of them, whatever has been checked before. */
async function alive(s: Member) {
  const me = s.auth.user._id
  const d = await openReport(s, me)
  if (!d) return
  const ended = await s.db.transaction(async (tx) => {
    if (!(await end(s, tx, d, 'false', 'AliveConfirmed', me))) return false
    await tell(s, tx, d.by, 'alive', me)
    return true
  })
  if (ended) knock(s, d.by)
}

// ---- Two people look at the document

const others = (me: string) => ({ user_id: { $ne: me }, by: { $ne: me } })

/** For the panel. There are no names here: whoever opens the document gets the name to compare with, and not before. */
export async function deathQueue(s: Member) {
  const me = s.auth.user._id
  const list = await s.db.deaths.find({ ...OPEN, ...others(me) }).sort({ at: 1 }).limit(100).toArray()
  return {
    items: list.map((d) => ({
      id: d._id, status: d.status, at: d.at, from: checkableFrom(d), days_left: Math.max(0, Math.ceil((checkableFrom(d).getTime() - s.now().getTime()) / DAY)), reminders: d.asked ?? 1,
      document: d.document ? { at: d.document.at, mime: d.document.mime } : null, checks: d.checks.length, mine: d.checks.includes(me),
    })),
  }
}

async function oneToCheck(s: Member) {
  const d = await s.db.deaths.findOne({ _id: id.parse(s.req.params.id), status: 'open', document: { $ne: null }, ...others(s.auth.user._id) })
  if (!d?.document) throw missing()
  // Until then nobody needs to see it: one answer of the person destroys it unseen.
  if (checkableFrom(d) > s.now()) throw new ApiError('too_early', 'The person still has time to answer.')
  return { ...d, document: d.document }
}

/** Every look is written down before a single byte is sent. */
export async function openDocument(s: Member) {
  const d = await oneToCheck(s)
  const person = await s.db.users.findOne({ _id: d.user_id })
  await s.db.transaction((tx) => act(s, tx, 'DeathDocumentOpened', d.user_id, { report: d._id }))
  s.res.set({ 'X-Document': d.document.sha256, 'X-Person': encodeURIComponent([person?.name, person?.display_name].filter(Boolean).join(' · ')) })
  await sendRecording(s, openKey(s.config.masterKey, d._id, d.document.wrapped_key), documentPath(d, d.document), d.document, d.document.mime === 'application/pdf' ? 'document.pdf' : undefined)
}

export async function decide(s: Member) {
  // The decision is about the very document that was on the screen.
  const { good, sha256, reason: why } = z.strictObject({ good: z.boolean(), sha256: z.string(), reason }).parse(s.req.body)
  const d = await oneToCheck(s)
  const me = s.auth.user._id
  if (d.document.sha256 !== sha256) throw new ApiError('version_conflict', 'There is a newer document.')
  const told = await s.db.transaction(async (tx) => {
    const same = { _id: d._id, status: 'open' as const, 'document.sha256': sha256 }
    if (!good) {
      const { matchedCount } = await s.db.deaths.updateOne(same, { $set: { document: null, checks: [] } }, { session: tx })
      if (!matchedCount) throw missing()
      await dropDocument(s, tx, d)
      await act(s, tx, 'DeathDocumentRefused', d.user_id, { report: d._id, reason: why })
      await tell(s, tx, d.by, 'death_document', d.user_id)
      return true
    }
    const now = await s.db.deaths.findOneAndUpdate(same, { $addToSet: { checks: me } }, { returnDocument: 'after', session: tx })
    if (!now) throw missing()
    await act(s, tx, 'DeathDocumentChecked', d.user_id, { report: d._id, reason: why })
    if (now.checks.length < CHECKERS) return false
    await s.db.deaths.updateOne({ _id: d._id }, { $set: { status: 'verified' } }, { session: tx })
    await s.db.users.updateOne({ _id: d.user_id }, { $set: { death_status: 'DEATH_VERIFIED' } }, { session: tx })
    await event(s, tx, d, 'DeathVerified', { kind: 'system', id: null })
    await tell(s, tx, d.by, 'death_checked', d.user_id)
    return true
  })
  if (told) knock(s, d.by)
  return deathQueue(s)
}

export const farewellRoutes: Route[] = [
  { method: 'post', path: '/me/alive', who: 'member', blocked: true, run: alive },
  { method: 'get', path: '/keeping/:person/death', who: 'member', run: async (s) => { const owner = await entrustedBy(s); return { name: (await s.db.users.findOne({ _id: owner }))?.display_name ?? '', report: await reportFor(s, owner, s.auth.user._id) } } },
  // Whoever picks up an open telephone must not say such a thing.
  { method: 'post', path: '/keeping/:person/death', who: 'confirmed', run: report },
  { method: 'delete', path: '/keeping/:person/death', who: 'member', run: withdraw },
  { method: 'put', path: '/keeping/:person/death/document', who: 'member', run: addDocument },
]
