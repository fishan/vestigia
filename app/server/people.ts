import type { ClientSession, Filter } from 'mongodb'
import { z } from 'zod'
import { aboutOf, avatarsOf, greetingOf, photosOf, treeOf } from './about.ts'
import { circlesOf, leaveCircles, meetInCircles, partInCircles, together } from './circles.ts'
import { hmac, newId, newToken, sha256 } from './crypto.ts'
import { agentsFor, removeAgents } from './agents.ts'
import type { Ask, Memory } from './db.ts'
import { record, userChain } from './events.ts'
import { countUse, sentToday } from './fair.ts'
import { addressOf, ApiError, limit, type Core, type Guest, type Member, type Route } from './http.ts'
import { plan, textsOf } from './assistant.ts'
import { dropNotes } from './notes.ts'
import { understands } from './ai/speech.ts'
import { checkSent, onlySound, listeningOf, openMemory, readBody, removeErasedFiles, sendRecording, showShared, TYPES } from './memories.ts'
import { lineOf, questionOf } from './recordings.ts'
import { knock, tell, untell } from './news.ts'
import { leaveKeeping } from './legacy.ts'
import { spokenIds, takeSpoken, unsend, type Sent } from './sent.ts'
import { newKey, open, openKey, putFile, seal } from './vault.ts'

/**
 * People who know each other. Nobody can be searched for: a connection begins with an invitation handed over personally,
 * by link or by QR code, or with a request from someone who was shown the card "Be friends with me". The connection itself opens nothing. It only lets both ask questions and choose each other
 * when they share a story.
 */
const DAY = 24 * 3_600_000
const INVITE_MS = 14 * DAY
const MAX_PEOPLE = 200
const MAX_WAITING = 10
const MAX_OWN = 30
const REQUEST_MS = 90 * DAY
const MAX_REQUESTS = 50
const id = z.uuid()
const missing = () => new ApiError('not_found', 'Not found.')

export const pairOf = (a: string, b: string) => (a < b ? `${a}:${b}` : `${b}:${a}`)
export const areClose = async (s: Core, a: string, b: string, tx?: ClientSession) => Boolean(await s.db.bonds.countDocuments({ _id: pairOf(a, b) }, { session: tx }))

export const bondNoteKey = (s: Core, bondId: string, userId: string, wrapped: string) => openKey(s.config.masterKey, `bond-note:${bondId}:${userId}`, wrapped)
const readNote = (s: Core, bond: { _id: string; notes?: Record<string, { wrapped_key: string; sealed: string }> }, userId: string) => {
  const entry = bond.notes?.[userId]
  if (!entry) return { note: '' }
  const text = entry.sealed ? (open(bondNoteKey(s, bond._id, userId, entry.wrapped_key), 'note', entry.sealed) as string) : ''
  return { note: text }
}

export async function peopleOf(s: Core, userId: string) {
  const bonds = await s.db.bonds.find({ users: userId }).sort({ created_at: 1 }).toArray()
  const others = bonds.map((b) => b.users.find((u) => u !== userId)!)
  const users = await s.db.users.find({ _id: { $in: others } }, { projection: { display_name: 1 } }).toArray()
  return others.flatMap((other, i) => {
    const user = users.find((u) => u._id === other)
    return user ? [{ id: other, name: user.display_name, since: bonds[i]!.created_at, ...readNote(s, bonds[i]!, userId) }] : []
  })
}

// ---- Questions

const MAX_VOICE = 4 * 1024 ** 2
export const askKey = (s: Core, a: Pick<Ask, '_id' | 'wrapped_key'>) => openKey(s.config.masterKey, a._id, a.wrapped_key)
export const askPath = (a: Pick<Ask, '_id'>) => `asks/${a._id}`
export const askWords = (s: Core, a: Ask) => open(askKey(s, a), 'ask', a.sealed) as string

/** With a question goes its recording. */
export async function dropAsks(s: Core, tx: ClientSession | undefined, which: Filter<Ask>) {
  const list = await s.db.asks.find(which, { session: tx }).toArray()
  if (!list.length) return 0
  const spoken = list.filter((a) => a.voice)
  if (spoken.length) {
    const byOwner = new Map<string, number>()
    for (const a of spoken) byOwner.set(a.from, (byOwner.get(a.from) ?? 0) + a.voice!.size)
    for (const [owner, size] of byOwner) {
      if (size > 0) await s.db.users.updateOne({ _id: owner }, [{ $set: { used_bytes: { $max: [0, { $subtract: ['$used_bytes', size] }] } } }], { session: tx })
    }
    const spokenIdsList = spoken.map((a) => a._id)
    await s.db.erasures.bulkWrite(spokenIdsList.map((a) => ({ updateOne: { filter: { _id: `asks/${a}` }, update: { $set: { _id: `asks/${a}` } }, upsert: true } })), { session: tx })
    await s.db.jobs.deleteMany({ memory_id: { $in: spokenIdsList }, kind: 'ask' }, { session: tx })
    await s.db.media.updateMany({ 'stories.id': { $in: list.flatMap((a) => a.answer ?? []) }, 'question_voice.ask': { $in: spokenIdsList } }, { $unset: { question_voice: true } }, { session: tx })
  }
  return (await s.db.asks.deleteMany({ _id: { $in: list.map((a) => a._id) } }, { session: tx })).deletedCount
}
/** What was asked with the answer that is being erased. */
export const dropAnswered = (s: Core, tx: ClientSession, memoryId: string) => dropAsks(s, tx, { answer: memoryId })

/** The person has recorded an answer. The one who asked hears it only after the owner opens the story to them. */
export async function answerAsk(s: Core, tx: ClientSession, memory: Memory, askId: string): Promise<{ text: string; voice?: { ask: string; from: string } } | null> {
  const ask = await s.db.asks.findOneAndUpdate({ _id: askId, to: memory.owner_id, answer: null, circle: memory.circle ?? { $exists: false } }, { $set: { answer: memory._id } }, { session: tx })
  if (!ask) return null
  await untell(s, tx, { subject: ask._id })
  // A question the person brought from a conversation is nobody else's.
  if (ask.from === ask.to) return { text: askWords(s, ask) }
  // Whoever may hear this story already learns that the answer is in it.
  if (memory.access.people?.some((p) => p.id === ask.from)) {
    await untell(s, tx, { to: ask.from, kind: 'story', subject: memory._id })
    await tell(s, tx, ask.from, 'story', memory.owner_id, memory._id)
  }
  const from = (await s.db.users.findOne({ _id: ask.from }, { session: tx }))?.display_name ?? (await s.db.agents.findOne({ _id: ask.from }, { session: tx }))?.name
  return { text: `${from ? `${from}: ` : ''}${askWords(s, ask) || '…'}`, ...(ask.voice ? { voice: { ask: ask._id, from: ask.from } } : {}) }
}

/** Swindlers lead people away to other places. A question about life needs neither links nor phone or card numbers. */
export const LEADS_AWAY = /:\/\/|www\.|@|(?:\d[\s()+-]*){10,}/i

/** A question asked with the voice: the recording is the raw body, and the header holds its SHA-256, so damage on the way is noticed at once. */
export async function putSpokenAsk(s: Member, ask: Pick<Ask, 'to' | 'about' | 'circle'>, mime: string, duration_ms: number) {
  const me = s.auth.user._id
  const sound = await readBody(s, MAX_VOICE)
  checkSent(s.req, sound)
  onlySound(sound)
  if ((await sentToday(s, me)) + sound.length > s.config.dayBytes) throw new ApiError('quota_exceeded', 'There is no space left.')
  const space = { _id: me, $expr: { $lte: [{ $add: ['$used_bytes', sound.length] }, '$quota_bytes'] } }
  if (!(await s.db.users.countDocuments(space))) throw new ApiError('quota_exceeded', 'There is no space left.')
  if ((await s.storage.free()) - sound.length < s.config.minFreeBytes) throw new ApiError('quota_exceeded', 'There is no space left.')
  const at = s.now()
  const _id = newId(at.getTime())
  const wrapped_key = newKey(s.config.masterKey, _id)
  const key = askKey(s, { _id, wrapped_key })
  const file = await putFile(s.storage, key, askPath({ _id }), (async function* () { yield sound })())
  try {
    await s.db.transaction(async (tx) => {
      const { matchedCount } = await s.db.users.updateOne({ _id: me, $expr: { $lte: [{ $add: ['$used_bytes', file.size] }, '$quota_bytes'] } }, { $inc: { used_bytes: file.size } }, { session: tx })
      if (!matchedCount) throw new ApiError('quota_exceeded', 'There is no space left.')
      await s.db.asks.insertOne({ _id, from: me, ...ask, answer: null, voice: { mime, duration_ms, ...file }, wrapped_key, sealed: seal(key, 'ask', ''), created_at: at }, { session: tx })
      await countUse(s, tx, me, { sent: file.size })
    })
  } catch (error) {
    await unsend(s, askPath({ _id }))
    throw error
  }
  return _id
}

/** A question in words. If it was dictated, the voice goes with it: see sent.ts. */
export async function putAsk(s: Core, ask: Pick<Ask, 'from' | 'to' | 'about' | 'circle'> & { text: string }, spoken: Sent | null = null) {
  const { text, ...rest } = ask
  if (LEADS_AWAY.test(text)) throw new ApiError('no_contacts', 'Links, addresses, and long numbers cannot be sent in a question.')
  const _id = newId(s.now().getTime())
  const wrapped_key = newKey(s.config.masterKey, _id)
  const key = openKey(s.config.masterKey, _id, wrapped_key)
  const doc: Ask = { _id, ...rest, answer: null, wrapped_key, sealed: seal(key, 'ask', text), created_at: s.now() }
  if (!spoken) { await s.db.asks.insertOne(doc); return _id }
  const { sound, mime, duration_ms, gone } = spoken
  const file = await putFile(s.storage, key, askPath({ _id }), (async function* () { yield sound })())
  try {
    await s.db.transaction(async (tx) => {
      await gone(tx)
      const { matchedCount } = await s.db.users.updateOne({ _id: ask.from, $expr: { $lte: [{ $add: ['$used_bytes', file.size] }, '$quota_bytes'] } }, { $inc: { used_bytes: file.size } }, { session: tx })
      if (!matchedCount) throw new ApiError('quota_exceeded', 'There is no space left.')
      await s.db.asks.insertOne({ ...doc, voice: { mime, duration_ms, ...file } }, { session: tx })
    })
  } catch (error) { await unsend(s, askPath({ _id })); throw error }
  return _id
}

/** How this person sees questions: with the names of those close to them and of their own AI, and only the stories they may open. */
async function lookAt(s: Member, asks: Ask[]) {
  const me = s.auth.user._id
  const [agents, people] = await Promise.all([s.db.agents.find({ user_id: me, expires_at: null }).toArray(), peopleOf(s, me)])
  const agentOf = (from: string) => agents.find((a) => a._id === from)
  const nameOf = (user: string) => (user === me ? '' : people.find((p) => p.id === user)?.name ?? agentOf(user)?.name)
  const memories = await s.db.memories.find({ _id: { $in: asks.flatMap((a) => [a.about, a.answer]).filter((m) => m !== null) }, status: 'saved' }).toArray()
  /** Only what this person may open anyway. */
  const opened = (memoryId: string | null) => memories.find((m) => m._id === memoryId && (m.owner_id === me || m.access.people?.some((p) => p.id === me)))
  const seen = (memoryId: string | null) => { const m = opened(memoryId); return m ? { id: m._id, title: m.title, heard: m.owner_id === me || Boolean(m.access.people?.find((p) => p.id === me)?.heard_at) } : null }
  const view = (a: Ask, person: string) => ({ id: a._id, own: a.from === a.to, text: askWords(s, a), voice: a.voice ? { duration_ms: a.voice.duration_ms } : null, person: { id: person, name: nameOf(person)! }, ai: agentOf(person) ? { sees_new: Boolean(agentOf(person)!.fresh_from) } : null, about: seen(a.about), at: a.created_at })
  return { nameOf, opened, seen, view }
}

/** What was asked in a family conversation is seen there. */
const ALONE = { circle: { $exists: false } }
/** Stories opened to me, without the replies in conversations where I am: those are heard there. */
const openToMe = async (s: Member) => ({ circle: { $nin: await circlesOf(s, s.auth.user._id) }, 'access.people.id': s.auth.user._id })

async function asksOf(s: Member) {
  const me = s.auth.user._id
  const asks = await s.db.asks.find({ ...ALONE, $or: [{ to: me }, { from: me }] }).sort({ _id: -1 }).limit(200).toArray()
  const { nameOf, seen, view } = await lookAt(s, asks)
  return {
    to_me: asks.filter((a) => a.to === me && !a.answer && nameOf(a.from) !== undefined).map((a) => view(a, a.from)),
    answered_to_me: asks.filter((a) => a.to === me && a.answer && nameOf(a.from) !== undefined).map((a) => ({ ...view(a, a.from), answer: seen(a.answer) })),
    // Whether an answer has been recorded but not shared stays the business of its author.
    from_me: asks.filter((a) => a.from === me && a.to !== me && nameOf(a.to)).map((a) => ({ ...view(a, a.to), answer: seen(a.answer) })),
  }
}

/** One question with its answer, if this person may hear it. */
async function oneAsk(s: Member) {
  const me = s.auth.user._id
  const ask = await s.db.asks.findOne({ _id: String(s.req.params.id), ...ALONE, $or: [{ to: me }, { from: me }] })
  if (!ask) throw missing()
  const mine = ask.from === me && ask.to !== me
  const { nameOf, opened, seen, view } = await lookAt(s, [ask])
  const person = mine ? ask.to : ask.from
  if (nameOf(person) === undefined) throw missing()
  const story = opened(ask.answer)
  const files = story ? await lineOf(s, story._id) : []
  const words = askWords(s, ask)
  // Older answers remember only the words of the question.
  const file = files.find((f) => f.ask === ask._id) ?? files.find((f) => f.question_voice?.ask === ask._id) ?? files.find((f) => words && questionOf(s, f)?.endsWith(words))
  return {
    ...view(ask, person), mine, answer: seen(ask.answer),
    // The one who asked learns only about an answer that has been opened to them.
    answered: Boolean(ask.answer) && (!mine || Boolean(story)),
    recording: file ? { id: file._id, kind: file.kind, duration_ms: file.duration_ms, listening: listeningOf(file), words: (await textsOf(s, story!)).get(file._id) ?? null } : null,
  }
}

/** What has passed between the two, for the list of close people. */
async function withCounts(s: Member) {
  const me = s.auth.user._id
  const people = await peopleOf(s, me)
  const ids = people.map((p) => p.id)
  const [stories, { to_me, from_me }, avatars] = await Promise.all([
    s.db.memories.find({ status: 'saved', $or: [{ owner_id: { $in: ids }, ...(await openToMe(s)) }, { owner_id: me, 'access.people.id': { $in: ids } }] }, { projection: { owner_id: 1, 'access.people': 1 } }).toArray(),
    asksOf(s),
    avatarsOf(s, ids),
  ])
  return people.map((p) => {
    const theirs = stories.filter((m) => m.owner_id === p.id)
    return {
      ...p,
      avatar: avatars.get(p.id) ?? null,
      stories: theirs.length,
      fresh: theirs.filter((m) => !m.access.people?.find((x) => x.id === me)?.heard_at).length,
      open: stories.filter((m) => m.owner_id === me && m.access.people?.some((x) => x.id === p.id)).length,
      waiting: from_me.filter((a) => a.person.id === p.id && !a.answer).length,
      asks: to_me.filter((a) => a.person.id === p.id).length,
    }
  })
}

/** Everything between me and one person close to me: their stories, mine, and the questions of both. */
async function personPage(s: Member) {
  const me = s.auth.user._id
  const person = (await peopleOf(s, me)).find((p) => p.id === s.req.params.person)
  if (!person) throw missing()
  const [theirs, mine, asks, answered] = await Promise.all([
    s.db.memories.find({ owner_id: person.id, status: 'saved', ...(await openToMe(s)) }).sort({ _id: -1 }).limit(300).toArray(),
    s.db.memories.find({ owner_id: me, status: 'saved' }, { projection: { title: 1, recorded_at: 1, 'access.people': 1 } }).sort({ _id: -1 }).limit(1000).toArray(),
    asksOf(s),
    s.db.asks.find({ from: person.id, to: me, answer: { $ne: null }, ...ALONE }).sort({ _id: -1 }).limit(100).toArray(),
  ])
  const given = (m: Pick<Memory, 'access'>) => m.access.people?.find((p) => p.id === person.id)
  return {
    person,
    about: await aboutOf(s, person.id, true),
    tree: await treeOf(s, person.id, me),
    greeting: await greetingOf(s, person.id, true),
    photos: await photosOf(s, person.id, true),
    stories: await showShared(s, theirs),
    mine: mine.map((m) => ({ id: m._id, title: m.title, recorded_at: m.recorded_at, open: Boolean(given(m)), heard_at: given(m)?.heard_at ?? null, sign: given(m)?.sign ?? null })),
    from_me: asks.from_me.filter((a) => a.person.id === person.id),
    answered: answered.flatMap((a) => {
      const m = mine.find((x) => x._id === a.answer)
      return m ? [{ id: a._id, text: askWords(s, a), voice: a.voice ? { duration_ms: a.voice.duration_ms } : null, answer: { id: m._id, title: m.title }, open: Boolean(given(m)) }] : []
    }),
  }
}

// ---- Who may listen to a story

async function accessOf(s: Core, memory: Memory) {
  const [close, asks] = await Promise.all([peopleOf(s, memory.owner_id), s.db.asks.find({ answer: memory._id }).toArray()])
  // Those who hear it in a family conversation may not be close to the author, but the author sees them all the same.
  const others = (memory.access.people ?? []).filter((p) => !close.some((c) => c.id === p.id)).map((p) => p.id)
  const people = [...close, ...(await s.db.users.find({ _id: { $in: others } }, { projection: { display_name: 1 } }).toArray()).map((u) => ({ id: u._id, name: u.display_name }))]
  return {
    agents: await agentsFor(s, memory),
    people: people.map(({ id: person, name }) => {
      const given = memory.access.people?.find((p) => p.id === person)
      return { id: person, name, open: Boolean(given), heard_at: given?.heard_at ?? null, sign: given?.sign ?? null, waiting: !given && asks.some((a) => a.from === person) }
    }),
  }
}

/** Opens a story to one person or closes it, and returns it if anything has changed. `news`: whether to tell them. */
export async function setAccess(s: Core, tx: ClientSession, memoryId: string, person: string, allow: boolean, news = true) {
  const at = s.now()
  const m = await s.db.memories.findOneAndUpdate(
    { _id: memoryId, status: 'saved', 'access.people.id': allow ? { $ne: person } : person },
    allow ? { $push: { 'access.people': { id: person, at, heard_at: null } } } : { $pull: { 'access.people': { id: person } } },
    { returnDocument: 'after', session: tx },
  )
  if (!m) return null
  await record(s.db, tx, { chain: userChain(m.owner_id), type: allow ? 'MemoryShared' : 'MemoryUnshared', actor: { kind: 'user', id: m.owner_id }, subject: { kind: 'memory', id: m._id }, data: { person }, at })
  if (allow && news) await tell(s, tx, person, 'story', m.owner_id, m._id)
  if (!allow) await untell(s, tx, { to: person, subject: m._id })
  return m
}

async function changeAccess(s: Member, allow: boolean) {
  const memory = await openMemory(s, s.req.params.id)
  const person = id.parse(s.req.params.person)
  const me = s.auth.user._id
  const changed = await s.db.transaction(async (tx) => {
    if (allow && !(await areClose(s, me, person, tx)) && !(await together(s, memory.circle, me, person, tx))) throw missing()
    return setAccess(s, tx, memory._id, person, allow)
  })
  if (changed && allow) knock(s, person)
  return accessOf(s, changed ?? (await openMemory(s, memory._id)))
}

// ---- Parting

/** Everything the two could see of each other closes at the same moment, in both directions. */
async function part(s: Core, tx: ClientSession, a: string, b: string) {
  const bondId = pairOf(a, b)
  const { deletedCount } = await s.db.bonds.deleteOne({ _id: bondId }, { session: tx })
  await dropNotes(s, tx, { kind: 'person', of: bondId })
  await partInCircles(s, tx, a, b)
  for (const [owner, other] of [[a, b], [b, a]] as const) {
    await s.db.memories.updateMany({ owner_id: owner, 'access.people.id': other }, { $pull: { 'access.people': { id: other } } }, { session: tx })
    await s.db.collections.updateMany({ owner_id: owner, people: other }, { $pull: { people: other } }, { session: tx })
    await s.db.abouts.updateOne({ _id: owner }, { $pull: { tree_shared_with: other } }, { session: tx })
    await dropAsks(s, tx, { from: owner, to: other })
    await untell(s, tx, { from: owner, to: other })
    await leaveKeeping(s, tx, owner, other)
  }
  return deletedCount > 0
}

/** For a deleted account. */
export async function leaveEveryone(s: Core, tx: ClientSession, userId: string) {
  await leaveCircles(s, tx, userId)
  for (const b of await s.db.bonds.find({ users: userId }, { session: tx }).toArray()) await part(s, tx, b.users[0]!, b.users[1]!)
  await s.db.invites.deleteMany({ from: userId }, { session: tx })
  await s.db.friendRequests.deleteMany({ $or: [{ from: userId }, { to: userId }] }, { session: tx })
  await s.db.friendCards.deleteOne({ _id: userId }, { session: tx })
  await dropAsks(s, tx, { from: userId })
  await s.db.readings.deleteMany({ user_id: userId }, { session: tx })
  await s.db.treeLinks.deleteMany({ user_id: userId }, { session: tx })
  await untell(s, tx, { from: userId })
  await untell(s, tx, { to: userId })
  await s.db.devices.deleteMany({ user_id: userId }, { session: tx })
  await removeAgents(s, tx, (await s.db.agents.find({ user_id: userId }, { session: tx }).toArray()).map((a) => a._id))
}

// ---- Meeting

async function haveRoom(s: Core, ...users: string[]) {
  for (const user of users) if ((await s.db.bonds.countDocuments({ users: user })) >= MAX_PEOPLE) throw new ApiError('too_many_requests', 'There are too many people in the list.')
}

async function befriend(s: Core, tx: ClientSession, me: string, other: string) {
  const _id = pairOf(me, other)
  const at = s.now()
  await s.db.bonds.insertOne({ _id, users: _id.split(':'), created_at: at }, { session: tx })
  await s.db.friendRequests.deleteMany({ _id: { $in: [`${me}:${other}`, `${other}:${me}`] } }, { session: tx })
  for (const [from, to] of [[me, other], [other, me]] as const) await untell(s, tx, { from, to, kind: 'friend' })
  await meetInCircles(s, tx, me, other)
  await tell(s, tx, other, 'friends', me)
  for (const user of [me, other]) await record(s.db, tx, { chain: userChain(user), type: 'PersonAdded', actor: { kind: 'user', id: me }, subject: { kind: 'user', id: user === me ? other : me }, at })
}

/** The same card is shown every time, so its code follows from the number of the card and is not stored. */
async function friendCard(s: Member, renew: boolean) {
  const _id = s.auth.user._id
  const turn = ((await s.db.friendCards.findOne({ _id }))?.turn ?? 0) + (renew ? 1 : 0)
  const value = hmac(s.config.secret, `friend-card:${_id}:${turn}`).slice(0, 32)
  await s.db.friendCards.updateOne({ _id }, { $set: { token_hash: sha256(value), turn } }, { upsert: true })
  return { link: `${s.config.phoneOrigin ?? s.config.origin}/#friend=${value}` }
}

async function whoseFriendCard(s: Guest) {
  await limit(s, 'invite-look', addressOf(s.req), 60, 3_600_000)
  const card = await s.db.friendCards.findOne({ token_hash: sha256(token.parse(s.req.body).token) })
  const user = card && (await s.db.users.findOne({ _id: card._id }))
  if (!user) throw new ApiError('friend_card_old', 'This card no longer works.')
  return user
}

async function requestsTo(s: Member) {
  const list = await s.db.friendRequests.find({ to: s.auth.user._id, refused: false, expires_at: { $gt: s.now() } }).sort({ created_at: 1 }).toArray()
  const users = await s.db.users.find({ _id: { $in: list.map((r) => r.from) } }, { projection: { display_name: 1 } }).toArray()
  return { items: list.flatMap((r) => { const user = users.find((u) => u._id === r.from); return user ? [{ id: r.from, name: user.display_name, at: r.created_at }] : [] }) }
}

async function invited(s: Guest, token: string) {
  const invite = await s.db.invites.findOne({ _id: sha256(token), expires_at: { $gt: s.now() } })
  const mine = invite && (!invite.for || invite.for === s.auth?.user._id)
  // The first person of all is invited by nobody.
  if (mine && invite.from === null) return null
  const from = mine && (await s.db.users.findOne({ _id: invite.from! }))
  if (!from) throw new ApiError('invite_used', 'This invitation has already been used or has expired.')
  return from
}

const token = z.object({ token: z.string().min(20).max(100) })

const whom = z.strictObject({ to: id, about: id.nullable().default(null) })
async function mayAsk(s: Member, { to, about }: z.infer<typeof whom>) {
  const from = s.auth.user._id
  if (!(await areClose(s, from, to))) throw missing()
  if (about && !(await s.db.memories.countDocuments({ _id: about, owner_id: to, status: 'saved', 'access.people.id': from }))) throw missing()
  // An older person must not be buried under questions.
  if ((await s.db.asks.countDocuments({ from, to, answer: null })) >= MAX_WAITING) throw new ApiError('enough_questions', 'There are already several questions waiting for an answer.')
  await limit(s, 'ask', from, 50, DAY)
}
async function asked(s: Member, to: string, _id: string) {
  await tell(s, undefined, to, 'question', s.auth.user._id, _id)
  knock(s, to)
  return asksOf(s)
}
export const peopleRoutes: Route[] = [
  {
    method: 'get', path: '/people', who: 'member',
    async run(s) {
      return { items: await withCounts(s) }
    },
  },
  { method: 'get', path: '/people/:person', who: 'member', run: personPage },
  {
    // One invitation is for one person, so a link that was passed on lets in nobody else.
    method: 'post', path: '/invites', who: 'member',
    async run(s) {
      const from = s.auth.user._id
      await limit(s, 'invite', from, 30, DAY)
      const value = newToken()
      const expires_at = new Date(s.now().getTime() + INVITE_MS)
      await s.db.invites.insertOne({ _id: sha256(value), from, expires_at })
      // In development the page may be open at an address that only this computer understands.
      return { link: `${s.config.phoneOrigin ?? s.config.origin}/#invite=${value}`, expires_at }
    },
  },
  {
    // Whoever holds the invitation sees who it is from, even before signing in.
    method: 'post', path: '/invites/look', who: 'anyone',
    async run(s) {
      await limit(s, 'invite-look', addressOf(s.req), 60, 3_600_000)
      const from = await invited(s, token.parse(s.req.body).token)
      const me = s.auth?.user._id
      if (!from) return { name: '', state: me ? 'entered' : 'open' }
      return { name: from.display_name, state: from._id === me ? 'own' : me && (await areClose(s, me, from._id)) ? 'close' : 'new' }
    },
  },
  {
    method: 'post', path: '/invites/accept', who: 'member',
    async run(s) {
      const body = token.parse(s.req.body)
      const me = s.auth.user._id
      const from = await invited(s, body.token)
      if (!from || from._id === me) throw new ApiError('invalid_request', 'This is your own invitation.')
      await haveRoom(s, me, from._id)
      await s.db.transaction(async (tx) => {
        if (await areClose(s, me, from._id, tx)) return
        const { deletedCount } = await s.db.invites.deleteOne({ _id: sha256(body.token) }, { session: tx })
        if (!deletedCount) throw new ApiError('invite_used', 'This invitation has already been used or has expired.')
        await befriend(s, tx, me, from._id)
      })
      knock(s, from._id)
      return { person: { id: from._id, name: from.display_name } }
    },
  },
  { method: 'get', path: '/friend-card', who: 'member', run: (s) => friendCard(s, false) },
  // A card that has got to the wrong people stops working when a new one is made.
  { method: 'post', path: '/friend-card', who: 'member', run: (s) => friendCard(s, true) },
  {
    method: 'post', path: '/friends/look', who: 'anyone',
    async run(s) {
      const user = await whoseFriendCard(s)
      const me = s.auth?.user._id
      const state = !me ? 'new' : me === user._id ? 'own' : (await areClose(s, me, user._id)) ? 'close' : (await s.db.friendRequests.countDocuments({ _id: `${me}:${user._id}` })) ? 'asked' : 'new'
      return { name: user.display_name, state }
    },
  },
  {
    // The owner of the card decides. A refusal is not shown to the one who asked.
    method: 'post', path: '/friends/ask', who: 'member',
    async run(s) {
      const other = (await whoseFriendCard(s))._id
      const me = s.auth.user._id
      if (other === me) throw new ApiError('invalid_request', 'This is your own card.')
      if (await areClose(s, me, other)) return { state: 'close' }
      await limit(s, 'friend-ask', me, 20, DAY)
      const back = await s.db.friendRequests.findOne({ _id: `${other}:${me}`, refused: false, expires_at: { $gt: s.now() } })
      if (back) {
        await haveRoom(s, me, other)
        await s.db.transaction(async (tx) => { if (!(await areClose(s, me, other, tx))) await befriend(s, tx, me, other) })
        knock(s, other)
        return { state: 'close' }
      }
      if ((await s.db.friendRequests.countDocuments({ to: other, refused: false })) >= MAX_REQUESTS) throw new ApiError('too_many_requests', 'This person has many requests already.')
      const at = s.now()
      // After refusing somebody a person may change their mind and ask first.
      await s.db.friendRequests.deleteOne({ _id: `${other}:${me}` })
      const { upsertedCount } = await s.db.friendRequests.updateOne({ _id: `${me}:${other}` }, { $setOnInsert: { from: me, to: other, refused: false, created_at: at, expires_at: new Date(at.getTime() + REQUEST_MS) } }, { upsert: true })
      if (upsertedCount) {
        await tell(s, undefined, other, 'friend', me)
        knock(s, other)
      }
      return { state: 'asked' }
    },
  },
  { method: 'get', path: '/friends/requests', who: 'member', run: requestsTo },
  {
    method: 'post', path: '/friends/requests/:person', who: 'member',
    async run(s) {
      const person = id.parse(s.req.params.person)
      const me = s.auth.user._id
      await haveRoom(s, me, person)
      await s.db.transaction(async (tx) => {
        const { deletedCount } = await s.db.friendRequests.deleteOne({ _id: `${person}:${me}`, refused: false }, { session: tx })
        if (!deletedCount) throw missing()
        if (!(await areClose(s, me, person, tx))) await befriend(s, tx, me, person)
      })
      knock(s, person)
      return requestsTo(s)
    },
  },
  {
    method: 'delete', path: '/friends/requests/:person', who: 'member',
    async run(s) {
      await s.db.friendRequests.updateOne({ _id: `${id.parse(s.req.params.person)}:${s.auth.user._id}` }, { $set: { refused: true } })
      await untell(s, undefined, { from: id.parse(s.req.params.person), to: s.auth.user._id, kind: 'friend' })
      return requestsTo(s)
    },
  },
  {
    // The other person is not told: they simply no longer find each other in their lists.
    method: 'delete', path: '/people/:person', who: 'member',
    async run(s) {
      const person = id.parse(s.req.params.person)
      const me = s.auth.user._id
      await s.db.transaction(async (tx) => {
        if (await part(s, tx, me, person)) await record(s.db, tx, { chain: userChain(me), type: 'PersonRemoved', actor: { kind: 'user', id: me }, subject: { kind: 'user', id: person }, at: s.now() })
      })
    },
  },
  {
    // A private reminder about who this close person is; never visible to the other person.
    method: 'put', path: '/people/:person/note', who: 'member',
    async run(s) {
      const person = id.parse(s.req.params.person)
      const me = s.auth.user._id
      const bondId = pairOf(me, person)
      const bond = await s.db.bonds.findOne({ _id: bondId })
      if (!bond) throw missing()
      const note = z.strictObject({ note: z.string().trim().max(300) }).parse(s.req.body).note
      if (!note) {
        await s.db.bonds.updateOne({ _id: bondId }, { $unset: { [`notes.${me}`]: true } })
        return { note: '' }
      }
      const wrapped_key = bond.notes?.[me]?.wrapped_key ?? newKey(s.config.masterKey, `bond-note:${bondId}:${me}`)
      const key = bondNoteKey(s, bondId, me, wrapped_key)
      await s.db.bonds.updateOne({ _id: bondId }, { $set: { [`notes.${me}`]: { wrapped_key, sealed: seal(key, 'note', note) } } })
      return { note }
    },
  },
  {
    method: 'get', path: '/asks', who: 'member',
    run: asksOf,
  },
  { method: 'get', path: '/asks/:id', who: 'member', run: oneAsk },
  {
    method: 'post', path: '/asks', who: 'member',
    async run(s) {
      const { notes, ...body } = whom.extend({ text: z.string().trim().min(3).max(2000), notes: spokenIds }).parse(s.req.body)
      await mayAsk(s, body)
      const _id = await putAsk(s, { from: s.auth.user._id, ...body }, await takeSpoken(s, notes))
      await removeErasedFiles(s)
      return asked(s, body.to, _id)
    },
  },
  {
    method: 'post', path: '/asks/voice', who: 'member',
    async run(s) {
      const { duration_ms, ...body } = whom.extend({ duration_ms: z.coerce.number().int().min(300).max(5 * 60_000) }).parse(s.req.query)
      const mime = z.enum(TYPES.audio).parse(s.req.headers['content-type'])
      await mayAsk(s, body)
      const _id = await putSpokenAsk(s, body, mime, duration_ms)
      if (understands(s, s.auth.user.speech_language ?? s.auth.user.language)) await plan(s, undefined, { _id, owner_id: s.auth.user._id }, 'ask', null, true)
      return asked(s, body.to, _id)
    },
  },
  {
    // Heard only by the one who asked and the one who was asked, or by everyone in the family conversation where it was asked.
    method: 'get', path: '/asks/:id/voice', who: 'member',
    async run(s) {
      const me = s.auth.user._id
      const ask = await s.db.asks.findOne({ _id: String(s.req.params.id) })
      const mine = ask && (ask.from === me || ask.to === me || ((await together(s, ask.circle, me, ask.from)) && (await together(s, ask.circle, me, ask.to))))
      if (!ask?.voice || !mine) throw missing()
      await sendRecording(s, askKey(s, ask), askPath(ask), ask.voice)
    },
  },
  {
    // Something worth recording came up in a conversation elsewhere, for example with an AI.
    method: 'post', path: '/asks/own', who: 'member',
    async run(s) {
      const { text } = z.strictObject({ text: z.string().trim().min(3).max(2000) }).parse(s.req.body)
      const me = s.auth.user._id
      if ((await s.db.asks.countDocuments({ from: me, to: me, answer: null })) >= MAX_OWN) throw new ApiError('enough_questions', 'There are already many questions waiting for an answer.')
      return { id: await putAsk(s, { from: me, to: me, about: null, text }) }
    },
  },
  {
    // Either side may take a question away, without explanations.
    method: 'delete', path: '/asks/:id', who: 'member',
    async run(s) {
      const me = s.auth.user._id
      const deleted = await s.db.transaction((tx) => dropAsks(s, tx, { _id: String(s.req.params.id), $or: [{ to: me }, { from: me }] }))
      if (deleted) {
        await untell(s, undefined, { subject: String(s.req.params.id) })
        await removeErasedFiles(s)
      }
      return asksOf(s)
    },
  },
  {
    method: 'get', path: '/memories/:id/access', who: 'member',
    async run(s) {
      return accessOf(s, await openMemory(s, s.req.params.id))
    },
  },
  { method: 'put', path: '/memories/:id/access/:person', who: 'member', run: (s) => changeAccess(s, true) },
  { method: 'delete', path: '/memories/:id/access/:person', who: 'member', run: (s) => changeAccess(s, false) },
]
