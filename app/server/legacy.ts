import type { ClientSession } from 'mongodb'
import { z } from 'zod'
import type { Legacy } from './db.ts'
import { record, userChain } from './events.ts'
import { leaveReport, mustBeHere, reportFor } from './farewell.ts'
import { ApiError, type Core, type Member, type Route } from './http.ts'
import { removeErasedFiles } from './memories.ts'
import { knock, tell, untell } from './news.ts'
import { dropVoices } from './notes.ts'
import { areClose, peopleOf } from './people.ts'
import { newKey, open, openKey, seal } from './vault.ts'

/**
 * What a person wishes for their archive in the time after them. Here it is only written down: nothing in this file opens, passes on,
 * or deletes a single story. A keeper gets no rights by being named, and learns neither the wishes nor the letter.
 */
export const WISHES = ['archive_all', 'selected_collections', 'transfer_to_heir', 'delete_after_transfer'] as const
const MAX_KEEPERS = 2
const id = z.uuid()
const missing = () => new ApiError('not_found', 'Not found.')

/** The first keeper is the main one, the second takes their place if needed. Somebody outside Vestigia is described in words. */
type Words = { mode: (typeof WISHES)[number] | null; letter: string; donations: boolean; outside: ({ name: string; contact: string } | null)[] }
const outsider = z.strictObject({ name: z.string().trim().min(1).max(100), contact: z.string().trim().max(200).default('') })
const page = z.strictObject({
  mode: z.enum(WISHES).nullable(),
  collections: z.array(id).max(100).default([]),
  keepers: z.array(z.union([z.strictObject({ person: id }), outsider])).max(MAX_KEEPERS),
  letter: z.string().trim().max(5000).default(''),
  donations: z.boolean().default(false),
})

/** The words for the keeper alone, for those who speak instead of typing. Nothing else in the wishes changes. */
export async function letterOf(s: Core, tx: ClientSession | undefined, userId: string) {
  const l = await s.db.legacies.findOne({ _id: userId }, { session: tx })
  const words: Words = l ? (open(keyFor(s, l), 'legacy', l.sealed) as Words) : { mode: null, letter: '', donations: false, outside: [] }
  const wrapped_key = l?.wrapped_key ?? newKey(s.config.masterKey, userId)
  return {
    text: words.letter,
    write: (letter: string) => s.db.legacies.updateOne({ _id: userId }, {
      $set: { sealed: seal(openKey(s.config.masterKey, userId, wrapped_key), 'legacy', { ...words, letter }), updated_at: s.now() }, $setOnInsert: { keepers: [], collections: [], wrapped_key },
    }, { upsert: true, session: tx }),
  }
}

const keyFor = (s: Core, l: Pick<Legacy, '_id' | 'wrapped_key'>) => openKey(s.config.masterKey, l._id, l.wrapped_key)

type Shown = { mode: Words['mode']; collections: string[]; keepers: { person: string | null; name: string; contact: string; answer: 'waiting' | 'yes' | 'no' | 'outside' }[]; letter: string; donations: boolean; updated_at: Date | null }
export async function legacyOf(s: Core, userId: string): Promise<Shown> {
  const l = await s.db.legacies.findOne({ _id: userId })
  if (!l) return { mode: null, collections: [], keepers: [], letter: '', donations: false, updated_at: null }
  const words = open(keyFor(s, l), 'legacy', l.sealed) as Words
  const people = await peopleOf(s, userId)
  const collections = await s.db.collections.distinct('_id', { _id: { $in: l.collections }, owner_id: userId })
  return {
    mode: words.mode, collections, letter: words.letter, donations: words.donations, updated_at: l.updated_at,
    keepers: l.keepers.flatMap((k, i): Shown['keepers'] => {
      const far = words.outside[i]
      if (far) return [{ person: null, name: far.name, contact: far.contact, answer: 'outside' }]
      const near = people.find((p) => p.id === k.person)
      return near ? [{ person: near.id, name: near.name, contact: '', answer: k.answer }] : []
    }),
  }
}

async function write(s: Member) {
  const body = page.parse(s.req.body)
  await mustBeHere(s)
  const me = s.auth.user._id
  const near = body.keepers.flatMap((k) => ('person' in k ? [k.person] : []))
  if (new Set(near).size !== near.length) throw new ApiError('invalid_request', 'Choose two different people.')
  if (body.collections.length && (await s.db.collections.countDocuments({ _id: { $in: body.collections }, owner_id: me })) !== new Set(body.collections).size) throw missing()
  const at = s.now()
  let asked: string[] = []
  await s.db.transaction(async (tx) => {
    for (const person of near) if (!(await areClose(s, me, person, tx))) throw missing()
    const before = (await s.db.legacies.findOne({ _id: me }, { session: tx }))?.keepers ?? []
    const known = (person: string) => before.find((k) => k.person === person)
    asked = near.filter((p) => !known(p))
    const wrapped_key = newKey(s.config.masterKey, me)
    const words: Words = { mode: body.mode, letter: body.letter, donations: body.donations, outside: body.keepers.map((k) => ('person' in k ? null : k)) }
    const keepers: Legacy['keepers'] = body.keepers.map((k) => ('person' in k ? known(k.person) ?? { person: k.person, answer: 'waiting' } : { person: null, answer: 'waiting' }))
    await s.db.legacies.replaceOne({ _id: me }, { keepers, collections: body.mode === 'selected_collections' ? body.collections : [], wrapped_key, sealed: seal(openKey(s.config.masterKey, me, wrapped_key), 'legacy', words), updated_at: at }, { upsert: true, session: tx })
    const outside = body.keepers.flatMap((k) => ('person' in k ? [] : [k]))
    await dropVoices(s, tx, { at: 'legacy', of: me }, (field, text) => !outside.some((k) => (field === 'keeper' ? k.name : k.contact) === text))
    for (const k of before) if (k.person && !near.includes(k.person)) await untell(s, tx, { to: k.person, from: me, kind: 'keeper' })
    for (const person of asked) await tell(s, tx, person, 'keeper', me)
    // How many keepers there are says nothing about who they are.
    await record(s.db, tx, { chain: userChain(me), type: 'LegacyChanged', actor: { kind: 'user', id: me }, subject: { kind: 'user', id: me }, data: { keepers: keepers.length }, at })
  })
  for (const person of asked) knock(s, person)
  await removeErasedFiles(s)
  return legacyOf(s, me)
}

/** Those who have chosen this person as a keeper. */
async function entrusted(s: Member) {
  const me = s.auth.user._id
  const [list, people] = await Promise.all([s.db.legacies.find({ keepers: { $elemMatch: { person: me, answer: { $ne: 'no' } } } }).sort({ updated_at: 1 }).toArray(), peopleOf(s, me)])
  const items = list.flatMap((l) => { const p = people.find((x) => x.id === l._id); return p ? [{ id: p.id, name: p.name, agreed: l.keepers.find((k) => k.person === me)!.answer === 'yes' }] : [] })
  return { items: await Promise.all(items.map(async (x) => ({ ...x, reported: x.agreed && Boolean(await reportFor(s, x.id, me)) }))) }
}

async function reply(s: Member, answer: 'yes' | 'no') {
  const me = s.auth.user._id
  const owner = id.parse(s.req.params.person)
  const before = await s.db.legacies.findOneAndUpdate({ _id: owner, keepers: { $elemMatch: { person: me, answer: { $nin: [answer, 'no'] } } } }, { $set: { 'keepers.$.answer': answer } })
  if (!before) throw missing()
  if (answer === 'no') await s.db.transaction((tx) => leaveReport(s, tx, owner, me))
  await untell(s, undefined, { to: me, from: owner, kind: 'keeper' })
  await untell(s, undefined, { to: owner, from: me, kind: 'keeper_yes' })
  await tell(s, undefined, owner, answer === 'yes' ? 'keeper_yes' : 'keeper_no', me)
  knock(s, owner)
  return entrusted(s)
}

/** The two are no longer close, so one cannot be the keeper of the other. The owner has to know that the place is free. */
export async function leaveKeeping(s: Core, tx: ClientSession, owner: string, keeper: string) {
  const before = await s.db.legacies.findOne({ _id: owner, 'keepers.person': keeper }, { session: tx })
  if (!before) return
  await leaveReport(s, tx, owner, keeper)
  await s.db.legacies.updateOne({ _id: owner, 'keepers.person': keeper }, { $set: { 'keepers.$': { person: null, answer: 'no' } } }, { session: tx })
  await untell(s, tx, { to: owner, kind: 'keeper_free' })
  await tell(s, tx, owner, 'keeper_free', null)
}

export const legacyRoutes: Route[] = [
  { method: 'get', path: '/me/legacy', who: 'member', run: (s) => legacyOf(s, s.auth.user._id) },
  // Whoever picks up an open telephone must not decide the fate of an archive.
  { method: 'put', path: '/me/legacy', who: 'confirmed', run: write },
  { method: 'get', path: '/keeping', who: 'member', run: entrusted },
  { method: 'post', path: '/keeping/:person', who: 'member', run: (s) => reply(s, 'yes') },
  // Also later: nobody has to be a keeper against their will.
  { method: 'delete', path: '/keeping/:person', who: 'member', run: (s) => reply(s, 'no') },
]
