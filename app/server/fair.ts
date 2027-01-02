import type { ClientSession } from 'mongodb'
import type { Db } from './db.ts'
import type { Core } from './http.ts'
import { keptElsewhere, lineOf } from './recordings.ts'

/**
 * Nobody sees a counter of minutes here, and an ordinary person never meets these limits. They stop those who would use the service
 * as a free factory of transcripts: upload, take the text, delete, repeat. A story is never refused for it: its words only come later.
 */
const DAY = 24 * 3_600_000
export const MB = 1024 ** 2
/** About eight hours of voice. From then on the words of others come first. */
const MUCH_TODAY = 230 * MB
/** About five hours in a week, deleted soon after their words had been written down. */
const MUCH_DROPPED = 150 * MB
/** Whoever deletes an old story is not taking a text and running away. */
const SOON_MS = 3 * DAY
export const PAUSE_MS = DAY

const dayOf = (at: Date) => at.toISOString().slice(0, 10)

export async function countUse(s: Core, tx: ClientSession | undefined, userId: string, what: { sent?: number; dropped?: number }) {
  const at = s.now()
  await s.db.uses.updateOne(
    { _id: `${userId}:${dayOf(at)}` },
    { $inc: { sent: what.sent ?? 0, dropped: what.dropped ?? 0 }, $setOnInsert: { user_id: userId, expires_at: new Date(at.getTime() + 7 * DAY) } },
    { upsert: true, session: tx },
  )
}

export const sentToday = async (s: Core, userId: string) => (await s.db.uses.findOne({ _id: `${userId}:${dayOf(s.now())}` }))?.sent ?? 0

/**
 * Counts the space of every person anew, from what really lies here. Voices of questions, greetings and dictations were once not counted,
 * and deleting those would give back space that was never taken. Runs before the server opens, when nothing else changes the numbers.
 */
export async function recount(db: Db) {
  const total = new Map<string, number>()
  const add = (owner: string, ...files: ({ size: number } | null | undefined)[]) => total.set(owner, files.reduce((sum, f) => sum + (f?.size ?? 0), total.get(owner) ?? 0))
  for await (const f of db.media.find({}, { projection: { owner_id: 1, size: 1 } })) add(f.owner_id, f)
  for await (const u of db.uploads.find({}, { projection: { owner_id: 1, parts: 1 } })) add(u.owner_id, ...u.parts)
  for await (const m of db.memories.find({ 'photos.0': { $exists: true } }, { projection: { owner_id: 1, photos: 1 } })) add(m.owner_id, ...m.photos!)
  for await (const a of db.abouts.find({}, { projection: { greeting: 1, photos: 1 } })) add(a._id, a.greeting, ...(a.photos ?? []))
  for await (const n of db.notes.find({}, { projection: { owner_id: 1, size: 1 } })) add(n.owner_id, n)
  for await (const a of db.asks.find({ voice: { $exists: true } }, { projection: { from: 1, voice: 1 } })) add(a.from, a.voice)
  let changed = 0
  for await (const u of db.users.find({}, { projection: { used_bytes: 1 } })) {
    const used_bytes = total.get(u._id) ?? 0
    if (used_bytes !== u.used_bytes) changed += (await db.users.updateOne({ _id: u._id, used_bytes: u.used_bytes }, { $set: { used_bytes } })).modifiedCount
  }
  return changed
}

/** A story was deleted, or brought back, soon after it had become a text. */
export async function countDropped(s: Core, tx: ClientSession, memory: { _id: string; owner_id: string; created_at: Date }, deletedAt: Date, back = false) {
  if (deletedAt.getTime() - memory.created_at.getTime() > SOON_MS) return
  // What stays in another story is not dropped. A deleted one does not count: it would be a way around.
  const all = await lineOf(s, memory._id, tx)
  const elsewhere = await keptElsewhere(s, all, memory._id, tx)
  const line = all.filter((f) => !elsewhere.get(f._id)!.length)
  if (!(await s.db.transcripts.countDocuments({ media_id: { $in: line.map((f) => f._id) } }, { session: tx }))) return
  const size = line.reduce((sum, f) => sum + f.size, 0)
  await countUse(s, tx, memory.owner_id, { dropped: back ? -size : size })
}

export async function paceOf(s: Core, userId: string, tx?: ClientSession): Promise<'usual' | 'later' | 'paused'> {
  const days = await s.db.uses.find({ user_id: userId, expires_at: { $gt: s.now() } }, { session: tx }).toArray()
  const [sent, dropped] = [days.reduce((sum, d) => sum + d.sent, 0), days.reduce((sum, d) => sum + d.dropped, 0)]
  if (dropped > MUCH_DROPPED && dropped * 2 > sent) return 'paused'
  return (days.find((d) => d._id === `${userId}:${dayOf(s.now())}`)?.sent ?? 0) > MUCH_TODAY ? 'later' : 'usual'
}
