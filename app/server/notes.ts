import { createHash } from 'node:crypto'
import type { ClientSession, Filter } from 'mongodb'
import { z } from 'zod'
import type { Ears } from './ai/ears.ts'
import { understands } from './ai/speech.ts'
import { plan } from './assistant.ts'
import { newId } from './crypto.ts'
import type { Note } from './db.ts'
import { ApiError, isConfirmed, limit, type Core, type Member, type Route } from './http.ts'
import { mustBeHere } from './farewell.ts'
import { letterOf } from './legacy.ts'
import { checkSent, onlySound, eraseNow, openMemory, readBody, removeErasedFiles, sendRecording, TYPES } from './memories.ts'
import { areClose, bondNoteKey, pairOf } from './people.ts'
import { getFile, newKey, open, openKey, putFile, seal } from './vault.ts'

/**
 * Short words spoken instead of being typed: what a story or a collection is about, who somebody is, a line about oneself.
 * The assistant writes them down, but it may mishear an accent or not know a language. So the voice stays until the person
 * has looked at the text and agreed, and text that is already there never gives way to nothing.
 */
const DAY = 24 * 3_600_000
const MAX_SOUND = 4 * 1024 ** 2
/** Of all kinds together. Whoever confirms what was written never comes near it. */
const MAX_NOTES = 200
const LONGEST = { memory: 5000, collection: 2000, person: 300, legacy: 5000, dictate: 500 } as const
const missing = () => new ApiError('not_found', 'Not found.')

export const notePath = (n: Pick<Note, '_id'>) => `notes/${n._id}`
export const noteKey = (s: Core, n: Pick<Note, '_id' | 'wrapped_key'>) => openKey(s.config.masterKey, n._id, n.wrapped_key)
export const noteText = (s: Core, n: Note) => (n.sealed ? (open(noteKey(s, n), 'text', n.sealed) as { before: string; after: string }) : null)

/** The text the note belongs to, read and written in one place whatever it is. */
async function textOf(s: Core, tx: ClientSession | undefined, n: Note): Promise<{ text: string; write(text: string): Promise<unknown> } | null> {
  if (n.kind === 'dictate') return { text: '', write: async () => {} }
  if (n.kind === 'legacy') return letterOf(s, tx, n.owner_id)
  if (n.kind === 'memory') {
    const m = await s.db.memories.findOne({ _id: n.of, owner_id: n.owner_id, status: 'saved' }, { session: tx })
    return m && { text: m.description, write: (description) => s.db.memories.updateOne({ _id: m._id }, { $set: { description, updated_at: s.now() }, $inc: { version: 1 } }, { session: tx }) }
  }
  if (n.kind === 'collection') {
    const c = await s.db.collections.findOne({ _id: n.of, owner_id: n.owner_id }, { session: tx })
    return c && { text: c.description ?? '', write: (description) => s.db.collections.updateOne({ _id: c._id }, { $set: { description } }, { session: tx }) }
  }
  const bond = await s.db.bonds.findOne({ _id: n.of }, { session: tx })
  if (!bond) return null
  const entry = bond.notes?.[n.owner_id]
  const wrapped_key = entry?.wrapped_key ?? newKey(s.config.masterKey, `bond-note:${bond._id}:${n.owner_id}`)
  const key = bondNoteKey(s, bond._id, n.owner_id, wrapped_key)
  return {
    text: entry?.sealed ? (open(key, 'note', entry.sealed) as string) : '',
    write: (note) => s.db.bonds.updateOne({ _id: bond._id }, note ? { $set: { [`notes.${n.owner_id}`]: { wrapped_key, sealed: seal(key, 'note', note) } } } : { $unset: { [`notes.${n.owner_id}`]: true } }, { session: tx }),
  }
}

/** The words are found, or they are not. In both cases the voice stays where it is. */
export async function hearNote(s: Core, ears: Ears, noteId: string) {
  const n = await s.db.notes.findOne({ _id: noteId, state: 'waiting' })
  if (!n) return
  const { segments } = await ears.listen(getFile(s.storage, noteKey(s, n), notePath(n), n.size), n.language, { from_ms: 0, more: false }, n.size)
  const words = segments.map((x) => x.text).join(' ').trim()
  if (!words) return notUnderstood(s, n._id)
  await s.db.transaction(async (tx) => {
    const place = await textOf(s, tx, n)
    if (!place) { await notUnderstood(s, n._id, tx); return }
    const before = place.text.trim()
    const after = (n.mode === 'append' && before ? `${before} ${words}` : words).slice(0, LONGEST[n.kind])
    const { modifiedCount } = await s.db.notes.updateOne({ _id: n._id, state: 'waiting' }, { $set: { state: 'written', sealed: seal(noteKey(s, n), 'text', { before, after }) } }, { session: tx })
    if (modifiedCount) await place.write(after)
  })
}
/** Nothing is changed and nothing is lost: the person hears about it and decides. */
export const notUnderstood = (s: Core, noteId: string, tx?: ClientSession) => s.db.notes.updateOne({ _id: noteId, state: 'waiting' }, { $set: { state: 'unclear' } }, { session: tx })
/** The assistant has been away for a whole day. The person must not wait for it in vain. */
export const tellOfForgotten = (s: Core) => s.db.notes.updateMany({ state: 'waiting', asked_at: { $lt: new Date(s.now().getTime() - DAY) } }, { $set: { state: 'unclear' } })

export async function dropNotes(s: Core, tx: ClientSession | undefined, which: Filter<Note>) {
  const ids = (await s.db.notes.find(which, { session: tx, projection: { _id: 1 } }).toArray()).map((n) => n._id)
  if (!ids.length) return
  await s.db.notes.deleteMany({ _id: { $in: ids } }, { session: tx })
  await s.db.jobs.deleteMany({ memory_id: { $in: ids }, kind: 'dictate' }, { session: tx })
  await eraseNow(s, tx, ids.map((_id) => notePath({ _id })))
}

const kind = z.enum(['memory', 'collection', 'person', 'legacy', 'dictate'])
const target = z.object({ kind, of: z.uuid().optional() }).refine((x) => x.kind === 'dictate' || x.kind === 'legacy' || x.of)

/** The address of a page inside the program and the name of a field on it, for example `#/about/tree|tree.<id>.name`. No percent signs: an address with somebody's words in it is not for here. */
const spot = z.string().regex(/^#\/[\w/:-]{0,100}\|[\w.-]{1,100}$/).optional()

/** Only one's own story, one's own collection, and somebody who is close. */
async function placeOf(s: Member, x: z.infer<typeof target>) {
  const me = s.auth.user._id
  if (x.kind === 'dictate' || x.kind === 'legacy') return ''
  if (x.kind === 'memory') return (await openMemory(s, x.of))._id
  if (x.kind === 'collection' && (await s.db.collections.countDocuments({ _id: x.of!, owner_id: me }))) return x.of!
  if (x.kind === 'person' && (await areClose(s, me, x.of!))) return pairOf(me, x.of!)
  throw missing()
}

async function show(s: Member, n: Note) {
  const text = n.state === 'written' ? noteText(s, n) : null
  // The way back is there only while the text is still as the assistant wrote it.
  const back = Boolean(text && n.kind !== 'dictate' && text.before && n.mode === 'replace' && (await textOf(s, undefined, n))?.text === text.after)
  return { id: n._id, kind: n.kind, state: n.state, duration_ms: n.duration_ms, created_at: n.created_at, text: text?.after ?? '', back, place: n.place ?? null }
}
async function own(s: Member) {
  const parsed = z.uuid().safeParse(s.req.params.id)
  const n = parsed.success && (await s.db.notes.findOne({ _id: parsed.data, owner_id: s.auth.user._id }))
  if (!n) throw missing()
  return n
}

export const noteRoutes: Route[] = [
  {
    method: 'get', path: '/notes', who: 'member',
    async run(s) {
      const me = s.auth.user._id
      const x = target.parse(s.req.query)
      // Whoever a collection is open to reads what it is about, so they also hear it if the author left it as a voice.
      const listener = x.kind === 'collection' && (await s.db.collections.findOne({ _id: x.of!, people: me }))
      if (listener && !(await areClose(s, me, listener.owner_id))) throw missing()
      const list = await s.db.notes.find(listener ? { kind: 'collection', of: listener._id, state: 'kept' } : { kind: x.kind, of: await placeOf(s, x), owner_id: me }).sort({ _id: 1 }).toArray()
      return { items: await Promise.all(list.map((n) => show(s, n))) }
    },
  },
  {
    method: 'post', path: '/notes', who: 'member',
    async run(s) {
      const me = s.auth.user._id
      const { mode, duration_ms, place, ...x } = target.and(z.object({ place: spot, mode: z.enum(['append', 'replace']).default('append'), duration_ms: z.coerce.number().int().min(1).max(10 * 60_000) })).parse(s.req.query)
      // The same as for writing them: whoever picks up an open telephone must not speak to the keeper.
      if (x.kind === 'legacy') {
        if (!isConfirmed(s)) throw new ApiError('confirmation_required', 'Please confirm that it is you.')
        await mustBeHere(s)
      }
      await limit(s, 'dictate', me, 120, DAY)
      const of = await placeOf(s, x)
      const mime = z.enum(TYPES.audio).parse(s.req.headers['content-type'])
      const sound = await readBody(s, MAX_SOUND)
      checkSent(s.req, sound)
      onlySound(sound)
      if ((await s.db.notes.countDocuments({ owner_id: me })) >= MAX_NOTES) throw new ApiError('too_many_notes', 'There are too many spoken notes. Please look through them first.')
      if ((await s.storage.free()) - sound.length < s.config.minFreeBytes) throw new ApiError('quota_exceeded', 'There is no space left.')
      const language = s.auth.user.speech_language ?? s.auth.user.language
      const able = understands(s, language)
      const _id = newId(s.now().getTime())
      const wrapped_key = newKey(s.config.masterKey, _id)
      if (!able && x.kind === 'dictate') throw new ApiError('language_unknown', 'The assistant does not know this language yet.')
      const file = await putFile(s.storage, openKey(s.config.masterKey, _id, wrapped_key), notePath({ _id }), (async function* () { yield sound })())
      const n: Note = {
        _id, owner_id: me, kind: x.kind, of, ...(place && x.kind === 'dictate' ? { place } : {}), mode, state: able ? 'waiting' : 'kept', language, mime, size: file.size, duration_ms,
        sha256: createHash('sha256').update(sound).digest('hex'), wrapped_key, sealed: null, created_at: s.now(), asked_at: s.now(),
      }
      await s.db.notes.insertOne(n)
      if (able) await plan(s, undefined, { _id, owner_id: me }, 'dictate', null, true)
      return { note: await show(s, n) }
    },
  },
  { method: 'get', path: '/notes/:id', who: 'member', run: async (s) => ({ note: await show(s, await own(s)) }) },
  {
    method: 'get', path: '/notes/:id/voice', who: 'member',
    async run(s) {
      const me = s.auth.user._id
      const n = await s.db.notes.findOne({ _id: z.uuid().parse(s.req.params.id) })
      const mayHear = n && (n.owner_id === me || (n.kind === 'collection' && n.state === 'kept' && (await areClose(s, me, n.owner_id)) && (await s.db.collections.countDocuments({ _id: n.of, people: me }))))
      if (!n || !mayHear) throw missing()
      await sendRecording(s, noteKey(s, n), notePath(n), n)
    },
  },
  {
    // The voice itself is the description. Nothing has to be written.
    method: 'put', path: '/notes/:id/keep', who: 'member',
    async run(s) {
      const n = await own(s)
      if (n.kind === 'dictate') throw new ApiError('invalid_request', 'A line has to be written.')
      await s.db.jobs.deleteMany({ memory_id: n._id, kind: 'dictate' })
      await s.db.notes.updateOne({ _id: n._id }, { $set: { state: 'kept', sealed: null } })
      return { note: await show(s, { ...n, state: 'kept', sealed: null }) }
    },
  },
  {
    // Also for later, when the assistant has learned the language: then it is taken from the person, not from the old recording.
    method: 'post', path: '/notes/:id/again', who: 'member',
    async run(s) {
      const n = await own(s)
      const language = s.auth.user.speech_language ?? s.auth.user.language
      if (!understands(s, language)) throw new ApiError('language_unknown', 'The assistant does not know this language yet.')
      if (n.state === 'written') throw new ApiError('invalid_request', 'It is written already.')
      await limit(s, 'dictate', s.auth.user._id, 120, DAY)
      // The text may have been written by hand meanwhile, so the words are added to it.
      const fresh = { state: 'waiting' as const, mode: 'append' as const, language, asked_at: s.now() }
      await s.db.notes.updateOne({ _id: n._id }, { $set: fresh })
      await plan(s, undefined, n, 'dictate', null, true)
      return { note: await show(s, { ...n, ...fresh }) }
    },
  },
  {
    // The assistant misheard: the text that was there before comes back, and the voice stays.
    method: 'post', path: '/notes/:id/undo', who: 'member',
    async run(s) {
      const n = await own(s)
      await s.db.transaction(async (tx) => {
        const now = await s.db.notes.findOne({ _id: n._id, state: 'written' }, { session: tx })
        const text = now && noteText(s, now)
        const place = now && (await textOf(s, tx, now))
        if (!text || !place || place.text !== text.after) throw new ApiError('version_conflict', 'The text has been changed since.')
        await place.write(text.before)
        await s.db.notes.updateOne({ _id: n._id }, { $set: { state: 'unclear', sealed: null } }, { session: tx })
      })
      return { note: await show(s, (await s.db.notes.findOne({ _id: n._id }))!) }
    },
  },
  {
    // The text is right, or the words are not needed any more: only now the voice goes.
    method: 'delete', path: '/notes/:id', who: 'member',
    async run(s) {
      const n = await own(s)
      await s.db.transaction((tx) => dropNotes(s, tx, { _id: n._id }))
      await removeErasedFiles(s)
    },
  },
]
