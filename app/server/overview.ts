import { thoughtsOf } from './assistant.ts'
import type { Route } from './http.ts'

/** With fewer people, the totals of the whole project would tell each of them about the others. */
const ENOUGH_PEOPLE = 10

/** The first page: what the person's archive holds, a conversation that waits for them, and how the project is doing. */
export const overviewRoutes: Route[] = [
  {
    method: 'get', path: '/overview', who: 'member',
    async run(s) {
      const me = s.auth.user._id
      const stories = await s.db.memories.find({ owner_id: me, status: 'saved' }).sort({ _id: -1 }).limit(2000).toArray()
      const ids = stories.map((m) => m._id)
      const lasting = async (match: object) => ((await s.db.media.aggregate<{ ms: number }>([{ $match: match }, { $group: { _id: null, ms: { $sum: { $ifNull: ['$duration_ms', 0] } } } }]).toArray())[0]?.ms ?? 0)
      const [voice_ms, insights, people, close_people, questions_total, questions_answered] = await Promise.all([
        lasting({ owner_id: me, 'stories.id': { $in: ids } }),
        s.db.insights.find({ owner_id: me, _id: { $in: ids } }).sort({ updated_at: -1 }).toArray(),
        s.db.users.countDocuments({ display_name: { $ne: '' } }),
        s.db.bonds.countDocuments({ users: me }),
        s.db.asks.countDocuments({ to: me, circle: { $exists: false } }),
        s.db.asks.countDocuments({ to: me, answer: { $ne: null }, circle: { $exists: false } }),
      ])
      const known = insights.map((i) => { const memory = stories.find((m) => m._id === i._id)!; return { memory, thoughts: thoughtsOf(s, memory, i) } })
      // Only what the person has confirmed: guesses of a program are not counted as their life.
      const facts = known.flatMap((k) => k.thoughts.facts.filter((f) => f.confirmed_by_author))
      const different = (kind: string) => new Set(facts.filter((f) => f.kind === kind).map((f) => f.value.toLowerCase())).size
      const years = facts.filter((f) => f.kind === 'date').flatMap((f) => f.value.match(/(?<!\d)(?:1[89]|20)\d\d(?!\d)/g) ?? []).map(Number)
      const waiting = known.find((k) => k.thoughts.talk && k.thoughts.question)
      const many = people >= ENOUGH_PEOPLE
      return {
        mine: {
          stories: stories.length, voice_ms, people: different('person'), places: different('place'), years: years.length ? [Math.min(...years), Math.max(...years)] : null,
          close_people, questions_total, questions_answered, questions_waiting: Math.max(0, questions_total - questions_answered),
          latest: stories.slice(0, 3).map((m) => ({ id: m._id, title: m.title, recorded_at: m.recorded_at })),
        },
        talk: waiting ? { memory: waiting.memory._id, title: waiting.memory.title, question: waiting.thoughts.question!.text } : null,
        project: { invited: s.config.registration === 'invited', totals: many ? { people, stories: await s.db.memories.countDocuments({ status: 'saved' }), voice_ms: await lasting({}) } : null },
      }
    },
  },
]
