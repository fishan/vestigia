import { networkInterfaces } from 'node:os'
import { MongoServerError, type ClientSession, type Filter } from 'mongodb'
import { z } from 'zod'
import { dropAboutFiles } from './about.ts'
import { SPEECH, speechHere, understands } from './ai/speech.ts'
import { isCardNumber, newCard, plain, sameName, type CardSecrets } from './card.ts'
import { PROVIDERS, type ProviderName } from './config.ts'
import { hmac, newCode, newId, newToken, sameHash, sha256 } from './crypto.ts'
import { CATEGORIES, LANGUAGES, type Card, type Identity, type PendingJoin, type ProviderRequest, type Session, type User } from './db.ts'
import { record, userChain } from './events.ts'
import { TERMS_VERSION } from './agreements.ts'
import { mustBeHere, removeReports, reportedTo } from './farewell.ts'
import { addressOf, ApiError, CONFIRMATION_MS, countAttempt, isConfirmed, limit, readCookie, SESSION_MS, sessionCookie, setCookie, type Guest, type Member, type Route, type Services } from './http.ts'
import { removeErasedFiles } from './memories.ts'
import { mishap } from './mishap.ts'
import { dropNotes } from './notes.ts'
import { knock, tell, untell } from './news.ts'
import { leaveEveryone } from './people.ts'
import { tallyForever } from './tally.ts'
import { codeLetter } from './mail.ts'
import type { Account } from './providers.ts'
import { newKey, open, openKey, seal } from './vault.ts'

type Outside = { provider: ProviderName } & Pick<Account, 'subject' | 'label'>

const MINUTE = 60_000
const CODE_MS = 10 * MINUTE
const PROVIDER_MS = 10 * MINUTE
const JOIN_MS = 15 * MINUTE
const LOST_CARD_MS = 7 * 24 * 60 * MINUTE
/** Whoever has waited for a week may enter during the next two. */
const ENTRY_MS = 14 * 24 * 60 * MINUTE
const MAX_SECRETS = 5
/** Every browser that asks gets a code of its own, so the attempts are fewer: together they are no more than before. */
const MAX_ATTEMPTS = 3
/** Letters with codes to one mailbox: from one network, and from everywhere together, so that nobody fills it. */
const LETTERS_FROM_ONE = 4
const LETTERS_IN_ALL = 10

const email = z.string().trim().toLowerCase().max(200).pipe(z.email())
const code = z.string().trim().regex(/^\d{6}$/)
const language = z.enum(LANGUAGES)
const providerName = z.enum(PROVIDERS)
/** Only the hash is used further on. */
const invite = z.string().min(20).max(100).nullable().default(null).transform((v) => v && sha256(v))
const cardToken = z.object({ token: z.string().max(100) })
const cardNumber = z.object({ number: z.string().max(40).transform((v) => v.replace(/\D/g, '')) })
const wholeCard = z.union([cardToken, cardNumber])
/** The usual name is asked for only with the digits: the code in the QR is long enough by itself. */
const cardToEnter = z.union([cardToken, cardNumber.extend({ name: z.string().max(200).default('') })])
const secretName = z.object({ secret: z.string().max(200).default('') })

const showUser = (s: Pick<Services, 'config'>, u: User) => ({
  // Whatever was chosen before stays on the list, even if nobody here understands it at the moment.
  features: { video: s.config.video, panel: u.role === 'participant' ? null : u.role, tester: Boolean(u.tester || u.role === 'admin'), blocked: Boolean(u.blocked_at), understood: understands(s, u.speech_language ?? u.language), speech: [...new Set([...speechHere(s.config.ai), u.speech_language ?? u.language])] },
  id: u._id,
  email: u.email,
  name: u.name,
  display_name: u.display_name,
  language: u.language,
  speech_language: u.speech_language ?? u.language,
  identity_status: u.identity_status,
  archive_preferences: { assistant: 'ask' as const, ...u.archive_preferences },
  governance_preferences: u.governance_preferences,
  quota_bytes: u.quota_bytes,
  used_bytes: u.used_bytes,
  version: u.version,
  created_at: u.created_at,
})

function deviceName(agent = '') {
  const browser = /Edg\//.test(agent) ? 'Edge' : /Firefox\//.test(agent) ? 'Firefox' : /Chrome\//.test(agent) ? 'Chrome' : /Safari\//.test(agent) ? 'Safari' : null
  const system = /Android/.test(agent) ? 'Android' : /iPhone|iPad/.test(agent) ? 'iOS' : /Windows/.test(agent) ? 'Windows' : /Mac OS/.test(agent) ? 'macOS' : /Linux/.test(agent) ? 'Linux' : null
  return [browser, system].filter(Boolean).join(', ') || 'unknown'
}

const askedCookie = (s: Services) => (s.config.production ? '__Host-asked' : 'asked')
/**
 * A code belongs to the browser that asked for it. Somebody who knows the address and asks for a code too does not replace
 * the one that has just arrived, and their wrong guesses do not use it up.
 */
const browserOf = (s: Guest) => {
  const secret = readCookie(s.req, askedCookie(s))
  return secret && /^[\w-]{43}$/.test(secret) ? sha256(secret) : null
}

/** Checks a code and uses it up. Wrong, expired, and exhausted codes are indistinguishable. */
async function useCode(s: Guest, address: string, value: string) {
  const wrong = new ApiError('wrong_code', 'The code is wrong or has expired.')
  const browser = browserOf(s)
  if (!browser) throw wrong
  const saved = await s.db.codes.findOneAndUpdate(
    { email: address, browser, attempts: { $lt: MAX_ATTEMPTS }, expires_at: { $gt: s.now() } },
    { $inc: { attempts: 1 } },
  )
  if (!saved || !sameHash(saved.code_hash, hmac(s.config.secret, `${address}:${value}`))) throw wrong
  const { deletedCount } = await s.db.codes.deleteOne({ _id: saved._id })
  if (deletedCount !== 1) throw wrong
}

const isDuplicate = (error: unknown) => error instanceof MongoServerError && error.code === 11000

async function createUser(s: Services, invite: string | null, start: Pick<User, 'email' | 'name' | 'language'>, also?: (userId: string, at: Date, tx: ClientSession) => Promise<unknown>) {
  const at = s.now()
  const user: User = {
    _id: newId(at.getTime()),
    ...start,
    display_name: '',
    role: 'participant',
    identity_status: 'unverified',
    // The page says beside the button that joining means accepting them.
    terms: { version: TERMS_VERSION, at },
    death_status: 'ALIVE',
    archive_preferences: { default_access: 'private', external_ai: false, assistant: 'ask' },
    governance_preferences: { mode: 'participant', categories: ['important'], email: 'off' },
    quota_bytes: s.config.quotaBytes,
    used_bytes: 0,
    version: 1,
    created_at: at,
  }
  await s.db.transaction(async (tx) => {
    if (s.config.registration === 'invited') {
      const { matchedCount } = invite ? await s.db.invites.updateOne({ _id: invite, for: null, expires_at: { $gt: at } }, { $set: { for: user._id } }, { session: tx }) : { matchedCount: 0 }
      if (!matchedCount) throw new ApiError('invite_needed', 'For now new people come by invitation only.')
      await s.db.issued.updateOne({ hash: invite! }, { $set: { used_at: at } }, { session: tx })
    }
    await s.db.users.insertOne(user, { session: tx })
    await also?.(user._id, at, tx)
    await record(s.db, tx, { chain: userChain(user._id), type: 'UserJoined', actor: { kind: 'user', id: user._id }, subject: { kind: 'user', id: user._id }, at })
  })
  return user
}

const newIdentity = (user_id: string, a: Outside, at: Date): Identity => ({
  _id: newId(at.getTime()), provider: a.provider, subject: a.subject, user_id, label: a.label, created_at: at,
})

async function createByEmail(s: Services, invite: string | null, address: string, lang: User['language']) {
  try {
    return { user: await createUser(s, invite, { email: address, name: null, language: lang }), isNew: true }
  } catch (error) {
    // The same person signed in on two devices at the same moment.
    const other = isDuplicate(error) && (await s.db.users.findOne({ email: address }))
    if (!other) throw error
    return { user: other, isNew: false }
  }
}

async function openSession(s: Guest, user: User) {
  const token = newToken()
  const at = s.now()
  const session: Session = {
    _id: newId(at.getTime()),
    token_hash: sha256(token),
    user_id: user._id,
    device: deviceName(s.req.headers['user-agent']),
    confirmed_at: at,
    created_at: at,
    expires_at: new Date(at.getTime() + SESSION_MS),
  }
  await s.db.transaction(async (tx) => {
    await s.db.sessions.insertOne(session, { session: tx })
    await record(s.db, tx, { chain: userChain(user._id), type: 'SignedIn', actor: { kind: 'user', id: user._id }, subject: { kind: 'session', id: session._id }, data: { device: session.device }, at })
  })
  setCookie(s, s.res, sessionCookie(s.config), token, SESSION_MS)
}

async function linkAccount(s: Services, userId: string, account: Outside) {
  const at = s.now()
  await s.db.transaction(async (tx) => {
    const identity = newIdentity(userId, account, at)
    await s.db.identities.insertOne(identity, { session: tx })
    await record(s.db, tx, { chain: userChain(userId), type: 'SignInMethodAdded', actor: { kind: 'user', id: userId }, subject: { kind: 'identity', id: identity._id }, data: { provider: account.provider }, at })
  })
}

/** In development the same application is also open at an address inside the home network. */
const atHome = (s: Guest) => Boolean(s.config.phoneOrigin && s.req.headers.host === new URL(s.config.phoneOrigin).host)
/** Google returns people to localhost. The computer where the server works understands that, a phone does not. */
function onThisComputer(s: Guest) {
  const from = String(s.req.headers['x-forwarded-for'] ?? '').split(',').at(-1)!.trim().replace('::ffff:', '')
  return Object.values(networkInterfaces()).flat().some((a) => a?.address === from)
}

/** On a phone at home Google can return people only through our website. */
const needsRelay = (s: Guest) => atHome(s) && !onThisComputer(s)
const relayable = (s: Guest, name: ProviderName) => name === 'google' && Boolean(s.config.relay)

const requestCookie = (s: Services) => (s.config.production ? '__Host-provider' : 'provider')

/** Prepares a trip to Google or Microsoft. The cookie ties the answer to the browser that asked. */
async function goToProvider(s: Guest, purpose: ProviderRequest['purpose'], userId: string | null, lang: User['language'], invite: string | null = null) {
  const name = providerName.parse(s.req.params.provider)
  const relayed = needsRelay(s)
  if (!s.providers.names.includes(name) || (relayed && !relayable(s, name))) throw new ApiError('not_found', 'Not found.')
  await limit(s, 'provider-address', addressOf(s.req), 60, 60 * MINUTE)
  let trip: Awaited<ReturnType<Services['providers']['start']>>
  try {
    trip = await s.providers.start(name, purpose, relayed ? s.config.phoneOrigin! : undefined)
  } catch (error) {
    console.error(`${name} did not answer:`, mishap(error))
    throw new ApiError('provider_unavailable', 'This service does not answer. Please try again later or sign in another way.')
  }
  await s.db.providerRequests.insertOne({
    _id: sha256(trip.state), provider: name, purpose, user_id: userId, verifier: trip.verifier, nonce: trip.nonce, language: lang, at_home: atHome(s), relayed, invite,
    expires_at: new Date(s.now().getTime() + PROVIDER_MS),
  })
  setCookie(s, s.res, requestCookie(s), trip.state, PROVIDER_MS)
  return { url: trip.url }
}

type Outcome = 'done' | 'invite_needed' | 'joined' | 'cancelled' | 'failed' | 'email_taken' | 'linked' | 'linked_elsewhere' | 'confirmed' | 'other_account'

async function returnFromProvider(s: Guest): Promise<Outcome> {
  const provider = providerName.safeParse(s.req.params.provider).data
  const state = readCookie(s.req, requestCookie(s))
  setCookie(s, s.res, requestCookie(s), '', 0)
  if (!provider || !state || s.req.query.state !== state) return 'failed'
  const request = await s.db.providerRequests.findOneAndDelete({ _id: sha256(state), provider, expires_at: { $gt: s.now() } })
  if (!request) return 'failed'
  if (s.req.query.error === 'access_denied') return 'cancelled'

  let account: { provider: ProviderName } & Account
  try {
    const query = s.req.originalUrl.slice(s.req.originalUrl.indexOf('?'))
    account = { provider, ...(await s.providers.finish(provider, query, { state, verifier: request.verifier, nonce: request.nonce, relayed: request.relayed ?? false })) }
  } catch (error) {
    console.error(`Sign-in with ${provider} failed:`, mishap(error))
    return 'failed'
  }
  const identity = await s.db.identities.findOne({ provider, subject: account.subject })
  if (request.purpose === 'sign_in') return signInWith(s, account, identity, request.language, request.invite ?? null)

  // The rest changes an account, so it must be the same person who asked for it.
  if (!s.auth || s.auth.user._id !== request.user_id) return 'failed'
  if (request.purpose === 'confirm') {
    if (identity?.user_id !== s.auth.user._id) return 'other_account'
    await s.db.sessions.updateOne({ _id: s.auth.session._id }, { $set: { confirmed_at: s.now() } })
    return 'confirmed'
  }
  if (identity) return identity.user_id === s.auth.user._id ? 'linked' : 'linked_elsewhere'
  return (await linkIfFree(s, s.auth.user._id, account)) ? 'linked' : 'linked_elsewhere'
}

async function signInWith(s: Guest, account: { provider: ProviderName } & Account, identity: Identity | null, lang: User['language'], invite: string | null, again = false): Promise<Outcome> {
  const { provider, trustedEmail, label } = account
  const join = await takeJoin(s)
  let user = identity && (await s.db.users.findOne({ _id: identity.user_id }))
  if (user) {
    const joined = Boolean(join?.email && identity!.label === join.email && (await setEmail(s, user._id, join.email, true)))
    await openSession(s, user)
    return joined ? 'joined' : 'done'
  }
  user = trustedEmail ? await s.db.users.findOne({ email: trustedEmail }) : null
  if (user) {
    await linkIfFree(s, user._id, account)
    await openSession(s, user)
    return 'done'
  }
  // The provider does not vouch for this mailbox, so a code sent to it has to complete the proof.
  if (label && (await s.db.users.findOne({ email: label }))) {
    await saveJoin(s, { email: null, account: { provider, subject: account.subject, label } })
    return 'email_taken'
  }
  try {
    user = await createUser(s, invite, { email: trustedEmail, name: account.name?.slice(0, 120) ?? null, language: lang }, (id, at, tx) => s.db.identities.insertOne(newIdentity(id, account, at), { session: tx }))
  } catch (error) {
    if (error instanceof ApiError && error.code === 'invite_needed') return 'invite_needed'
    // The same person arrived twice at the same moment; now their account can be found.
    if (again || !isDuplicate(error)) throw error
    return signInWith(s, account, await s.db.identities.findOne({ provider, subject: account.subject }), lang, invite, true)
  }
  await openSession(s, user)
  return 'done'
}

/** Returns false if the address already belongs to someone else, or if `onlyIfEmpty` and there is an address already. */
async function setEmail(s: Services, id: string, address: string, onlyIfEmpty = false) {
  try {
    return await s.db.transaction(async (tx) => {
      const { matchedCount } = await s.db.users.updateOne(
        { _id: id, ...(onlyIfEmpty ? { email: null } : {}) },
        { $set: { email: address }, $inc: { version: 1 } },
        { session: tx },
      )
      if (matchedCount) await record(s.db, tx, { chain: userChain(id), type: 'EmailChanged', actor: { kind: 'user', id }, subject: { kind: 'user', id }, at: s.now() })
      return matchedCount === 1
    })
  } catch (error) {
    if (isDuplicate(error)) return false
    throw error
  }
}

/** Adds the account unless it, or another one of the same kind, is already in use. */
async function linkIfFree(s: Services, userId: string, account: Outside) {
  try {
    await linkAccount(s, userId, account)
    return true
  } catch (error) {
    if (isDuplicate(error)) return false
    throw error
  }
}

const joinCookie = (s: Services) => (s.config.production ? '__Host-join' : 'join')

async function saveJoin(s: Guest, join: Omit<PendingJoin, '_id' | 'expires_at'>) {
  const token = newToken()
  await s.db.joins.insertOne({ _id: sha256(token), ...join, expires_at: new Date(s.now().getTime() + JOIN_MS) })
  setCookie(s, s.res, joinCookie(s), token, JOIN_MS)
}

const joinFilter = (s: Guest) => ({ _id: sha256(readCookie(s.req, joinCookie(s)) ?? ''), expires_at: { $gt: s.now() } })

/** A half of a proof is used once, whatever comes of it. */
async function takeJoin(s: Guest) {
  if (!readCookie(s.req, joinCookie(s))) return null
  setCookie(s, s.res, joinCookie(s), '', 0)
  return s.db.joins.findOneAndDelete(joinFilter(s))
}

const cardHash = (s: Services, kind: string, value: string) => hmac(s.config.secret, `card-${kind}:${value}`)
const noCard = () => new ApiError('wrong_card', 'There is no such card.')

/** Gives the person a new card; the previous one stops working at once. */
async function makeCard(s: Services, tx: ClientSession, userId: string, at: Date): Promise<CardSecrets> {
  const card = newCard()
  const hashes = { token_hash: cardHash(s, 'token', card.token), number_hash: cardHash(s, 'number', card.number), last_hash: cardHash(s, 'last', `${userId}:${card.number.slice(-4)}`) }
  await s.db.cards.updateOne(
    { user_id: userId },
    // The secret name stays: it belongs to the person and not to the paper.
    { $set: { ...hashes, saved_at: null, lost_at: null, asked_at: null, created_at: at }, $setOnInsert: { _id: newId(at.getTime()) } },
    { upsert: true, session: tx },
  )
  await untell(s, tx, { to: userId, kind: 'card' })
  return card
}

/** Whoever shows the card or knows its number and name has it at hand. */
const cardSeen = (s: Services, card: Card) => s.db.cards.updateOne({ _id: card._id }, { $set: { saved_at: card.saved_at ?? s.now(), lost_at: null } })

/**
 * To sign in with the digits a person also gives a name. It is compared with the present one, so a changed name works at once.
 * A right number with a wrong name gets the same answer as a number that does not exist.
 */
async function findCard(s: Guest, shown: z.infer<typeof cardToEnter> | z.infer<typeof wholeCard>, ownerId?: string) {
  await limit(s, 'card-address', addressOf(s.req), 30, 60 * MINUTE)
  let card: Card | null = null
  let attempt: Awaited<ReturnType<typeof limit>> | undefined
  if ('token' in shown) card = await s.db.cards.findOne({ token_hash: cardHash(s, 'token', shown.token) })
  else {
    // The number is short, so guessing from many addresses at once is limited too. The QR code keeps working.
    // Eleven digits together with the name cannot be guessed in this many tries, and somebody who only wants to stop the others needs many networks.
    attempt = await limit(s, 'card-numbers', 'all', 2000, 60 * MINUTE)
    if (isCardNumber(shown.number)) card = await s.db.cards.findOne({ number_hash: cardHash(s, 'number', shown.number) })
  }
  const user = await s.db.users.findOne({ _id: card?.user_id ?? '' })
  if (!card || !user) throw noCard()
  if (ownerId) {
    // Somebody else's card is not told apart from one that does not exist, or an account would help to guess numbers.
    if (user._id !== ownerId) throw noCard()
  } else if ('number' in shown) {
    const typed = 'name' in shown ? shown.name : ''
    if (![user.display_name, user.name ?? ''].some((own) => sameName(typed, own))) throw noCard()
  }
  // Only mistakes are counted, so that many people signing in do not get in each other's way.
  await attempt?.forget()
  return { card, user }
}

const readyAt = (lost: Date) => new Date(lost.getTime() + LOST_CARD_MS)
/** When the card will open without the secret name, if somebody has asked for it. An old request is no longer valid. */
function entryAt(s: Services, card: Card) {
  if (!card.asked_at || !card.secret_hash) return null
  const at = readyAt(card.asked_at)
  return at.getTime() + ENTRY_MS > s.now().getTime() ? at : null
}
const hasOnlyCard = async (s: Services, user: User) => !user.email && !(await s.db.identities.countDocuments({ user_id: user._id }))
const secretHash = (s: Services, userId: string, secret: string) => cardHash(s, 'secret', `${userId}:${plain(secret)}`)

/** The card is right; now the secret name, if there is one. */
async function enterWithCard(s: Guest, card: Card, user: User, secret: string) {
  if (card.secret_hash) {
    const opens = entryAt(s, card)
    if (plain(secret)) {
      // People close to the person may try to guess, so there are few mistakes a day for each card.
      const attempt = await countAttempt(s, 'card-secret', card._id, 24 * 60 * MINUTE)
      if (attempt.count > MAX_SECRETS) throw new ApiError('too_many_secrets', 'There were too many mistakes today. Please try again tomorrow.')
      if (!sameHash(card.secret_hash, secretHash(s, user._id, secret))) throw new ApiError('wrong_secret', 'The secret name is different.')
      await attempt.forget()
    } else if (!opens || opens > s.now() || !(await hasOnlyCard(s, user))) throw new ApiError('secret_needed', 'This card asks for a secret name.')
    else await changeCard(s, user._id, { _id: card._id, asked_at: card.asked_at! }, { secret_hash: null, hint: null }, 'CardSecretChanged')
  }
  await s.db.cards.updateOne({ _id: card._id }, { $set: { asked_at: null } })
  await untell(s, undefined, { to: user._id, kind: 'card' })
  await cardSeen(s, card)
  await openSession(s, user)
}

/** Nothing of the person stays: neither records nor the keys of the recordings. */
async function removeAccount(s: Member) {
  const id = s.auth.user._id
  await s.db.transaction(async (tx) => {
    await s.db.users.deleteOne({ _id: id }, { session: tx })
    await s.db.sessions.deleteMany({ user_id: id }, { session: tx })
    await s.db.identities.deleteMany({ user_id: id }, { session: tx })
    await s.db.cards.deleteMany({ user_id: id }, { session: tx })
    // The keys go with the memories, so the files cannot be read from this moment on.
    const memories = await s.db.memories.find({ owner_id: id }, { session: tx }).toArray()
    const uploads = await s.db.uploads.find({ owner_id: id }, { session: tx }).toArray()
    const media = await s.db.media.find({ owner_id: id, folder: { $exists: false } }, { session: tx, projection: { _id: 1 } }).toArray()
    // One after another: a transaction does not take several requests at once.
    const bondsCount = await s.db.bonds.countDocuments({ users: id }, { session: tx })
    const usesCount = await s.db.uses.countDocuments({ user_id: id }, { session: tx })
    const notesCount = await s.db.notes.countDocuments({ owner_id: id }, { session: tx })
    const asksCount = await s.db.asks.countDocuments({ from: id }, { session: tx })
    const onlyLookedIn =
      !s.auth.user.blocked_at &&
      s.auth.user.used_bytes === 0 &&
      memories.length === 0 &&
      uploads.length === 0 &&
      media.length === 0 &&
      bondsCount === 0 &&
      usesCount === 0 &&
      notesCount === 0 &&
      asksCount === 0
    const paths = [...new Set([...memories.map((m) => `memories/${m._id}`), ...media.map((f) => `voices/${f._id}`), ...uploads.flatMap((u) => [`uploads/${u._id}`, `voices/${u._id}`])])]
    await dropNotes(s, tx, { owner_id: id })
    if (paths.length) await s.db.erasures.insertMany(paths.map((_id) => ({ _id })), { session: tx })
    for (const c of [s.db.memories, s.db.media, s.db.uploads, s.db.transcripts, s.db.insights, s.db.jobs, s.db.topics, s.db.hearings, s.db.collections] as { deleteMany: Services['db']['memories']['deleteMany'] }[]) await c.deleteMany({ owner_id: id }, { session: tx })
    await s.db.consents.deleteMany({ user_id: id }, { session: tx })
    await dropAboutFiles(s, tx, await s.db.abouts.findOneAndDelete({ _id: id }, { session: tx }))
    await s.db.legacies.deleteOne({ _id: id }, { session: tx })
    await removeReports(s, tx, id)
    await leaveEveryone(s, tx, id)
    await s.db.uses.deleteMany({ user_id: id }, { session: tx })
    // Only an unblocked account that never recorded, uploaded, or connected with anyone returns its invitation.
    if (onlyLookedIn) {
      const returned = await s.db.invites.find({ for: id }, { session: tx }).toArray()
      await s.db.issued.updateMany({ hash: { $in: returned.map((x) => x._id) } }, { $set: { used_at: null } }, { session: tx })
      await s.db.invites.updateMany({ for: id }, { $set: { for: null } }, { session: tx })
    }
    await s.db.providerRequests.deleteMany({ user_id: id }, { session: tx })
    if (s.auth.user.email) {
      await s.db.codes.deleteMany({ email: s.auth.user.email }, { session: tx })
      await s.db.joins.deleteMany({ $or: [{ email: s.auth.user.email }, { 'account.label': s.auth.user.email }] }, { session: tx })
    }
    await s.db.events.deleteMany({ chain: userChain(id) }, { session: tx })
    await s.db.chains.deleteOne({ _id: userChain(id) }, { session: tx })
    await tallyForever(s, tx, 'accounts-removed')
  })
  await removeErasedFiles(s)
  setCookie(s, s.res, sessionCookie(s.config), '', 0)
}

/** People with nothing but a card cannot confirm themselves once it is lost, so they have rules of their own. */
const onlyCard = (s: Member) => hasOnlyCard(s, s.auth.user)

/** Whoever only has the card in hand may be somebody else, so such events are not put down to the owner. */
async function changeCard(s: Services, id: string, only: Filter<Card>, change: Partial<Card>, type: string, byOwner = true) {
  await s.db.transaction(async (tx) => {
    const card = await s.db.cards.findOneAndUpdate({ ...only, user_id: id }, { $set: change }, { session: tx })
    if (card) await record(s.db, tx, { chain: userChain(id), type, actor: byOwner ? { kind: 'user', id } : { kind: 'system', id: null }, subject: { kind: 'card', id: card._id }, at: s.now() })
  })
}

async function methodsOf(s: Member) {
  const [identities, card] = await Promise.all([
    s.db.identities.find({ user_id: s.auth.user._id }).toArray(),
    s.db.cards.findOne({ user_id: s.auth.user._id }),
  ])
  return {
    email: s.auth.user.email,
    card: {
      state: !card ? 'none' : card.lost_at ? 'lost' : card.saved_at ? 'saved' : 'unsaved',
      ready_at: card?.lost_at ? readyAt(card.lost_at) : null,
      only: !s.auth.user.email && !identities.length,
      secret: Boolean(card?.secret_hash),
      entry_at: card && entryAt(s, card),
    },
    providers: PROVIDERS.filter((p) => s.providers.names.includes(p) || identities.some((i) => i.provider === p)).map((name) => {
      const found = identities.find((i) => i.provider === name)
      return { name, available: s.providers.names.includes(name), linked: Boolean(found), label: found?.label ?? null }
    }),
  }
}

const profileChange = z
  .strictObject({
    display_name: z.string().trim().min(1).max(80),
    name: z.string().trim().max(120).nullable().transform((v) => v || null),
    language,
    speech_language: z.enum(SPEECH),
    archive_preferences: z.strictObject({ default_access: z.literal('private'), external_ai: z.boolean(), assistant: z.enum(['ask', 'always', 'never']) }),
    governance_preferences: z.strictObject({
      mode: z.enum(['observer', 'participant', 'active']),
      categories: z.array(z.enum(CATEGORIES)).transform((v) => [...new Set(v)]),
      email: z.enum(['off', 'important', 'weekly']),
    }),
  })
  .partial()

export const routes: Route[] = [
  {
    method: 'post', path: '/auth/code', who: 'anyone',
    async run(s) {
      const body = z.object({ email, language }).parse(s.req.body)
      const from = addressOf(s.req)
      await limit(s, 'code-address', from, 30, 60 * MINUTE)
      await limit(s, 'code-minute', `${body.email}:${from}`, 2, MINUTE)
      await limit(s, 'code-from', `${body.email}:${from}`, LETTERS_FROM_ONE, 60 * MINUTE)
      await limit(s, 'code-mailbox', body.email, LETTERS_IN_ALL, 60 * MINUTE)
      const secret = browserOf(s) ? readCookie(s.req, askedCookie(s))! : newToken()
      setCookie(s, s.res, askedCookie(s), secret, CODE_MS)
      const value = newCode()
      await s.db.codes.updateOne(
        { email: body.email, browser: sha256(secret) },
        {
          $set: { code_hash: hmac(s.config.secret, `${body.email}:${value}`), attempts: 0, expires_at: new Date(s.now().getTime() + CODE_MS) },
          $setOnInsert: { _id: newId() },
        },
        { upsert: true },
      )
      try {
        await s.mailer({ to: body.email, ...codeLetter(body.language, value) })
      } catch (error) {
        console.error('Sign-in letter was not sent:', mishap(error))
        throw new ApiError('letter_not_sent', 'The letter could not be sent. Please try again later.')
      }
    },
  },
  {
    method: 'post', path: '/auth/verify', who: 'anyone',
    async run(s) {
      const body = z.object({ email, code, language, invite }).parse(s.req.body)
      await limit(s, 'verify-address', addressOf(s.req), 60, 60 * MINUTE)
      await useCode(s, body.email, body.code)
      const join = await takeJoin(s)
      let user = await s.db.users.findOne({ email: body.email })
      if (user) {
        const joined = join?.account && join.account.label === body.email ? await linkIfFree(s, user._id, join.account) : false
        await openSession(s, user)
        return { user: showUser(s, user), is_new: false, joined }
      }
      // Someone already signs in with an outside account on this mailbox. Most likely it is the same person,
      // but only that outside account can prove it, so we ask instead of making a second account.
      const others = await s.db.identities.find({ label: body.email, provider: { $in: s.providers.names } }).toArray()
      const free = await s.db.users.find({ _id: { $in: others.map((i) => i.user_id) }, email: null }).toArray()
      const names = PROVIDERS.filter((p) => others.some((i) => i.provider === p && free.some((u) => u._id === i.user_id)))
      if (names.length) {
        await saveJoin(s, { email: body.email, account: null })
        return { user: null, join_with: names }
      }
      const created = await createByEmail(s, body.invite, body.email, body.language)
      user = created.user
      await openSession(s, user)
      return { user: showUser(s, user), is_new: created.isNew, joined: false }
    },
  },
  {
    // For people without email: an account at once, and a card to come back with.
    method: 'post', path: '/auth/start', who: 'anyone',
    async run(s) {
      const body = z.object({ language, invite }).parse(s.req.body)
      await limit(s, 'start-address', addressOf(s.req), 10, 60 * MINUTE)
      let card: CardSecrets | undefined
      const user = await createUser(s, body.invite, { email: null, name: null, language: body.language }, async (id, at, tx) => { card = await makeCard(s, tx, id, at) })
      await openSession(s, user)
      return { user: showUser(s, user), card }
    },
  },
  {
    method: 'post', path: '/auth/card/sign-in', who: 'anyone',
    async run(s) {
      const { card, user } = await findCard(s, cardToEnter.parse(s.req.body))
      await enterWithCard(s, card, user, secretName.parse(s.req.body).secret)
      return { user: showUser(s, user) }
    },
  },
  {
    // What helps the owner to remember. Only for those who have the card itself.
    method: 'post', path: '/auth/card/look', who: 'anyone',
    async run(s) {
      const { card, user } = await findCard(s, cardToEnter.parse(s.req.body))
      return {
        secret: Boolean(card.secret_hash),
        hint: card.hint ? open(openKey(s.config.masterKey, card._id, card.hint.wrapped_key), 'hint', card.hint.sealed) : '',
        can_wait: await hasOnlyCard(s, user),
        entry_at: entryAt(s, card),
      }
    },
  },
  {
    // The secret name is forgotten. After a week the card opens without it; meanwhile the owner's devices show a notice.
    // People with another way to sign in do not need this, so there it is closed to thieves too.
    method: 'post', path: '/auth/card/forgot', who: 'anyone',
    async run(s) {
      const { card, user } = await findCard(s, cardToEnter.parse(s.req.body))
      if (!card.secret_hash || !(await hasOnlyCard(s, user))) throw new ApiError('invalid_request', 'There is another way to sign in.')
      if (!entryAt(s, card)) {
        await changeCard(s, user._id, { _id: card._id, asked_at: card.asked_at ?? null }, { asked_at: s.now() }, 'CardEntryAsked', false)
        await tell(s, undefined, user._id, 'card', null)
        knock(s, user._id)
      }
      const now = await s.db.cards.findOne({ _id: card._id })
      return { entry_at: now && entryAt(s, now) }
    },
  },
  {
    method: 'delete', path: '/auth/card/forgot', who: 'member',
    async run(s) {
      await changeCard(s, s.auth.user._id, { asked_at: { $type: 'date' } }, { asked_at: null }, 'CardEntryStopped')
      await untell(s, undefined, { to: s.auth.user._id, kind: 'card' })
      return (await methodsOf(s)).card
    },
  },
  {
    // An empty name removes it. We keep only a hash and cannot tell the name to anyone.
    method: 'put', path: '/auth/card/secret', who: 'member',
    async run(s) {
      const body = z.strictObject({ secret: z.string().trim().max(80), hint: z.string().trim().max(120).default('') }).parse(s.req.body)
      const { _id: id, display_name, name } = s.auth.user
      const card = await s.db.cards.findOne({ user_id: id })
      if (!card) throw new ApiError('not_found', 'There is no card yet.')
      // While the card is new, the person has just been checked.
      if (card.saved_at && !isConfirmed(s)) throw new ApiError('confirmation_required', 'Please confirm that it is you.')
      const secret = plain(body.secret)
      if (body.secret && secret.length < 2) throw new ApiError('invalid_request', 'The name is too short.')
      if (secret && [display_name, name ?? ''].some((own) => sameName(body.secret, own))) throw new ApiError('secret_known', 'Others know this name.')
      if (secret && plain(body.hint).includes(secret)) throw new ApiError('hint_tells', 'The reminder contains the name itself.')
      let hint: Card['hint'] = null
      if (secret && body.hint) {
        const wrapped_key = newKey(s.config.masterKey, card._id)
        hint = { wrapped_key, sealed: seal(openKey(s.config.masterKey, card._id, wrapped_key), 'hint', body.hint) }
      }
      await changeCard(s, id, { _id: card._id }, { secret_hash: secret ? secretHash(s, id, secret) : null, hint, asked_at: null }, 'CardSecretChanged')
      return (await methodsOf(s)).card
    },
  },
  {
    // The number is shown only now: later we cannot tell it ourselves.
    method: 'post', path: '/auth/card', who: 'member',
    async run(s) {
      const { _id: id } = s.auth.user
      const card = await s.db.cards.findOne({ user_id: id })
      const waited = card?.lost_at && readyAt(card.lost_at) <= s.now()
      // Somebody else holds the card: the owner must be able to stop it at once.
      const threatened = card && entryAt(s, card)
      if (!isConfirmed(s) && !threatened && !((await onlyCard(s)) && (!card?.saved_at || waited))) throw new ApiError('confirmation_required', 'Please confirm that it is you.')
      const at = s.now()
      return {
        card: await s.db.transaction(async (tx) => {
          const number = await makeCard(s, tx, id, at)
          await record(s.db, tx, { chain: userChain(id), type: 'CardMade', actor: { kind: 'user', id }, subject: { kind: 'user', id }, at })
          return number
        }),
      }
    },
  },
  {
    method: 'post', path: '/auth/card/saved', who: 'member',
    async run(s) {
      await s.db.cards.updateOne({ user_id: s.auth.user._id, saved_at: null }, { $set: { saved_at: s.now() } })
    },
  },
  {
    // After a week a new card can be made without the old one. Until then the owner sees a notice and can cancel.
    method: 'post', path: '/auth/card/lost', who: 'member',
    async run(s) {
      if (!(await onlyCard(s))) throw new ApiError('confirmation_required', 'Please confirm that it is you in another way.')
      await changeCard(s, s.auth.user._id, { lost_at: null }, { lost_at: s.now() }, 'CardLost')
      return (await methodsOf(s)).card
    },
  },
  {
    method: 'delete', path: '/auth/card/lost', who: 'member',
    async run(s) {
      await changeCard(s, s.auth.user._id, { lost_at: { $ne: null } }, { lost_at: null }, 'CardFound')
      return (await methodsOf(s)).card
    },
  },
  {
    // What this browser has proven so far.
    method: 'get', path: '/auth/join', who: 'anyone',
    async run(s) {
      const join = await s.db.joins.findOne(joinFilter(s))
      return { email: join?.account ? join.account.label : null, provider: join?.account?.provider ?? null }
    },
  },
  {
    // The outside account on this mailbox belongs to someone else, so the person asks for an account of their own.
    method: 'post', path: '/auth/join/separate', who: 'anyone',
    async run(s) {
      const body = z.object({ language, invite }).parse(s.req.body)
      const join = await takeJoin(s)
      if (!join?.email) throw new ApiError('wrong_code', 'Too much time has passed. Please ask for a new code.')
      const { user, isNew } = await createByEmail(s, body.invite, join.email, body.language)
      await openSession(s, user)
      return { user: showUser(s, user), is_new: isNew }
    },
  },
  {
    method: 'post', path: '/auth/confirm', who: 'member', blocked: true,
    async run(s) {
      const body = z.union([z.object({ code }), z.object({ last_digits: z.string().regex(/^\d{4}$/) }), wholeCard]).parse(s.req.body)
      if ('last_digits' in body) {
        // The account is known already, so four digits are enough, as with a PIN code. There are few attempts a day.
        await limit(s, 'card-last', s.auth.user._id, 6, 24 * 60 * MINUTE)
        const card = await s.db.cards.findOne({ user_id: s.auth.user._id, last_hash: cardHash(s, 'last', `${s.auth.user._id}:${body.last_digits}`) })
        if (!card) throw noCard()
        await cardSeen(s, card)
      } else if (!('code' in body)) {
        await cardSeen(s, (await findCard(s, body, s.auth.user._id)).card)
      } else {
        if (!s.auth.user.email) throw new ApiError('wrong_code', 'This account has no email address.')
        await useCode(s, s.auth.user.email, body.code)
      }
      const at = s.now()
      await s.db.sessions.updateOne({ _id: s.auth.session._id }, { $set: { confirmed_at: at } })
      return { confirmed_until: new Date(at.getTime() + CONFIRMATION_MS) }
    },
  },
  {
    method: 'get', path: '/auth/providers', who: 'anyone',
    async run(s) {
      // Google and Microsoft do not return people to addresses inside a home network.
      const items = s.providers.names.filter((name) => !needsRelay(s) || relayable(s, name))
      return { items, at_home: !items.length && s.providers.names.length > 0, by_invitation: s.config.registration === 'invited' }
    },
  },
  {
    method: 'post', path: '/auth/providers/:provider', who: 'anyone',
    async run(s) {
      const body = z.object({ language, invite }).parse(s.req.body)
      return goToProvider(s, 'sign_in', null, body.language, body.invite)
    },
  },
  {
    // The browser comes here from Google or Microsoft, so the answer is a page, not data.
    method: 'get', path: '/auth/:provider/callback', who: 'anyone',
    async run(s) {
      // The person asked at the home address, and their cookies are there. The way continues where it began.
      if (s.config.phoneOrigin && !atHome(s) && typeof s.req.query.state === 'string' && (await s.db.providerRequests.countDocuments({ _id: sha256(s.req.query.state), at_home: true }))) {
        return s.res.redirect(303, `${s.config.phoneOrigin}/api/v1${s.req.url}`)
      }
      let outcome: Outcome = 'failed'
      try {
        outcome = await returnFromProvider(s)
      } catch (error) {
        console.error(s.res.locals.requestId, mishap(error, true))
      }
      s.res.redirect(303, `${atHome(s) ? s.config.phoneOrigin : s.config.origin}/?sign_in=${outcome}`)
    },
  },
  {
    method: 'post', path: '/auth/confirm/:provider', who: 'member', blocked: true,
    async run(s) {
      const linked = await s.db.identities.findOne({ user_id: s.auth.user._id, provider: providerName.parse(s.req.params.provider) })
      if (!linked) throw new ApiError('not_found', 'Not found.')
      return goToProvider(s, 'confirm', s.auth.user._id, s.auth.user.language)
    },
  },
  {
    method: 'get', path: '/auth/methods', who: 'member', blocked: true,
    run: methodsOf,
  },
  {
    method: 'post', path: '/auth/methods/:provider', who: 'confirmed',
    async run(s) {
      return goToProvider(s, 'link', s.auth.user._id, s.auth.user.language)
    },
  },
  {
    method: 'delete', path: '/auth/methods/:provider', who: 'confirmed',
    async run(s) {
      const provider = providerName.parse(s.req.params.provider)
      const { _id: id } = s.auth.user
      await s.db.transaction(async (tx) => {
        const removed = await s.db.identities.findOneAndDelete({ user_id: id, provider }, { session: tx })
        if (!removed) throw new ApiError('not_found', 'Not found.')
        const user = await s.db.users.findOne({ _id: id }, { session: tx })
        const others = (await s.db.identities.countDocuments({ user_id: id }, { session: tx })) + (await s.db.cards.countDocuments({ user_id: id, saved_at: { $ne: null } }, { session: tx }))
        if (!user?.email && !others) {
          throw new ApiError('last_method', 'This is the only way to sign in. Please add another one first.')
        }
        // Writing to the same chain also stops two removals from running side by side.
        await record(s.db, tx, { chain: userChain(id), type: 'SignInMethodRemoved', actor: { kind: 'user', id }, subject: { kind: 'identity', id: removed._id }, data: { provider }, at: s.now() })
      })
    },
  },
  {
    // The code is sent to the new address with POST /auth/code.
    method: 'post', path: '/auth/email', who: 'confirmed',
    async run(s) {
      const body = z.object({ email, code }).parse(s.req.body)
      await limit(s, 'verify-address', addressOf(s.req), 60, 60 * MINUTE)
      await useCode(s, body.email, body.code)
      const { _id: id } = s.auth.user
      if (!(await setEmail(s, id, body.email))) throw new ApiError('email_taken', 'This address already belongs to another account.')
      return { user: showUser(s, (await s.db.users.findOne({ _id: id }))!) }
    },
  },
  {
    method: 'get', path: '/auth/sessions', who: 'member', blocked: true,
    async run(s) {
      const list = await s.db.sessions.find({ user_id: s.auth.user._id, expires_at: { $gt: s.now() } }).sort({ created_at: -1 }).toArray()
      return { items: list.map((x) => ({ id: x._id, device: x.device, created_at: x.created_at, expires_at: x.expires_at, current: x._id === s.auth.session._id })) }
    },
  },
  {
    method: 'delete', path: '/auth/sessions/:id', who: 'member', blocked: true,
    async run(s) {
      const id = s.req.params.id === 'current' ? s.auth.session._id : String(s.req.params.id)
      const me = s.auth.user._id
      // Without a card, email, or anything else there would be no way back.
      if (id === s.auth.session._id && (await onlyCard(s)) && !(await s.db.cards.countDocuments({ user_id: me, saved_at: { $ne: null } }))) {
        const leaving = z.object({ without_card: z.boolean().default(false), unsent: z.boolean().default(false) }).parse(s.req.body ?? {})
        // Someone only looked in: there is nothing to come back to, so nothing is left behind and nothing is asked.
        const empty = !leaving.unsent && !(await s.db.memories.countDocuments({ owner_id: me })) && !(await s.db.bonds.countDocuments({ users: me }))
        if (empty) return removeAccount(s)
        if (!leaving.without_card) throw new ApiError('card_first', 'Please keep the number of your card first, or you will not be able to return.')
      }
      await s.db.transaction(async (tx) => {
        const { deletedCount } = await s.db.sessions.deleteOne({ _id: id, user_id: s.auth.user._id }, { session: tx })
        if (!deletedCount) throw new ApiError('not_found', 'Not found.')
        await record(s.db, tx, { chain: userChain(s.auth.user._id), type: 'SignedOut', actor: { kind: 'user', id: s.auth.user._id }, subject: { kind: 'session', id }, at: s.now() })
      })
      if (id === s.auth.session._id) setCookie(s, s.res, sessionCookie(s.config), '', 0)
    },
  },
  {
    method: 'get', path: '/me', who: 'member', blocked: true,
    async run(s) {
      return { user: showUser(s, s.auth.user), reported: await reportedTo(s, s.auth.user._id), confirmed_until: new Date(s.auth.session.confirmed_at.getTime() + CONFIRMATION_MS) }
    },
  },
  {
    method: 'patch', path: '/me', who: 'member',
    async run(s) {
      const { version } = z.object({ version: z.number().int() }).parse(s.req.body)
      const { version: _, ...rest } = s.req.body
      const change = profileChange.parse(rest)
      const user = await s.db.transaction(async (tx) => {
        const updated = await s.db.users.findOneAndUpdate(
          { _id: s.auth.user._id, version },
          { $set: change, $inc: { version: 1 } },
          { returnDocument: 'after', session: tx },
        )
        if (!updated) throw new ApiError('version_conflict', 'The profile was changed on another device. Please reload it.')
        await record(s.db, tx, { chain: userChain(updated._id), type: 'ProfileChanged', actor: { kind: 'user', id: updated._id }, subject: { kind: 'user', id: updated._id }, data: { fields: Object.keys(change).sort() }, at: s.now() })
        return updated
      })
      return { user: showUser(s, user) }
    },
  },
  {
    method: 'get', path: '/me/events', who: 'member', blocked: true,
    async run(s) {
      const q = z.object({ limit: z.coerce.number().int().min(1).max(100).default(20), cursor: z.coerce.number().int().positive().optional() }).parse(s.req.query)
      const list = await s.db.events
        .find({ chain: userChain(s.auth.user._id), ...(q.cursor ? { seq: { $lt: q.cursor } } : {}) })
        .sort({ seq: -1 })
        .limit(q.limit + 1)
        .toArray()
      const items = list.slice(0, q.limit)
      return {
        items: items.map((e) => ({ id: e._id, seq: e.seq, type: e.type, actor: e.actor.kind, data: e.data, at: e.at })),
        next_cursor: list.length > q.limit ? items.at(-1)!.seq : null,
      }
    },
  },
  {
    method: 'delete', path: '/me', who: 'confirmed', blocked: true,
    async run(s) {
      await mustBeHere(s)
      await removeAccount(s)
    },
  },
]
