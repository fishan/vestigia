import type { ClientSession } from 'mongodb'
import { z } from 'zod'
import { plan } from './assistant.ts'
import { newId, newToken, sha256 } from './crypto.ts'
import type { About, AboutPhoto, TreeLink } from './db.ts'
import { record, userChain } from './events.ts'
import { countUse, sentToday } from './fair.ts'
import { addressOf, ApiError, limit, type Core, type Member, type Route } from './http.ts'
import { checkSent, onlySound, readBody, removeErasedFiles, sendRecording, TYPES } from './memories.ts'
import { dropVoices } from './notes.ts'
import { areClose, peopleOf } from './people.ts'
import { newKey, open, openKey, putFile, seal } from './vault.ts'

/** What people tell about themselves, line by line: only the lines they have chosen, with a time beside any of them. */
export const ABOUT = ['born', 'parents', 'grew', 'lived', 'family', 'studied', 'worked', 'served', 'languages', 'loves', 'travelled', 'proud', 'dream', 'other'] as const
export type AboutLine = { kind: (typeof ABOUT)[number]; text: string; when: string; /** Made on the page; a voice beside the line holds on to it. */ id?: string }

/** Generational and extended family roles so any branch (great-uncles, cousins, nephews, in-laws) has a clear home. */
export const RELATIVE_ROLES = [
  'great_great_grandparent',
  'great_grandparent',
  'grandparent',
  'grand_uncle_aunt',
  'parent',
  'aunt_uncle',
  'in_law_parent',
  'spouse',
  'sibling',
  'cousin',
  'in_law_peer',
  'child',
  'nephew_niece',
  'in_law_child',
  'grandchild',
  'great_grandchild',
  'other',
] as const
export type RelativeRole = (typeof RELATIVE_ROLES)[number]
export type Relative = {
  id: string
  role: RelativeRole
  label: string
  name: string
  years: string
  note: string
  /** Their accounts among close people. One relative may have two. */
  person_ids: string[]
  /** Graph links to other nodes in the tree (ids of relatives, or `'me'` for the owner). */
  parent_ids?: string[]
  partner_ids?: string[]
  sibling_ids?: string[]
}

const MAX_GREETING = 4 * 1024 ** 2
const MAX_DICTATE = 4 * 1024 ** 2
export const MAX_PHOTOS = 5
const MAX_PHOTO_BYTES = 2 * 1024 ** 2
const PHOTO_MIMES = ['image/jpeg', 'image/png', 'image/webp'] as const
const HOUR = 3_600_000

export type AboutPhotoView = { id: string; main: boolean; caption: string; year: string; size: number; created_at: Date }

function validPhotoBytes(mime: (typeof PHOTO_MIMES)[number], body: Buffer) {
  if (mime === 'image/jpeg') return body.length >= 3 && body[0] === 0xff && body[1] === 0xd8 && body[2] === 0xff
  if (mime === 'image/png') return body.length >= 4 && body[0] === 0x89 && body[1] === 0x50 && body[2] === 0x4e && body[3] === 0x47
  return body.length >= 12 && body.subarray(0, 4).toString('ascii') === 'RIFF' && body.subarray(8, 12).toString('ascii') === 'WEBP'
}

export const greetingPath = (about: Pick<About, '_id' | 'greeting'>) => about.greeting?.path ?? `about_greeting/${about._id}`
export const aboutKey = (s: Core, about: Pick<About, '_id' | 'wrapped_key'>) => openKey(s.config.masterKey, about._id, about.wrapped_key)
/** The file goes from this computer and from the second copy. */
export const dropGreeting = async (s: Core, tx: ClientSession, about: About | null) => {
  if (about?.greeting) await s.db.erasures.updateOne({ _id: greetingPath(about) }, { $set: { _id: greetingPath(about) } }, { upsert: true, session: tx })
}
/** Removes both voice greeting and all profile photos when an account is deleted. */
export const dropAboutFiles = async (s: Core, tx: ClientSession, about: About | null) => {
  await dropGreeting(s, tx, about)
  for (const p of about?.photos ?? []) {
    await s.db.erasures.updateOne({ _id: p.path }, { $set: { _id: p.path } }, { upsert: true, session: tx })
  }
}

const page = z.strictObject({
  shown: z.boolean(),
  items: z.array(z.strictObject({ kind: z.enum(ABOUT), text: z.string().trim().min(1).max(500), when: z.string().trim().max(60).default(''), id: z.uuid().optional() })).max(60),
})

/** At first a relative could have only one account. */
type Before = Omit<Relative, 'person_ids'> & { person_ids?: string[]; person_id?: string | null }
const uniqIds = (xs?: string[]) => [...new Set((xs ?? []).filter(Boolean))]
const manyAccounts = ({ person_id, person_ids = [], parent_ids, partner_ids, sibling_ids, ...r }: Before): Relative => ({
  ...r,
  person_ids: [...new Set([...person_ids, ...(person_id ? [person_id] : [])])],
  ...(parent_ids?.length ? { parent_ids: uniqIds(parent_ids) } : {}),
  ...(partner_ids?.length ? { partner_ids: uniqIds(partner_ids) } : {}),
  ...(sibling_ids?.length ? { sibling_ids: uniqIds(sibling_ids) } : {}),
})

const linkList = z.array(z.string().min(1).max(80)).max(12).optional()
const treeInput = z.strictObject({
  items: z.array(z.strictObject({
    id: z.string().min(1).max(80),
    role: z.enum(RELATIVE_ROLES),
    label: z.string().trim().max(60).default(''),
    name: z.string().trim().min(1).max(120),
    years: z.string().trim().max(60).default(''),
    note: z.string().trim().max(500).default(''),
    person_ids: z.array(z.uuid()).max(10).default([]),
    parent_ids: linkList,
    partner_ids: linkList,
    sibling_ids: linkList,
    /** A page that was opened before there could be several accounts. */
    person_id: z.uuid().nullish(),
  }).transform(manyAccounts)).max(300),
})

async function ensureAbout(s: Member) {
  const me = s.auth.user._id
  const existing = await s.db.abouts.findOne({ _id: me })
  if (existing) return existing
  const wrapped_key = newKey(s.config.masterKey, me)
  const doc: About = { _id: me, shown: false, wrapped_key, sealed: seal(openKey(s.config.masterKey, me, wrapped_key), 'about', []), tree_sealed: null, greeting: null, photos: [], updated_at: s.now() }
  await s.db.abouts.insertOne(doc)
  return doc
}

/** `forOthers`: nothing at all until the person has allowed it. */
export async function aboutOf(s: Core, userId: string, forOthers = false): Promise<AboutLine[]> {
  const about = await s.db.abouts.findOne({ _id: userId, ...(forOthers ? { shown: true } : {}) })
  return about ? (open(openKey(s.config.masterKey, userId, about.wrapped_key), 'about', about.sealed) as AboutLine[]) : []
}

/** Whether somebody close may see the family tree. That they are close is checked before. */
export const treeOpenTo = (about: Pick<About, 'shown' | 'tree_shared_with'>, viewer: string) => about.tree_shared_with !== undefined ? about.tree_shared_with.includes(viewer) : Boolean(about.shown)

/** Family tree entries for the owner, or for a close person when shared with them (falling back to `shown` if per-person sharing was not yet configured).
 *  When viewed by another user, strips third-party user UUIDs from `person_ids` so unrelated accounts are never disclosed. */
export async function treeOf(s: Core, userId: string, viewer?: string | boolean): Promise<Relative[]> {
  const about = await s.db.abouts.findOne({ _id: userId })
  if (!about?.tree_sealed) return []
  if (typeof viewer === 'string') {
    if (!treeOpenTo(about, viewer)) return []
  } else if (viewer === true && !about.shown) {
    return []
  }
  const items = (open(openKey(s.config.masterKey, userId, about.wrapped_key), 'tree', about.tree_sealed) as Before[]).map(manyAccounts)
  if (typeof viewer === 'string' && viewer !== userId) {
    return items.map((r) => ({ ...r, person_ids: r.person_ids.includes(viewer) ? [viewer] : [] }))
  }
  if (viewer === true) {
    return items.map((r) => ({ ...r, person_ids: [] }))
  }
  return items
}

/** Voice greeting metadata, if recorded (and shared when `forOthers`). */
export async function greetingOf(s: Core, userId: string, forOthers = false): Promise<{ duration_ms: number } | null> {
  const about = await s.db.abouts.findOne({ _id: userId, ...(forOthers ? { shown: true } : {}) })
  return about?.greeting ? { duration_ms: about.greeting.duration_ms } : null
}

function readPhotos(s: Core, about: About | null): AboutPhotoView[] {
  if (!about?.photos?.length) return []
  const key = aboutKey(s, about)
  return about.photos.map((p) => {
    const meta = (p.meta_sealed ? open(key, `photo:${p.id}`, p.meta_sealed) : { caption: '', year: '' }) as { caption?: string; year?: string }
    return { id: p.id, main: Boolean(p.main), caption: meta.caption ?? '', year: meta.year ?? '', size: p.size, created_at: p.created_at }
  })
}

/** Profile photos for the owner, or for close people when `shown` is enabled. */
export async function photosOf(s: Core, userId: string, forOthers = false): Promise<AboutPhotoView[]> {
  const about = await s.db.abouts.findOne({ _id: userId, ...(forOthers ? { shown: true } : {}) })
  return readPhotos(s, about)
}

/** Main avatar photo id per close person (only when their "About me" page is shared). */
export async function avatarsOf(s: Core, userIds: string[]): Promise<Map<string, string>> {
  const out = new Map<string, string>()
  if (!userIds.length) return out
  const docs = await s.db.abouts.find({ _id: { $in: userIds }, shown: true, 'photos.0': { $exists: true } }, { projection: { _id: 1, 'photos.id': 1, 'photos.main': 1 } }).toArray()
  for (const d of docs) {
    const main = d.photos?.find((p) => p.main) ?? d.photos?.[0]
    if (main) out.set(d._id, main.id)
  }
  return out
}

const photoMetaInput = z.strictObject({
  caption: z.string().trim().max(240).optional(),
  year: z.string().trim().max(40).optional(),
  main: z.boolean().optional(),
})

export const aboutRoutes: Route[] = [
  {
    method: 'get', path: '/me/about', who: 'member',
    async run(s) {
      const me = s.auth.user._id
      return { shown: (await s.db.abouts.findOne({ _id: me }))?.shown ?? false, items: await aboutOf(s, me) }
    },
  },
  {
    method: 'put', path: '/me/about', who: 'member',
    async run(s) {
      const { shown, items } = page.parse(s.req.body)
      const me = s.auth.user._id
      await s.db.transaction(async (tx) => {
        const existing = await s.db.abouts.findOne({ _id: me }, { session: tx })
        // Keep the existing key when greeting or tree already uses it, so encrypted voice greeting stays readable.
        const wrapped_key = existing?.wrapped_key ?? newKey(s.config.masterKey, me)
        const sealed = seal(openKey(s.config.masterKey, me, wrapped_key), 'about', items)
        await s.db.abouts.updateOne(
          { _id: me },
          { $set: { shown, wrapped_key, sealed, updated_at: s.now() } },
          { upsert: true, session: tx },
        )
        await record(s.db, tx, { chain: userChain(me), type: 'AboutChanged', actor: { kind: 'user', id: me }, subject: { kind: 'user', id: me }, data: { shown }, at: s.now() })
        await dropVoices(s, tx, { at: 'self', of: me }, (field) => field.startsWith('line.') && !items.some((x) => x.id === field.split('.')[1]))
      })
      await removeErasedFiles(s)
      return { shown, items }
    },
  },
  {
    method: 'get', path: '/me/tree', who: 'member',
    async run(s) {
      return { items: await treeOf(s, s.auth.user._id) }
    },
  },
  {
    method: 'get', path: '/me/tree/sharing', who: 'member',
    async run(s) {
      const me = s.auth.user._id
      const [about, close] = await Promise.all([s.db.abouts.findOne({ _id: me }), peopleOf(s, me)])
      const list = about?.tree_shared_with
      return {
        people: close.map((p) => ({
          id: p.id,
          name: p.name,
          open: list !== undefined ? list.includes(p.id) : Boolean(about?.shown),
        })),
      }
    },
  },
  {
    method: 'put', path: '/me/tree/sharing/:person', who: 'member',
    async run(s) {
      const me = s.auth.user._id
      const person = z.uuid().parse(s.req.params.person)
      if (!(await areClose(s, me, person))) throw new ApiError('not_found', 'This person is not in your close people.')
      await ensureAbout(s)
      const close = await peopleOf(s, me)
      await s.db.transaction(async (tx) => {
        const cur = await s.db.abouts.findOne({ _id: me }, { session: tx })
        const base = cur?.tree_shared_with !== undefined ? cur.tree_shared_with : (cur?.shown ? close.map((p) => p.id) : [])
        const next = [...new Set([...base, person])]
        await s.db.abouts.updateOne({ _id: me }, { $set: { tree_shared_with: next, updated_at: s.now() } }, { session: tx })
        await record(s.db, tx, { chain: userChain(me), type: 'AboutChanged', actor: { kind: 'user', id: me }, subject: { kind: 'user', id: person }, data: { tree_shared: true }, at: s.now() })
      })
      const updated = await s.db.abouts.findOne({ _id: me })
      const shared = updated?.tree_shared_with ?? []
      return { people: close.map((p) => ({ id: p.id, name: p.name, open: shared.includes(p.id) })) }
    },
  },
  {
    method: 'delete', path: '/me/tree/sharing/:person', who: 'member',
    async run(s) {
      const me = s.auth.user._id
      const person = z.uuid().parse(s.req.params.person)
      const close = await peopleOf(s, me)
      const existing = await s.db.abouts.findOne({ _id: me })
      if (!close.some((p) => p.id === person) && !(existing?.tree_shared_with ?? []).includes(person)) {
        throw new ApiError('not_found', 'This person is not in your close people.')
      }
      await ensureAbout(s)
      await s.db.transaction(async (tx) => {
        const cur = await s.db.abouts.findOne({ _id: me }, { session: tx })
        const base = cur?.tree_shared_with !== undefined ? cur.tree_shared_with : (cur?.shown ? close.map((p) => p.id) : [])
        const next = base.filter((id) => id !== person)
        await s.db.abouts.updateOne({ _id: me }, { $set: { tree_shared_with: next, updated_at: s.now() } }, { session: tx })
        await record(s.db, tx, { chain: userChain(me), type: 'AboutChanged', actor: { kind: 'user', id: me }, subject: { kind: 'user', id: person }, data: { tree_shared: false }, at: s.now() })
      })
      const updated = await s.db.abouts.findOne({ _id: me })
      const shared = updated?.tree_shared_with ?? []
      return { people: close.map((p) => ({ id: p.id, name: p.name, open: shared.includes(p.id) })) }
    },
  },
  {
    /** Trees shared with me by close people, ready to overlay as toggleable non-destructive layers on my canvas. */
    method: 'get', path: '/me/tree/layers', who: 'member',
    async run(s) {
      const me = s.auth.user._id
      const close = await peopleOf(s, me)
      const ids = close.map((p) => p.id)
      const avatars = await avatarsOf(s, ids)
      const layers = []
      for (const p of close) {
        const items = await treeOf(s, p.id, me)
        if (!items.length) continue
        // Never leak another person's private account list: keep only a reference to `me` if their card points to me.
        const safeItems = items.map((r) => ({ ...r, person_ids: r.person_ids.includes(me) ? [me] : [] }))
        layers.push({ person: { id: p.id, name: p.name, avatar: avatars.get(p.id) ?? null }, items: safeItems })
      }
      return { layers }
    },
  },
  {
    method: 'get', path: '/me/tree/links', who: 'member',
    async run(s) {
      const me = s.auth.user._id
      const list = await s.db.treeLinks.find({ user_id: me, expires_at: { $gt: s.now() } }).sort({ created_at: -1 }).limit(20).toArray()
      return { items: list.map((l) => ({ id: l._id, hide_notes: l.hide_notes, created_at: l.created_at, expires_at: l.expires_at })) }
    },
  },
  {
    // A public link lets someone outside Vestigia see the family tree, so confirm identity first (just like POST /readings).
    method: 'post', path: '/me/tree/links', who: 'confirmed',
    async run(s) {
      const me = s.auth.user._id
      const { days, hide_notes } = z.strictObject({ days: z.union([z.literal(7), z.literal(30)]).default(7), hide_notes: z.boolean().default(true) }).parse(s.req.body ?? {})
      await limit(s, 'tree_link', me, 20, 24 * 3600_000)
      if ((await s.db.treeLinks.countDocuments({ user_id: me, expires_at: { $gt: s.now() } })) >= 10) {
        throw new ApiError('too_many_requests', 'There are too many links. Please close old ones first.')
      }
      const at = s.now()
      const token = newToken()
      const linkDoc: TreeLink = {
        _id: newId(at.getTime()),
        token_hash: sha256(token),
        user_id: me,
        hide_notes,
        created_at: at,
        expires_at: new Date(at.getTime() + days * 24 * 3600_000),
      }
      await s.db.transaction(async (tx) => {
        await s.db.treeLinks.insertOne(linkDoc, { session: tx })
        await record(s.db, tx, { chain: userChain(me), type: 'AboutChanged', actor: { kind: 'user', id: me }, subject: { kind: 'user', id: me }, data: { tree_link: true, days, hide_notes }, at })
      })
      return { id: linkDoc._id, token, hide_notes, created_at: at, expires_at: linkDoc.expires_at }
    },
  },
  {
    method: 'delete', path: '/me/tree/links/:id', who: 'member',
    async run(s) {
      const me = s.auth.user._id
      const id = z.uuid().parse(s.req.params.id)
      await s.db.transaction(async (tx) => {
        const { deletedCount } = await s.db.treeLinks.deleteOne({ _id: id, user_id: me }, { session: tx })
        if (deletedCount) await record(s.db, tx, { chain: userChain(me), type: 'AboutChanged', actor: { kind: 'user', id: me }, subject: { kind: 'user', id: me }, data: { tree_link_closed: true }, at: s.now() })
      })
      return { ok: true }
    },
  },
  {
    /** Public read-only family tree opened via a temporary share link (rate-limited, refuses blocked owners, no stories or private account IDs). */
    method: 'get', path: '/tree/:token', who: 'anyone',
    async run(s) {
      await limit(s, 'tree_view', addressOf(s.req), 60, HOUR)
      const token = String(s.req.params.token ?? '').trim()
      if (!token || token.length > 128) throw new ApiError('not_found', 'This link has expired or been closed.')
      const link = await s.db.treeLinks.findOne({ token_hash: sha256(token), expires_at: { $gt: s.now() } })
      if (!link) throw new ApiError('not_found', 'This link has expired or been closed.')
      const owner = await s.db.users.findOne({ _id: link.user_id }, { projection: { display_name: 1, blocked_at: 1 } })
      if (!owner || owner.blocked_at) throw new ApiError('not_found', 'This link has expired or been closed.')
      const items = await treeOf(s, link.user_id)
      return {
        owner_name: owner.display_name ?? '',
        expires_at: link.expires_at,
        items: items.map((r) => ({ ...r, note: link.hide_notes ? '' : r.note, person_ids: [] })),
      }
    },
  },
  {
    method: 'put', path: '/me/tree', who: 'member',
    async run(s) {
      const { items } = treeInput.parse(s.req.body)
      const me = s.auth.user._id
      await s.db.transaction(async (tx) => {
        const existing = await s.db.abouts.findOne({ _id: me }, { session: tx })
        const wrapped_key = existing?.wrapped_key ?? newKey(s.config.masterKey, me)
        const key = openKey(s.config.masterKey, me, wrapped_key)
        const tree_sealed = seal(key, 'tree', items)
        if (existing) {
          await s.db.abouts.updateOne({ _id: me }, { $set: { tree_sealed, updated_at: s.now() } }, { session: tx })
        } else {
          await s.db.abouts.insertOne({ _id: me, shown: false, wrapped_key, sealed: seal(key, 'about', []), tree_sealed, greeting: null, updated_at: s.now() }, { session: tx })
        }
        await record(s.db, tx, { chain: userChain(me), type: 'AboutChanged', actor: { kind: 'user', id: me }, subject: { kind: 'user', id: me }, data: { tree: items.length }, at: s.now() })
        await dropVoices(s, tx, { at: 'tree', of: me }, (field) => !items.some((x) => x.id === field.split('.')[0]))
      })
      await removeErasedFiles(s)
      return { items }
    },
  },
  {
    method: 'get', path: '/me/about/greeting/meta', who: 'member',
    async run(s) {
      return { greeting: await greetingOf(s, s.auth.user._id) }
    },
  },
  {
    method: 'post', path: '/me/about/greeting', who: 'member',
    async run(s) {
      const me = s.auth.user._id
      await limit(s, 'about_greeting', me, 20, HOUR)
      const { duration_ms } = z.object({ duration_ms: z.coerce.number().int().min(300).max(2 * 60_000) }).parse(s.req.query)
      const mime = z.enum(TYPES.audio).parse(s.req.headers['content-type'])
      const sound = await readBody(s, MAX_GREETING)
      checkSent(s.req, sound)
      onlySound(sound)
      if ((await sentToday(s, me)) + sound.length > s.config.dayBytes) throw new ApiError('quota_exceeded', 'There is no space left.')
      const existing = await ensureAbout(s)
      const preDelta = Math.max(0, sound.length - (existing.greeting?.size ?? 0))
      if (preDelta > 0 && !(await s.db.users.countDocuments({ _id: me, $expr: { $lte: [{ $add: ['$used_bytes', preDelta] }, '$quota_bytes'] } }))) {
        throw new ApiError('quota_exceeded', 'There is no space left.')
      }
      if ((await s.storage.free()) - sound.length < s.config.minFreeBytes) throw new ApiError('quota_exceeded', 'There is no space left.')
      // A new name every time: the old file may be on its way to the second copy, or out of it.
      const path = `about_greeting/${newId(s.now().getTime())}`
      const file = await putFile(s.storage, aboutKey(s, existing), path, (async function* () { yield sound })())
      const greeting = { path, mime, duration_ms, size: file.size, sha256: file.sha256 }
      try {
        await s.db.transaction(async (tx) => {
          const prev = await s.db.abouts.findOneAndUpdate({ _id: me }, { $set: { greeting, updated_at: s.now() } }, { returnDocument: 'before', session: tx })
          const delta = file.size - (prev?.greeting?.size ?? 0)
          if (delta > 0) {
            const { matchedCount } = await s.db.users.updateOne({ _id: me, $expr: { $lte: [{ $add: ['$used_bytes', delta] }, '$quota_bytes'] } }, { $inc: { used_bytes: delta } }, { session: tx })
            if (!matchedCount) throw new ApiError('quota_exceeded', 'There is no space left.')
          } else if (delta < 0) {
            await s.db.users.updateOne({ _id: me }, [{ $set: { used_bytes: { $max: [0, { $subtract: ['$used_bytes', -delta] }] } } }], { session: tx })
          }
          await countUse(s, tx, me, { sent: file.size })
          await dropGreeting(s, tx, prev)
        })
      } catch (error) {
        await s.storage.remove(path).catch(() => {})
        throw error
      }
      await removeErasedFiles(s)
      return { greeting: { duration_ms } }
    },
  },
  {
    method: 'delete', path: '/me/about/greeting', who: 'member',
    async run(s) {
      const me = s.auth.user._id
      await s.db.transaction(async (tx) => {
        const prev = await s.db.abouts.findOneAndUpdate({ _id: me }, { $set: { greeting: null, updated_at: s.now() } }, { returnDocument: 'before', session: tx })
        if (prev?.greeting?.size) {
          await s.db.users.updateOne({ _id: me }, [{ $set: { used_bytes: { $max: [0, { $subtract: ['$used_bytes', prev.greeting.size] }] } } }], { session: tx })
        }
        await dropGreeting(s, tx, prev)
      })
      await removeErasedFiles(s)
      return { greeting: null }
    },
  },
  {
    method: 'get', path: '/me/about/greeting', who: 'member',
    async run(s) {
      const me = s.auth.user._id
      const about = await s.db.abouts.findOne({ _id: me })
      if (!about?.greeting) throw new ApiError('not_found', 'Not found.')
      await sendRecording(s, aboutKey(s, about), greetingPath(about), about.greeting)
    },
  },
  {
    method: 'get', path: '/people/:person/about/greeting', who: 'member',
    async run(s) {
      const person = z.uuid().parse(s.req.params.person)
      const me = s.auth.user._id
      if (person !== me && !(await areClose(s, me, person))) throw new ApiError('not_found', 'Not found.')
      const about = await s.db.abouts.findOne({ _id: person, ...(person === me ? {} : { shown: true }) })
      if (!about?.greeting) throw new ApiError('not_found', 'Not found.')
      await sendRecording(s, aboutKey(s, about), greetingPath(about), about.greeting)
    },
  },
  {
    method: 'get', path: '/me/about/photos', who: 'member',
    async run(s) {
      return { items: await photosOf(s, s.auth.user._id) }
    },
  },
  {
    method: 'post', path: '/me/about/photos', who: 'member',
    async run(s) {
      const me = s.auth.user._id
      await limit(s, 'about_photo', me, 30, HOUR)
      const parsedMime = z.enum(PHOTO_MIMES).safeParse(s.req.headers['content-type'])
      if (!parsedMime.success) throw new ApiError('photo_kind', 'Please choose a JPEG, PNG, or WebP photograph.')
      const mime = parsedMime.data
      const q = z.object({
        caption: z.string().trim().max(240).optional().default(''),
        year: z.string().trim().max(40).optional().default(''),
        main: z.enum(['true', 'false']).optional(),
      }).parse(s.req.query)
      let body: Buffer
      try {
        body = await readBody(s, MAX_PHOTO_BYTES)
      } catch (e) {
        if (e instanceof ApiError && e.code === 'invalid_request') throw new ApiError('photo_size', 'This photograph is too large.')
        throw e
      }
      checkSent(s.req, body)
      if (!validPhotoBytes(mime, body)) throw new ApiError('photo_kind', 'Please choose a JPEG, PNG, or WebP photograph.')
      const about = await ensureAbout(s)
      if ((about.photos?.length ?? 0) >= MAX_PHOTOS) throw new ApiError('too_many_photos', 'You can keep up to five photographs here.')
      const space = { _id: me, $expr: { $lte: [{ $add: ['$used_bytes', body.length] }, '$quota_bytes'] } }
      if (!(await s.db.users.countDocuments(space))) throw new ApiError('quota_exceeded', 'There is no space left.')
      if ((await s.storage.free()) - body.length < s.config.minFreeBytes) throw new ApiError('quota_exceeded', 'There is no space left.')
      const id = newId(s.now().getTime())
      const path = `about_photos/${id}`
      const key = aboutKey(s, about)
      const file = await putFile(s.storage, key, path, (async function* () { yield body })())
      const now = s.now()
      const meta_sealed = seal(key, `photo:${id}`, { caption: q.caption, year: q.year })
      const makeMain = q.main === 'true' || !(about.photos?.length)
      let updated: About | null = null
      try {
        await s.db.transaction(async (tx) => {
          const cur = await s.db.abouts.findOne({ _id: me }, { session: tx })
          const currentPhotos = cur?.photos ?? []
          if (currentPhotos.length >= MAX_PHOTOS) throw new ApiError('too_many_photos', 'You can keep up to five photographs here.')
          const { matchedCount: fits } = await s.db.users.updateOne(space, { $inc: { used_bytes: file.size } }, { session: tx })
          if (!fits) throw new ApiError('quota_exceeded', 'There is no space left.')
          const nextPhoto: AboutPhoto = { id, path, mime, size: file.size, sha256: file.sha256, main: makeMain || currentPhotos.length === 0, meta_sealed, created_at: now }
          const nextPhotos = [...currentPhotos.map((p) => (nextPhoto.main ? { ...p, main: false } : p)), nextPhoto]
          updated = await s.db.abouts.findOneAndUpdate({ _id: me }, { $set: { photos: nextPhotos, updated_at: now } }, { returnDocument: 'after', session: tx })
          await record(s.db, tx, { chain: userChain(me), type: 'AboutChanged', actor: { kind: 'user', id: me }, subject: { kind: 'user', id: me }, data: { photos: nextPhotos.length }, at: now })
        })
      } catch (e) {
        await s.storage.remove(path).catch(() => {})
        throw e
      }
      const items = readPhotos(s, updated)
      return { photo: items.find((p) => p.id === id)!, items }
    },
  },
  {
    method: 'patch', path: '/me/about/photos/:photo', who: 'member',
    async run(s) {
      const me = s.auth.user._id
      const photoId = z.uuid().parse(s.req.params.photo)
      const patch = photoMetaInput.parse(s.req.body)
      let updated: About | null = null
      await s.db.transaction(async (tx) => {
        const cur = await s.db.abouts.findOne({ _id: me }, { session: tx })
        const list = cur?.photos ?? []
        const target = list.find((p) => p.id === photoId)
        if (!cur || !target) throw new ApiError('not_found', 'Not found.')
        const key = aboutKey(s, cur)
        const existingMeta = (target.meta_sealed ? open(key, `photo:${target.id}`, target.meta_sealed) : { caption: '', year: '' }) as { caption?: string; year?: string }
        const nextMeta = {
          caption: patch.caption !== undefined ? patch.caption : (existingMeta.caption ?? ''),
          year: patch.year !== undefined ? patch.year : (existingMeta.year ?? ''),
        }
        const nextSealed = seal(key, `photo:${target.id}`, nextMeta)
        const nextList = list.map((p) => {
          if (p.id === photoId) return { ...p, meta_sealed: nextSealed, main: patch.main === true ? true : p.main }
          return patch.main === true ? { ...p, main: false } : p
        })
        updated = await s.db.abouts.findOneAndUpdate({ _id: me }, { $set: { photos: nextList, updated_at: s.now() } }, { returnDocument: 'after', session: tx })
        await record(s.db, tx, { chain: userChain(me), type: 'AboutChanged', actor: { kind: 'user', id: me }, subject: { kind: 'user', id: me }, data: { photo_updated: true }, at: s.now() })
      })
      return { items: readPhotos(s, updated) }
    },
  },
  {
    method: 'delete', path: '/me/about/photos/:photo', who: 'member',
    async run(s) {
      const me = s.auth.user._id
      const photoId = z.uuid().parse(s.req.params.photo)
      let updated: About | null = null
      await s.db.transaction(async (tx) => {
        const cur = await s.db.abouts.findOne({ _id: me }, { session: tx })
        const list = cur?.photos ?? []
        const target = list.find((p) => p.id === photoId)
        if (!cur || !target) throw new ApiError('not_found', 'Not found.')
        const rest = list.filter((p) => p.id !== photoId)
        const nextList = target.main && rest.length > 0 && !rest.some((p) => p.main)
          ? rest.map((p, i) => (i === 0 ? { ...p, main: true } : p))
          : rest
        updated = await s.db.abouts.findOneAndUpdate({ _id: me }, { $set: { photos: nextList, updated_at: s.now() } }, { returnDocument: 'after', session: tx })
        await s.db.users.updateOne({ _id: me }, { $inc: { used_bytes: -target.size } }, { session: tx })
        await s.db.erasures.updateOne({ _id: target.path }, { $set: { _id: target.path } }, { upsert: true, session: tx })
        await dropVoices(s, tx, { at: 'self', of: me }, (field) => field.startsWith(`photo.${photoId}.`))
        await record(s.db, tx, { chain: userChain(me), type: 'AboutChanged', actor: { kind: 'user', id: me }, subject: { kind: 'user', id: me }, data: { photos: nextList.length }, at: s.now() })
      })
      await removeErasedFiles(s)
      return { items: readPhotos(s, updated) }
    },
  },
  {
    method: 'get', path: '/me/about/photos/:photo', who: 'member',
    async run(s) {
      const me = s.auth.user._id
      const photoId = z.uuid().parse(s.req.params.photo)
      const about = await s.db.abouts.findOne({ _id: me })
      const photo = about?.photos?.find((p) => p.id === photoId)
      if (!about || !photo) throw new ApiError('not_found', 'Not found.')
      await sendRecording(s, aboutKey(s, about), photo.path, photo)
    },
  },
  {
    method: 'get', path: '/people/:person/about/photos/:photo', who: 'member',
    async run(s) {
      const person = z.uuid().parse(s.req.params.person)
      const photoId = z.uuid().parse(s.req.params.photo)
      const me = s.auth.user._id
      if (person !== me && !(await areClose(s, me, person))) throw new ApiError('not_found', 'Not found.')
      const about = await s.db.abouts.findOne({ _id: person, ...(person === me ? {} : { shown: true }) })
      const photo = about?.photos?.find((p) => p.id === photoId)
      if (!about || !photo) throw new ApiError('not_found', 'Not found.')
      await sendRecording(s, aboutKey(s, about), photo.path, photo)
    },
  },
]
