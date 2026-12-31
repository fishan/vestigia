import { z } from 'zod'
import { heard } from './assistant.ts'
import type { Memory } from './db.ts'
import { limit, type Member, type Route } from './http.ts'
import { participantsOf, questionOf, whenOf } from './memories.ts'
import { countThemes, themesOf } from './themes.ts'

/**
 * "My memories": every story with all that is known about it, and a search through the words of the stories.
 * Texts are encrypted in the database, so they are opened here one after another, looked through, and forgotten.
 */
const MAX_STORIES = 2000
const AROUND = 70
const KINDS = ['all', 'open', 'closed', 'waiting', 'together', 'loose', 'unthemed'] as const
type Shelf = (typeof KINDS)[number]

/** Letters that people write in two ways are the same for the search. */
const plain = (text: string) => text.normalize('NFC').toLowerCase().replaceAll('ё', 'е')
/** A few words around what was found, so that the person recognises the story. */
export function around(text: string, words: string[]) {
  const low = plain(text)
  const at = Math.min(...words.map((w) => low.indexOf(w)).filter((n) => n >= 0))
  if (!Number.isFinite(at)) return ''
  const from = at <= AROUND ? 0 : text.indexOf(' ', at - AROUND) + 1 || at
  const to = at + AROUND * 2 >= text.length ? text.length : Math.max(text.lastIndexOf(' ', at + AROUND * 2), at + 1)
  return `${from ? '… ' : ''}${text.slice(from, to).trim()}${to < text.length ? ' …' : ''}`
}

async function shelf(s: Member) {
  const q = z.strictObject({
    text: z.string().trim().max(100).default(''),
    /** One story again, after something about it has changed. */
    only: z.uuid().optional(),
    show: z.enum(KINDS).default('all'),
    /** Only the stories with this theme. */
    theme: z.string().trim().max(40).default(''),
    sort: z.enum(['new', 'old', 'long']).default('new'),
    skip: z.number().int().min(0).max(MAX_STORIES).default(0),
    limit: z.number().int().min(1).max(50).default(20),
  }).parse(s.req.body)
  const me = s.auth.user._id
  if (q.text) await limit(s, 'search', me, 600, 3_600_000)
  const all = await s.db.memories.find({ owner_id: me, status: 'saved', ...(q.only ? { _id: q.only } : {}) }).sort({ _id: -1 }).limit(MAX_STORIES).toArray()
  const ids = all.map((m) => m._id)
  const [media, collections, asks] = await Promise.all([
    s.db.media.find({ memory_id: { $in: ids } }).sort({ part: 1, _id: 1 }).toArray(),
    s.db.collections.find({ owner_id: me }).sort({ _id: 1 }).toArray(),
    // Questions about these stories that still wait for the author.
    s.db.asks.find({ to: me, about: { $in: ids }, answer: null }, { projection: { about: 1 } }).toArray(),
  ])
  const group = <T,>(list: T[], key: (x: T) => string) => { const by = new Map<string, T[]>(); for (const x of list) by.set(key(x), [...(by.get(key(x)) ?? []), x]); return by }
  const files = group(media, (f) => f.memory_id)
  const waiting = group(asks, (a) => a.about!)
  const kept = group(collections.flatMap((c) => c.memory_ids.map((memory) => ({ memory, id: c._id, title: c.title }))), (c) => c.memory)
  const themes = new Map(all.map((m) => [m._id, themesOf(s, m)]))
  const lasting = (m: Memory) => (files.get(m._id) ?? []).reduce((sum, f) => sum + (f.duration_ms ?? 0), 0)
  const belongs: Record<Shelf, (m: Memory) => boolean> = {
    all: () => true,
    open: (m) => Boolean(m.access.people?.length),
    closed: (m) => !m.access.people?.length,
    waiting: (m) => waiting.has(m._id),
    together: (m) => Boolean(m.circle),
    loose: (m) => !kept.has(m._id),
    unthemed: (m) => !themes.get(m._id)!.length,
  }

  // First what is written about the story, and only then what was said in it: opening the texts takes longer.
  const words = plain(q.text).split(/\s+/).filter(Boolean)
  const found = new Map<string, string>()
  let list = all
  if (words.length) {
    list = []
    for (const m of all) {
      const written = [m.title, m.description, whenOf(s, m), ...participantsOf(s, m).map((p) => p.name), ...themes.get(m._id)!, ...(kept.get(m._id) ?? []).map((c) => c.title), ...(files.get(m._id) ?? []).map((f) => questionOf(s, m, f) ?? '')].join(' \n ')
      const missing = words.filter((w) => !plain(written).includes(w))
      const said = missing.length || !words.some((w) => plain(m.title).includes(w)) ? (await heard(s, m)).map((h) => h.segments.map((x) => x.text).join(' ')).join(' ') : ''
      if (missing.length && !missing.every((w) => plain(said).includes(w))) continue
      found.set(m._id, around(said, words))
      list.push(m)
    }
  }
  // Beside every choice stands how many stories it would leave together with the other one.
  const about = countThemes(list.filter(belongs[q.show]).map((m) => themes.get(m._id)!))
  if (q.theme) list = list.filter((m) => themes.get(m._id)!.some((x) => plain(x) === plain(q.theme)))
  const counts = Object.fromEntries(KINDS.map((k) => [k, list.filter(belongs[k]).length])) as Record<Shelf, number>
  list = list.filter(belongs[q.show])
  if (q.sort === 'old') list.sort((a, b) => a.recorded_at.getTime() - b.recorded_at.getTime())
  else if (q.sort === 'long') list.sort((a, b) => lasting(b) - lasting(a))
  else list.sort((a, b) => b.recorded_at.getTime() - a.recorded_at.getTime())

  const page = list.slice(q.skip, q.skip + q.limit)
  const people = await s.db.users.find({ _id: { $in: page.flatMap((m) => m.access.people?.map((p) => p.id) ?? []) } }, { projection: { display_name: 1 } }).toArray()
  return {
    total: list.length,
    voice_ms: list.reduce((sum, m) => sum + lasting(m), 0),
    counts,
    themes: about,
    next: q.skip + page.length < list.length ? q.skip + page.length : null,
    items: page.map((m) => {
      const own = files.get(m._id) ?? []
      const answers = own.filter((f) => f.question_sealed)
      const close = answers.filter((f) => f.ask || f.question_voice).length
      return {
        id: m._id, title: m.title, description: m.description, when: whenOf(s, m), recorded_at: m.recorded_at, circle: m.circle ?? null,
        kind: own[0]?.kind ?? 'audio', recordings: own.length, duration_ms: lasting(m), size: own.reduce((sum, f) => sum + f.size, 0),
        participants: participantsOf(s, m).map((p) => p.name),
        questions: { waiting: waiting.get(m._id)?.length ?? 0, close, assistant: answers.length - close },
        people: (m.access.people ?? []).flatMap((p) => { const name = people.find((u) => u._id === p.id)?.display_name; return name ? [{ id: p.id, name, heard: Boolean(p.heard_at), sign: p.sign ?? null }] : [] }),
        themes: themes.get(m._id)!,
        collections: (kept.get(m._id) ?? []).map((c) => ({ id: c.id, title: c.title })),
        found: found.get(m._id) ?? '',
      }
    }),
  }
}

export const shelfRoutes: Route[] = [
  // The words looked for are in the body: an address would stay in the logs on the way.
  { method: 'post', path: '/memories/search', who: 'member', run: shelf },
]
