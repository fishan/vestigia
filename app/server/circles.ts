import type { ClientSession, Filter } from 'mongodb'
import { z } from 'zod'
import { plan, textsOf } from './assistant.ts'
import { newId } from './crypto.ts'
import type { Ask, Circle, Memory } from './db.ts'
import { record, userChain } from './events.ts'
import { ApiError, limit, type Core, type Member, type Route } from './http.ts'
import { understands } from './ai/speech.ts'
import { removeErasedFiles, showShared, TYPES } from './memories.ts'
import { knock, tell, untell } from './news.ts'
import { dropNotes } from './notes.ts'
import { areClose, askWords, dropAsks, LEADS_AWAY, pairOf, putAsk, putSpokenAsk } from './people.ts'
import { spokenIds, takeSpoken } from './sent.ts'

/**
 * A family conversation: one subject, and everyone adds their own voice when it suits them.
 * Every reply is a story of the one who recorded it, in their own archive and space; the conversation only opens it to the others.
 * So nobody can erase the words of another, and whoever leaves takes their own words along.
 */
const DAY = 24 * 3_600_000
const MAX_CIRCLES = 100
/** With the one who began it. */
const MAX_TOGETHER = 12
const MAX_WAITING = 10
const SHOWN = 300
export const TINTS = 6
const id = z.uuid()
const title = z.string().trim().min(2).max(120)
const missing = () => new ApiError('not_found', 'Not found.')
const has = (c: Circle, person: string) => c.people.some((p) => p.id === person)
/** Two people who have parted elsewhere do not hear each other in a conversation of a third person. */
const apart = (c: Circle, a: string, b: string) => Boolean(c.apart?.includes(pairOf(a, b)))

async function mine(s: Member, circleId: unknown = s.req.params.id, tx?: ClientSession) {
  const parsed = id.safeParse(circleId)
  const c = parsed.success && (await s.db.circles.findOne({ _id: parsed.data, 'people.id': s.auth.user._id }, { session: tx }))
  if (!c) throw missing()
  return c
}
/** Only the one who began the conversation invites people and gives it a name. */
async function begunByMe(s: Member, tx?: ClientSession) {
  const c = await mine(s, undefined, tx)
  if (c.owner_id !== s.auth.user._id) throw missing()
  return c
}

/** Where a new reply is to go. The person may have left the conversation while the recording was on its way. */
export async function circleFor(s: Member, circleId: string) {
  const c = await mine(s, circleId)
  return { circle: c._id, title: c.title }
}
export const circlesOf = async (s: Core, person: string) => (await s.db.circles.find({ 'people.id': person }, { projection: { _id: 1 } }).toArray()).map((c) => c._id)

/** Whether two people hear each other in a conversation, although they may not be close to each other. */
export async function together(s: Core, circleId: string | null | undefined, a: string, b: string, tx?: ClientSession) {
  const c = circleId ? await s.db.circles.findOne({ _id: circleId, 'people.id': { $all: [a, b] } }, { session: tx }) : null
  return Boolean(c && !apart(c, a, b))
}

async function openTo(s: Core, tx: ClientSession, m: Memory, people: string[]) {
  const fresh = people.filter((p) => !m.access.people?.some((x) => x.id === p))
  if (!fresh.length) return
  const at = s.now()
  await s.db.memories.updateOne({ _id: m._id }, { $push: { 'access.people': { $each: fresh.map((x) => ({ id: x, at, heard_at: null })) } } }, { session: tx })
  await record(s.db, tx, { chain: userChain(m.owner_id), type: 'MemoryShared', actor: { kind: 'user', id: m.owner_id }, subject: { kind: 'memory', id: m._id }, data: { circle: m.circle!, people: fresh }, at })
}

/** One piece of news from each person is enough: what waits is in the conversation. */
async function tellOnce(s: Core, tx: ClientSession, to: string, kind: 'circle_reply' | 'circle_question', from: string, c: Circle) {
  await untell(s, tx, { to, kind, from, subject: c._id })
  await tell(s, tx, to, kind, from, c._id)
}

/** A reply has reached the archive of its author. It opens to those who were in the conversation when it was begun. Returns whom to knock for. */
export async function enterCircle(s: Core, tx: ClientSession, m: Memory) {
  const c = await s.db.circles.findOneAndUpdate({ _id: m.circle!, 'people.id': m.owner_id }, { $max: { updated_at: s.now() } }, { returnDocument: 'after', session: tx })
  if (!c) {
    await s.db.memories.updateOne({ _id: m._id }, { $unset: { circle: true } }, { session: tx })
    return []
  }
  const hear = c.people.filter((p) => p.id !== m.owner_id && p.added_at <= m.created_at && !apart(c, p.id, m.owner_id)).map((p) => p.id)
  await openTo(s, tx, m, hear)
  for (const to of hear) await tellOnce(s, tx, to, 'circle_reply', m.owner_id, c)
  return hear
}

/** Closes stories of one author to these people, except those that a collection opens to them. */
async function closeStories(s: Core, tx: ClientSession, owner: string, circleId: string, people: string[]) {
  for (const person of people) {
    const kept = (await s.db.collections.find({ owner_id: owner, people: person }, { session: tx }).toArray()).flatMap((c) => c.memory_ids)
    await s.db.memories.updateMany({ owner_id: owner, circle: circleId, _id: { $nin: kept } }, { $pull: { 'access.people': { id: person } } }, { session: tx })
  }
}

/** The person takes their own replies along and no longer hears those of others. The conversation of the others goes on. */
export async function leaveCircle(s: Core, tx: ClientSession, circleId: string, person: string) {
  const c = await s.db.circles.findOneAndUpdate({ _id: circleId, 'people.id': person }, { $pull: { people: { id: person } } }, { returnDocument: 'after', session: tx })
  if (!c) return
  const others = c.people.map((p) => p.id)
  // Should this person ever come back, everybody decides anew.
  if (others.length) await s.db.circles.updateOne({ _id: circleId }, { $pull: { 'people.$[].closed': person } } as object, { session: tx })
  await closeStories(s, tx, person, circleId, others)
  for (const other of others) await closeStories(s, tx, other, circleId, [person])
  await s.db.memories.updateMany({ owner_id: person, circle: circleId }, { $unset: { circle: true } }, { session: tx })
  await dropAsks(s, tx, { circle: circleId, $or: [{ from: person }, { to: person }] })
  await dropNotes(s, tx, { owner_id: person, 'home.at': 'circle', 'home.of': circleId })
  await untell(s, tx, { subject: circleId, to: person })
  await untell(s, tx, { subject: circleId, from: person })
  if (!others.length) await s.db.circles.deleteOne({ _id: circleId }, { session: tx })
  else if (c.owner_id === person) await s.db.circles.updateOne({ _id: circleId }, { $set: { owner_id: others[0]! } }, { session: tx })
}

/** For a deleted account, before its bonds are taken apart. */
export async function leaveCircles(s: Core, tx: ClientSession, person: string) {
  for (const c of await circlesOf(s, person)) await leaveCircle(s, tx, c, person)
}

/** Two people are no longer close. From a conversation that one of them began the other goes; elsewhere they stop hearing each other. */
export async function partInCircles(s: Core, tx: ClientSession, a: string, b: string) {
  for (const c of await s.db.circles.find({ 'people.id': { $all: [a, b] } }, { session: tx }).toArray()) {
    if (c.owner_id === a || c.owner_id === b) await leaveCircle(s, tx, c._id, c.owner_id === a ? b : a)
    else await s.db.circles.updateOne({ _id: c._id }, { $addToSet: { apart: pairOf(a, b) } }, { session: tx })
  }
}
export const meetInCircles = (s: Core, tx: ClientSession, a: string, b: string) => s.db.circles.updateMany({ apart: pairOf(a, b) }, { $pull: { apart: pairOf(a, b) } }, { session: tx })

// ---- What a person sees

const namesOf = async (s: Core, circles: Circle[]) => {
  const users = await s.db.users.find({ _id: { $in: circles.flatMap((c) => c.people.map((p) => p.id)) } }, { projection: { display_name: 1 } }).toArray()
  return (person: string) => users.find((u) => u._id === person)?.display_name ?? ''
}
/** My replies, and those of others that are open to me. */
const heardBy = (me: string, circle: Filter<Memory>['circle']): Filter<Memory> => ({ circle, status: 'saved', $or: [{ owner_id: me }, { 'access.people.id': me }] })

async function list(s: Member) {
  const me = s.auth.user._id
  const circles = await s.db.circles.find({ 'people.id': me }).sort({ updated_at: -1 }).toArray()
  const ids = circles.map((c) => c._id)
  const [nameOf, replies, asks] = await Promise.all([
    namesOf(s, circles),
    s.db.memories.find(heardBy(me, { $in: ids }), { projection: { circle: 1, owner_id: 1, 'access.people': 1 } }).toArray(),
    s.db.asks.find({ circle: { $in: ids }, to: me, answer: null }, { projection: { circle: 1 } }).toArray(),
  ])
  return {
    items: circles.map((c) => {
      const own = replies.filter((m) => m.circle === c._id)
      return {
        id: c._id, title: c.title, people: c.people.filter((p) => p.id !== me).map((p) => nameOf(p.id)), at: c.updated_at, replies: own.length,
        fresh: own.filter((m) => m.owner_id !== me && !m.access.people?.find((p) => p.id === me)?.heard_at).length, asks: asks.filter((a) => a.circle === c._id).length,
      }
    }),
  }
}

/** Those who came later and to whom I have not yet decided whether to open what I said before. */
const newcomers = (c: Circle, me: string, own: Memory[]) => c.people.filter((p) =>
  p.id !== me && !apart(c, p.id, me) && !c.people.find((x) => x.id === me)!.closed?.includes(p.id) && own.some((m) => m.created_at < p.added_at && !m.access.people?.some((x) => x.id === p.id)))

async function page(s: Member, c: Circle) {
  const me = s.auth.user._id
  const [nameOf, found, asks] = await Promise.all([
    namesOf(s, [c]),
    s.db.memories.find(heardBy(me, c._id)).sort({ _id: -1 }).limit(SHOWN).toArray(),
    s.db.asks.find({ circle: c._id }).sort({ _id: 1 }).toArray(),
  ])
  await untell(s, undefined, { to: me, subject: c._id })
  const person = (p: string) => ({ id: p, name: nameOf(p), me: p === me, tint: c.people.find((x) => x.id === p)?.tint ?? 0 })
  const question = (a: Ask) => ({ id: a._id, from: person(a.from), to: person(a.to), text: askWords(s, a), voice: a.voice ? { duration_ms: a.voice.duration_ms } : null })
  const shown = await showShared(s, found)
  const replies = await Promise.all(shown.map(async (m, i) => {
    const memory = found[i]!
    const own = memory.owner_id === me
    const ask = asks.find((a) => a.answer === m.id)
    const words = await textsOf(s, memory)
    return {
      kind: 'reply' as const, id: m.id, at: memory.created_at, person: person(memory.owner_id), heard: own || m.heard, sign: m.sign,
      // Only the author knows who has listened and who has said thanks.
      heard_by: own ? (memory.access.people ?? []).filter((p) => has(c, p.id) && p.heard_at).map((p) => ({ name: nameOf(p.id), sign: p.sign ?? null })) : [],
      question: ask ? question(ask) : null,
      media: m.media.map((f) => ({ ...f, words: words.get(f.id) ?? null })),
    }
  }))
  const waiting = asks.filter((a) => !a.answer && !apart(c, me, a.from) && !apart(c, me, a.to)).map((a) => ({ kind: 'question' as const, at: a.created_at, ...question(a) }))
  return {
    id: c._id, title: c.title, mine: c.owner_id === me, begun_by: person(c.owner_id), people: c.people.map((p) => person(p.id)),
    /** Whoever hears my next reply. */
    hear: c.people.filter((p) => p.id !== me && !apart(c, p.id, me)).map((p) => person(p.id)),
    newcomers: newcomers(c, me, found.filter((m) => m.owner_id === me)).map((p) => person(p.id)),
    items: [...replies, ...waiting].sort((a, b) => a.at.getTime() - b.at.getTime()),
  }
}

/** Reads the conversation again inside the transaction, so that two changes at once cannot lose each other. */
async function change(s: Member, look: (tx: ClientSession) => Promise<Circle>, work: (tx: ClientSession, c: Circle) => Promise<unknown>) {
  const c = await s.db.transaction(async (tx) => { const now = await look(tx); await work(tx, now); return now })
  return page(s, await mine(s, c._id))
}
const log = (s: Member, tx: ClientSession, type: string, c: string, data = {}) =>
  record(s.db, tx, { chain: userChain(s.auth.user._id), type, actor: { kind: 'user', id: s.auth.user._id }, subject: { kind: 'circle', id: c }, data, at: s.now() })

const place = (id: string, at: Date, taken: number[]) => ({ id, added_at: at, tint: [...Array(TINTS).keys()].find((n) => !taken.includes(n)) ?? taken.length % TINTS })

/** Whom a question may go to: someone in the conversation who has not been buried under questions yet. */
async function mayAsk(s: Member, to: string) {
  const me = s.auth.user._id
  const c = await mine(s)
  if (to === me || !has(c, to) || apart(c, me, to)) throw missing()
  if ((await s.db.asks.countDocuments({ from: me, to, answer: null })) >= MAX_WAITING) throw new ApiError('enough_questions', 'There are already several questions waiting for an answer.')
  await limit(s, 'ask', me, 50, DAY)
  return c
}
async function asked(s: Member, c: Circle, to: string) {
  const me = s.auth.user._id
  await s.db.transaction(async (tx) => {
    await s.db.circles.updateOne({ _id: c._id }, { $max: { updated_at: s.now() } }, { session: tx })
    await tellOnce(s, tx, to, 'circle_question', me, c)
  })
  knock(s, to)
  return page(s, await mine(s))
}

export const circleRoutes: Route[] = [
  { method: 'get', path: '/circles', who: 'member', run: list },
  {
    method: 'post', path: '/circles', who: 'member',
    async run(s) {
      const body = z.strictObject({ title, people: z.array(id).min(1).max(MAX_TOGETHER - 1) }).parse(s.req.body)
      const me = s.auth.user._id
      const people = [...new Set(body.people)]
      if (LEADS_AWAY.test(body.title)) throw new ApiError('no_contacts', 'Links, addresses, and long numbers cannot be sent in a question.')
      if ((await s.db.circles.countDocuments({ owner_id: me })) >= MAX_CIRCLES) throw new ApiError('too_many_requests', 'There are too many conversations.')
      await limit(s, 'circle', me, 20, DAY)
      const at = s.now()
      const c: Circle = { _id: newId(at.getTime()), owner_id: me, title: body.title, people: [], created_at: at, updated_at: at }
      for (const person of [me, ...people]) c.people.push(place(person, at, c.people.map((p) => p.tint)))
      await s.db.transaction(async (tx) => {
        for (const person of people) if (person === me || !(await areClose(s, me, person, tx))) throw missing()
        await s.db.circles.insertOne(c, { session: tx })
        for (const person of people) await tell(s, tx, person, 'circle', me, c._id)
        await log(s, tx, 'CircleBegun', c._id)
      })
      for (const person of people) knock(s, person)
      return page(s, c)
    },
  },
  { method: 'get', path: '/circles/:id', who: 'member', run: async (s) => page(s, await mine(s)) },
  {
    method: 'patch', path: '/circles/:id', who: 'member',
    async run(s) {
      const body = z.strictObject({ title }).parse(s.req.body)
      if (LEADS_AWAY.test(body.title)) throw new ApiError('no_contacts', 'Links, addresses, and long numbers cannot be sent in a question.')
      return change(s, (tx) => begunByMe(s, tx), (tx, c) => s.db.circles.updateOne({ _id: c._id }, { $set: { title: body.title } }, { session: tx }))
    },
  },
  {
    method: 'put', path: '/circles/:id/people/:person', who: 'member',
    async run(s) {
      const person = id.parse(s.req.params.person)
      const me = s.auth.user._id
      let news = false
      const shown = await change(s, (tx) => begunByMe(s, tx), async (tx, c) => {
        news = !has(c, person)
        if (!news) return
        if (!(await areClose(s, me, person, tx))) throw missing()
        if (c.people.length >= MAX_TOGETHER) throw new ApiError('circle_full', 'There are already twelve people in this conversation.')
        await s.db.circles.updateOne({ _id: c._id }, { $push: { people: place(person, s.now(), c.people.map((p) => p.tint)) } }, { session: tx })
        await tell(s, tx, person, 'circle', me, c._id)
      })
      if (news) knock(s, person)
      return shown
    },
  },
  {
    // Anyone may go at any moment. The one who began the conversation may also ask somebody to go.
    method: 'delete', path: '/circles/:id/people/:person', who: 'member',
    async run(s) {
      const person = id.parse(s.req.params.person)
      const me = s.auth.user._id
      const c = person === me ? await mine(s) : await begunByMe(s)
      if (!has(c, person)) throw missing()
      await s.db.transaction(async (tx) => {
        await leaveCircle(s, tx, c._id, person)
        await log(s, tx, person === me ? 'CircleLeft' : 'CircleAskedToGo', c._id)
      })
      await removeErasedFiles(s)
      return person === me ? list(s) : page(s, await mine(s))
    },
  },
  {
    // Somebody has come later. Each author decides whether that person hears what they said before.
    method: 'put', path: '/circles/:id/newcomers/:person', who: 'member',
    async run(s) {
      const person = id.parse(s.req.params.person)
      const { open } = z.strictObject({ open: z.boolean() }).parse(s.req.body)
      const me = s.auth.user._id
      return change(s, (tx) => mine(s, undefined, tx), async (tx, c) => {
        if (person === me || !has(c, person) || apart(c, me, person)) throw missing()
        if (!open) return s.db.circles.updateOne({ _id: c._id, 'people.id': me }, { $addToSet: { 'people.$.closed': person } }, { session: tx })
        for (const m of await s.db.memories.find({ circle: c._id, owner_id: me, status: 'saved' }, { session: tx }).toArray()) await openTo(s, tx, m, [person])
        await tellOnce(s, tx, person, 'circle_reply', me, c)
      })
    },
  },
  {
    method: 'post', path: '/circles/:id/asks', who: 'member',
    async run(s) {
      const body = z.strictObject({ to: id, text: z.string().trim().min(3).max(2000), notes: spokenIds }).parse(s.req.body)
      const c = await mayAsk(s, body.to)
      await putAsk(s, { from: s.auth.user._id, to: body.to, about: null, text: body.text, circle: c._id }, await takeSpoken(s, body.notes))
      await removeErasedFiles(s)
      return asked(s, c, body.to)
    },
  },
  {
    // The recording is the raw body, as in /asks/voice. Everyone in the conversation may hear it.
    method: 'post', path: '/circles/:id/asks/voice', who: 'member',
    async run(s) {
      const { to, duration_ms } = z.object({ to: id, duration_ms: z.coerce.number().int().min(300).max(5 * 60_000) }).parse(s.req.query)
      const mime = z.enum(TYPES.audio).parse(s.req.headers['content-type'])
      const c = await mayAsk(s, to)
      const _id = await putSpokenAsk(s, { to, about: null, circle: c._id }, mime, duration_ms)
      if (understands(s, s.auth.user.speech_language ?? s.auth.user.language)) await plan(s, undefined, { _id, owner_id: s.auth.user._id }, 'ask', null, true)
      return asked(s, c, to)
    },
  },
]
