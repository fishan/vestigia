import { createHash } from 'node:crypto'
import type { ClientSession, Filter } from 'mongodb'
import { z } from 'zod'
import { aboutOf, treeOf, treeOpenTo } from './about.ts'
import type { Ears } from './ai/ears.ts'
import { understands } from './ai/speech.ts'
import { plan, thoughtsOf } from './assistant.ts'
import { newId } from './crypto.ts'
import type { Note } from './db.ts'
import { countUse, sentToday } from './fair.ts'
import { ApiError, isConfirmed, limit, type Core, type Member, type Route } from './http.ts'
import { mustBeHere } from './farewell.ts'
import { legacyOf, letterOf } from './legacy.ts'
import { checkSent, onlySound, eraseNow, openMemory, openToHear, participantsOf, readBody, removeErasedFiles, sendRecording, TYPES } from './memories.ts'
import { areClose, bondNoteKey, pairOf } from './people.ts'
import { lineOf } from './recordings.ts'
import { themesOf } from './themes.ts'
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
  const gone = await s.db.notes.find(which, { session: tx, projection: { _id: 1, owner_id: 1, size: 1 } }).toArray()
  const ids = gone.map((n) => n._id)
  if (!ids.length) return
  // Refund space per owner (clamped to >= 0 for any pre-existing uncounted notes).
  const byOwner = new Map<string, number>()
  for (const n of gone) byOwner.set(n.owner_id, (byOwner.get(n.owner_id) ?? 0) + n.size)
  for (const [owner, size] of byOwner) {
    if (size > 0) await s.db.users.updateOne({ _id: owner }, [{ $set: { used_bytes: { $max: [0, { $subtract: ['$used_bytes', size] }] } } }], { session: tx })
  }
  await s.db.notes.deleteMany({ _id: { $in: ids } }, { session: tx })
  await s.db.jobs.deleteMany({ memory_id: { $in: ids }, kind: 'dictate' }, { session: tx })
  await eraseNow(s, tx, ids.map((_id) => notePath({ _id })))
}

// ---- Voices that stay beside the text they were said for

type Home = NonNullable<Note['home']>
/** These are words in a list and have no ids of their own, so the voice knows them by the words. */
const WORDED = ['theme', 'participant', 'keeper', 'contact']
const wordsOf = (s: Core, n: Note) => (WORDED.includes(n.home!.field) ? noteText(s, n)?.after ?? '' : '')
/** The voices of fields that are no more go with them. `text` is given for themes, participants, and keepers. */
export async function dropVoices(s: Core, tx: ClientSession, home: Pick<Home, 'at' | 'of'>, gone: (field: string, text: string) => boolean) {
  const list = await s.db.notes.find({ 'home.at': home.at, 'home.of': home.of }, { session: tx }).toArray()
  const ids = list.filter((n) => gone(n.home!.field, wordsOf(s, n))).map((n) => n._id)
  if (ids.length) await dropNotes(s, tx, { _id: { $in: ids } })
}
const PHOTO = /^photo\.[\w-]+\.(caption|year)$/
/** A passage of the text of a recording that the author has corrected: `words.<recording>.<number>`. */
const PASSAGE = /^words\.[\w-]+\.\d{1,5}$/
/** Whose voices these are, and which of them may be heard: the same people who read the text, and only beside the text they read. */
async function reach(s: Member, at: Home['at'], of: string): Promise<{ owner: string; open: (field: string) => boolean }> {
  const me = s.auth.user._id
  if (at === 'memory') {
    const m = await openToHear(s, of)
    return { owner: m.owner_id, open: (field) => m.owner_id === me || field === 'title' || field === 'participant' || PHOTO.test(field) || PASSAGE.test(field) }
  }
  if (at === 'collection') {
    const c = await s.db.collections.findOne({ _id: of, $or: [{ owner_id: me }, { people: me }] })
    if (!c || (c.owner_id !== me && !(await areClose(s, me, c.owner_id)))) throw missing()
    return { owner: c.owner_id, open: () => true }
  }
  if (at === 'circle') {
    // Whoever named the conversation is heard by everyone in it.
    const c = await s.db.circles.findOne({ _id: of, 'people.id': me })
    if (!c) throw missing()
    return { owner: c.owner_id, open: () => true }
  }
  if (of === me) return { owner: me, open: () => true }
  // Whom a person trusts with the archive is nobody else's business.
  if (at === 'legacy') throw missing()
  const about = (await areClose(s, me, of)) && (await s.db.abouts.findOne({ _id: of }))
  if (!about || !(at === 'tree' ? treeOpenTo(about, me) : about.shown)) throw missing()
  // The full name is for the person alone.
  return { owner: of, open: (field) => field !== 'full' }
}
/** The text of a recording is the same in all its stories, and so are the voices of its corrections. */
const recordingOf = (field: string) => (PASSAGE.test(field) ? field.split('.')[1]! : null)
async function besideText(s: Member, { at, of, field }: Home) {
  const recording = at === 'memory' ? recordingOf(field) : null
  const places = recording ? ((await s.db.media.findOne({ _id: recording }))?.stories.map((x) => x.id) ?? []) : [of]
  for (const place of places) {
    const found = await reach(s, at, place).catch((e) => { if (e instanceof ApiError) return null; throw e })
    if (found?.open(field)) return true
  }
  return false
}
/** A voice stays only beside something that is there and belongs to the person. */
async function mustExist(s: Member, { at, of, field }: Home, text: string) {
  const me = s.auth.user._id
  const [first, id] = field.split('.')
  if (at === 'memory') {
    const m = await openMemory(s, of)
    if (['title', 'when', 'description'].includes(field) || (PHOTO.test(field) && m.photos?.some((p) => p.id === id))) return
    if ((field === 'theme' && themesOf(s, m).includes(text)) || (field === 'participant' && participantsOf(s, m).some((p) => p.name === text))) return
    if (PASSAGE.test(field) && (await s.db.media.countDocuments({ _id: id, 'stories.id': m._id }))) return
    if (/^fact\.[\w-]+\.(value|relation)$/.test(field) && thoughtsOf(s, m, await s.db.insights.findOne({ _id: m._id })).facts.some((f) => f.id === id)) return
  } else if (at === 'circle') {
    if (field === 'title' && (await s.db.circles.countDocuments({ _id: of, owner_id: me }))) return
  } else if (at === 'legacy') {
    const outside = (await legacyOf(s, me)).keepers.filter((k) => !k.person)
    if (text && ((field === 'keeper' && outside.some((k) => k.name === text)) || (field === 'contact' && outside.some((k) => k.contact === text)))) return
  } else if (at === 'collection') {
    if (field === 'title' && (await s.db.collections.countDocuments({ _id: of, owner_id: me }))) return
  } else if (at === 'tree') {
    if (/^[\w-]+\.(name|years|label|note)$/.test(field) && (await treeOf(s, me)).some((r) => r.id === first)) return
  } else {
    if (field === 'name' || field === 'full') return
    if (PHOTO.test(field) && (await s.db.abouts.countDocuments({ _id: me, 'photos.id': id }))) return
    if (/^line\.[\w-]+\.(text|when)$/.test(field) && (await aboutOf(s, me)).some((x) => x.id === id)) return
  }
  throw missing()
}
const OWN = ['self', 'tree', 'legacy']
const home = z.object({ at: z.enum(['memory', 'collection', 'self', 'tree', 'circle', 'legacy']), of: z.uuid().optional() }).refine((x) => OWN.includes(x.at) || x.of)
/** Keeps a dictated line beside its text. `replace`: the text was said anew, so the voice of the old one goes. */
async function settle(s: Member, n: Note) {
  const me = s.auth.user._id
  if (n.home) return n
  const { replace, field, text, ...x } = home.and(z.object({ field: z.string().max(130), /** For a theme, a participant, or a keeper: which one. */ text: z.string().max(200).default(''), replace: z.boolean().default(false) })).parse(s.req.body)
  const to: Home = { at: x.at, of: OWN.includes(x.at) ? me : x.of!, field }
  if (n.state !== 'written' && n.state !== 'unclear') throw new ApiError('invalid_request', 'The words are still being written down.')
  await mustExist(s, to, text)
  const sealed = WORDED.includes(field) ? { sealed: seal(noteKey(s, n), 'text', { before: '', after: text }) } : {}
  await s.db.transaction(async (tx) => {
    if (replace && !WORDED.includes(field)) await dropNotes(s, tx, { owner_id: me, 'home.at': to.at, ...(recordingOf(field) ? {} : { 'home.of': to.of }), 'home.field': field })
    await s.db.notes.updateOne({ _id: n._id, home: { $exists: false } }, { $set: { state: 'kept', home: to, ...sealed }, $unset: { place: true } }, { session: tx })
  })
  await removeErasedFiles(s)
  return { ...n, state: 'kept' as const, home: to, place: undefined }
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
  return { id: n._id, kind: n.kind, state: n.state, duration_ms: n.duration_ms, created_at: n.created_at, text: text?.after ?? '', /** A voice that stays and whose words are already in the text. */ done: n.state === 'kept' && Boolean(n.sealed), back, place: n.place ?? null }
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
      const list = await s.db.notes.find(listener ? { kind: 'collection', of: listener._id, state: 'kept' } : { kind: x.kind, of: await placeOf(s, x), owner_id: me, home: { $exists: false } }).sort({ _id: 1 }).toArray()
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
      if ((await s.db.notes.countDocuments({ owner_id: me, home: { $exists: false } })) >= MAX_NOTES) throw new ApiError('too_many_notes', 'There are too many spoken notes. Please look through them first.')
      if ((await sentToday(s, me)) + sound.length > s.config.dayBytes) throw new ApiError('quota_exceeded', 'There is no space left.')
      const space = { _id: me, $expr: { $lte: [{ $add: ['$used_bytes', sound.length] }, '$quota_bytes'] } }
      if (!(await s.db.users.countDocuments(space))) throw new ApiError('quota_exceeded', 'There is no space left.')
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
      try {
        await s.db.transaction(async (tx) => {
          const { matchedCount } = await s.db.users.updateOne({ _id: me, $expr: { $lte: [{ $add: ['$used_bytes', file.size] }, '$quota_bytes'] } }, { $inc: { used_bytes: file.size } }, { session: tx })
          if (!matchedCount) throw new ApiError('quota_exceeded', 'There is no space left.')
          await s.db.notes.insertOne(n, { session: tx })
          await countUse(s, tx, me, { sent: file.size })
        })
      } catch (error) {
        await s.storage.remove(notePath({ _id })).catch(() => {})
        throw error
      }
      if (able) await plan(s, undefined, { _id, owner_id: me }, 'dictate', null, true)
      return { note: await show(s, n) }
    },
  },
  {
    // Small voices beside titles, captions, lines about oneself, and cards of the family tree.
    method: 'get', path: '/voices', who: 'member',
    async run(s) {
      const x = home.parse(s.req.query)
      const of = x.of ?? s.auth.user._id
      const { owner, open } = await reach(s, x.at, of)
      const shared = x.at === 'memory' ? (await lineOf(s, of)).filter((f) => f.stories.length > 1).map((f) => f._id) : []
      const list = await s.db.notes.find({ owner_id: owner, 'home.at': x.at, $or: [{ 'home.of': of }, ...shared.map((f) => ({ 'home.field': { $regex: `^words\\.${f}\\.` } }))] }).sort({ _id: 1 }).toArray()
      return { items: list.filter((n) => open(n.home!.field)).map((n) => ({ id: n._id, field: n.home!.field, ...(WORDED.includes(n.home!.field) ? { text: wordsOf(s, n) } : {}), duration_ms: n.duration_ms })) }
    },
  },
  { method: 'get', path: '/notes/:id', who: 'member', run: async (s) => ({ note: await show(s, await own(s)) }) },
  {
    method: 'get', path: '/notes/:id/voice', who: 'member',
    async run(s) {
      const me = s.auth.user._id
      const n = await s.db.notes.findOne({ _id: z.uuid().parse(s.req.params.id) })
      const mayHear = n && (n.owner_id === me || (n.kind === 'collection' && n.state === 'kept' && (await areClose(s, me, n.owner_id)) && (await s.db.collections.countDocuments({ _id: n.of, people: me }))))
      if (!n || (!mayHear && !(n.home && (await besideText(s, n.home))))) throw missing()
      await sendRecording(s, noteKey(s, n), notePath(n), n)
    },
  },
  {
    // The voice itself is the description. Nothing has to be written.
    method: 'put', path: '/notes/:id/keep', who: 'member',
    async run(s) {
      const n = await own(s)
      if (n.kind === 'dictate') return { note: await show(s, await settle(s, n)) }
      await s.db.jobs.deleteMany({ memory_id: n._id, kind: 'dictate' })
      // The words are in the text already, so nobody has to write them down once more.
      const kept = { state: 'kept' as const, sealed: n.state === 'written' || (n.state === 'kept' && n.sealed) ? seal(noteKey(s, n), 'text', { before: '', after: '' }) : null }
      await s.db.notes.updateOne({ _id: n._id }, { $set: kept })
      return { note: await show(s, { ...n, ...kept }) }
    },
  },
  {
    // Also for later, when the assistant has learned the language: then it is taken from the person, not from the old recording.
    method: 'post', path: '/notes/:id/again', who: 'member',
    async run(s) {
      const n = await own(s)
      const language = s.auth.user.speech_language ?? s.auth.user.language
      if (!understands(s, language)) throw new ApiError('language_unknown', 'The assistant does not know this language yet.')
      if (n.state === 'written' || n.sealed || n.home) throw new ApiError('invalid_request', 'It is written already.')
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
