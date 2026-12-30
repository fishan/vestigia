import { aboutOf } from './about.ts'
import { thoughtsOf } from './assistant.ts'
import type { Route } from './http.ts'
import { participantsOf, whenOf } from './memories.ts'

type Years = { from: number; to: number }
const END = '(?![\\p{L}\\d])'
const DECADE = new RegExp(`(?<!\\d)((?:1[89]|20)?\\d0)(?:[-‐–]?(?:е|х|ые|ых|годы)|['’]?s)${END}`, 'gu')
const YEAR = /(?<!\d)(1[89]\d\d|20\d\d)(?!\d)/g
const SHORT_YEAR = new RegExp(`(?<!\\d)(\\d\\d)(?:[-‐]?(?:й|м|ый|ом|го))?\\s*(?:год|году|года|г\\.)${END}`, 'gu')
const AGO = new RegExp(`(?<!\\d)(\\d{1,2})\\s*(?:лет|года|год|years?)\\s+(?:тому\\s+)?(?:назад|ago)${END}`, 'u')
const AGE = [new RegExp(`(?<!\\d)(\\d{1,3})\\s*(?:лет|года|years?|годик\\p{L}*)${END}`, 'u'), new RegExp(`(?:мне|исполнил\\p{L}*|aged?|was|at)\\D{0,14}?(\\d{1,2})${END}`, 'u')]

/** People remember in their own way: "1956", "in the 50s", "I was eight". The words stay as they are; the years are only for the order. */
export function yearsOf(words: string, born: number | null, now: number): Years | null {
  const text = words.toLowerCase()
  const span = (list: number[]): Years | null => (list.length ? { from: Math.min(...list), to: Math.max(...list) } : null)
  const decades = [...text.matchAll(DECADE)].flatMap(([, d]) => {
    let from = Number(d)
    // "The 20s" of somebody born in 1948 are not the twenties before their birth.
    if (from < 100) from += born && 1900 + from + 9 < born && 2000 + from <= now ? 2000 : 1900
    return from <= now ? [from, Math.min(from + 9, now)] : []
  })
  const years = [...text.replace(DECADE, ' ').matchAll(YEAR)].map((m) => Number(m[1])).filter((y) => y <= now)
  const exact = span([...decades, ...years])
  if (exact) return exact
  const one = (year: number | null) => (year !== null && year > 1800 && year <= now ? { from: year, to: year } : null)
  const ago = text.match(AGO)
  if (ago) return one(now - Number(ago[1]))
  const mine = /мне|исполнил/.test(text)
  const short = mine ? [] : [...text.matchAll(SHORT_YEAR)].filter((m) => !/\d\s*года$/.test(m[0])).map((m) => (2000 + Number(m[1]) <= now && born && 1900 + Number(m[1]) < born ? 2000 : 1900) + Number(m[1]))
  if (short.length) return span(short)
  const age = AGE.map((r) => text.match(r)?.[1]).find(Boolean) ?? (mine ? text.match(/(?<!\d)(\d{1,2})(?!\d)/)?.[1] : undefined)
  return born && age && Number(age) <= 120 ? one(born + Number(age)) : null
}

/** A life in order: stories, and what people tell about themselves. Nothing here is guessed by a program: only what the author wrote or confirmed. */
export const lifeRoutes: Route[] = [
  {
    method: 'get', path: '/life', who: 'member',
    async run(s) {
      const me = s.auth.user._id
      const now = s.now().getUTCFullYear()
      const [memories, about, insights] = await Promise.all([
        s.db.memories.find({ owner_id: me, status: 'saved' }).sort({ _id: 1 }).limit(2000).toArray(), aboutOf(s, me), s.db.insights.find({ owner_id: me }).toArray(),
      ])
      const media = memories.length
        ? await s.db.media.find({ memory_id: { $in: memories.map((m) => m._id) } }, { projection: { memory_id: 1, duration_ms: 1 } }).toArray()
        : []
      const durationOf = new Map<string, number>()
      for (const f of media) durationOf.set(f.memory_id, (durationOf.get(f.memory_id) ?? 0) + (f.duration_ms ?? 0))
      const birth = about.find((x) => x.kind === 'born')
      const born = (birth && yearsOf(`${birth.when} ${birth.text}`, null, now)?.from) ?? null
      const stories = memories.map((m) => {
        const facts = thoughtsOf(s, m, insights.find((i) => i._id === m._id) ?? null).facts.filter((f) => f.confirmed_by_author)
        const when = whenOf(s, m)
        const participants = participantsOf(s, m).map((p) => p.name)
        // What the author has written about the time comes before the dates mentioned in the story.
        const date = when ? undefined : facts.find((f) => f.kind === 'date' && yearsOf(f.value, born, now))
        const words = when || date?.value || ''
        return {
          id: m._id, version: m.version, title: m.title, recorded_at: m.recorded_at, when: words, from_story: Boolean(date),
          duration_ms: durationOf.get(m._id) ?? 0,
          people: [...new Set([...participants, ...facts.filter((f) => f.kind === 'person').map((f) => f.value)])],
          places: [...new Set(facts.filter((f) => f.kind === 'place').map((f) => f.value))],
          ...(yearsOf(words, born, now) ?? { from: null, to: null }), facts, participants,
        }
      })
      const named = (kind: 'person' | 'place') => {
        const all = new Map<string, { name: string; note: string; stories: { id: string; title: string }[] }>()
        for (const { id, title, facts, participants } of stories) {
          if (kind === 'person') {
            for (const name of participants) {
              const one = all.get(name.toLowerCase()) ?? { name, note: '', stories: [] }
              if (!one.stories.some((x) => x.id === id)) one.stories.push({ id, title })
              all.set(name.toLowerCase(), one)
            }
          }
          for (const f of facts.filter((x) => x.kind === kind)) {
            const one = all.get(f.value.toLowerCase()) ?? { name: f.value, note: '', stories: [] }
            one.note ||= f.note
            if (!one.stories.some((x) => x.id === id)) one.stories.push({ id, title })
            all.set(f.value.toLowerCase(), one)
          }
        }
        return [...all.values()].sort((a, b) => b.stories.length - a.stories.length || a.name.localeCompare(b.name))
      }
      const lines = about.map((x) => ({ kind: x.kind, text: x.text, when: x.when, ...(yearsOf(x.when || x.text, born, now) ?? { from: null, to: null }) }))
      const placed = [
        ...stories.map(({ facts: _, version: __, participants: ___, ...story }) => ({ story, line: null, from: story.from, to: story.to })),
        ...lines.map((line) => ({ story: null, line, from: line.from, to: line.to })),
      ].filter((x) => x.from !== null).sort((a, b) => a.from! - b.from! || Number(Boolean(a.story)) - Number(Boolean(b.story)) || a.to! - b.to!)
      return {
        born, placed,
        // The page asks about these.
        undated: stories.filter((x) => x.from === null).map(({ id, title, recorded_at, when, version }) => ({ id, title, recorded_at, when, version })),
        people: named('person'), places: named('place'),
      }
    },
  },
]
