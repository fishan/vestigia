import type { ClientSession } from 'mongodb'
import type { Core, Services } from './http.ts'

/** Counts what happens on the server by the hour, never to whom. The operator sees these numbers; see admin.ts. */
const HOUR = 3_600_000
const KEPT_MS = 8 * 24 * HOUR
type Where = Pick<Core, 'db' | 'now'>

/** A number is never worth a failure of the work itself. */
export async function tally(s: Where, name: string, ms = 0) {
  const hour = new Date(Math.floor(s.now().getTime() / HOUR) * HOUR)
  await s.db.counters.updateOne({ _id: `${name}@${hour.toISOString()}` }, { $inc: { count: 1, ms }, $setOnInsert: { name, hour, expires_at: new Date(hour.getTime() + KEPT_MS) } }, { upsert: true }).catch(() => {})
}
/** For what leaves no other trace, such as a deleted account. */
export const tallyForever = (s: Where, tx: ClientSession, name: string) => s.db.counters.updateOne({ _id: name }, { $inc: { count: 1 }, $setOnInsert: { name, hour: null, ms: 0 } }, { upsert: true, session: tx })

export async function tallies(s: Where, lastMs: number): Promise<Record<string, { count: number; ms: number }>> {
  const rows = await s.db.counters.aggregate<{ _id: string; count: number; ms: number }>([{ $match: { hour: { $gt: new Date(s.now().getTime() - lastMs - HOUR) } } }, { $group: { _id: '$name', count: { $sum: '$count' }, ms: { $sum: '$ms' } } }]).toArray()
  return Object.fromEntries(rows.map((r) => [r._id, { count: r.count, ms: r.ms }]))
}

/** Letters, knocks, and outside services, with their failures counted. */
export function counted(s: Services): Services {
  const watch = <A extends [unknown, ...unknown[]], R>(work: (...a: A) => Promise<R>, name: (first: A[0]) => string, sent = false) => async (...a: A) => {
    try {
      const result = await work(...a)
      if (sent) await tally(s, `${name(a[0])}:sent`)
      return result
    } catch (error) {
      await tally(s, `${name(a[0])}:failed`)
      throw error
    }
  }
  return {
    ...s,
    mailer: watch(s.mailer, () => 'mail', true),
    push: { ...s.push, knock: watch(s.push.knock, () => 'push') },
    providers: { ...s.providers, start: watch(s.providers.start, (name) => `provider:${name}`), finish: watch(s.providers.finish, (name) => `provider:${name}`) },
  }
}

// ---- Work that did not succeed

/** After so many attempts a piece of work waits for the operator. */
export const MAX_ATTEMPTS = 3
export const MAX_TRIES = 3
/** What went wrong, in one technical word. A message may hold a piece of somebody's story, so it is never kept. */
export function codeOf(error: unknown) {
  const { code, name } = (error ?? {}) as { code?: unknown; name?: unknown }
  return [code, name].map(String).find((x) => /^(?!undefined$|Error$)[\w-]{1,40}$/.test(x)) ?? 'UNKNOWN'
}
