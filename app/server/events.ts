import type { ClientSession } from 'mongodb'
import { newId, sha256 } from './crypto.ts'
import type { Db, Event } from './db.ts'

export const userChain = (userId: string) => `user:${userId}`
/** What those who look after the server have done; see panel.ts. */
export const STAFF = 'staff'

const digest = (e: Omit<Event, 'hash'>) =>
  sha256(JSON.stringify([e._id, e.chain, e.seq, e.type, e.actor, e.subject, e.data, e.at.toISOString(), e.prev_hash]))

type NewEvent = Pick<Event, 'chain' | 'type' | 'actor' | 'subject'> & { data?: Record<string, unknown>; at: Date }

/**
 * Adds an event in the same transaction as the change it describes, so neither exists without the other.
 * `data` must not contain names, titles, addresses, or transcripts.
 */
export async function record(db: Db, tx: ClientSession, event: NewEvent) {
  const head = await db.chains.findOneAndUpdate(
    { _id: event.chain },
    { $inc: { seq: 1 }, $setOnInsert: { hash: '' } },
    { upsert: true, returnDocument: 'after', session: tx },
  )
  const body = { _id: newId(event.at.getTime()), data: {}, ...event, seq: head!.seq, prev_hash: head!.hash }
  const hash = digest(body)
  await db.events.insertOne({ ...body, hash }, { session: tx })
  await db.chains.updateOne({ _id: event.chain }, { $set: { hash } }, { session: tx })
}

/** Returns the number of the first damaged event, or null if the chain is intact. */
export async function findDamage(db: Db, chain: string): Promise<number | null> {
  let seq = 0
  let previous = ''
  for await (const { hash, ...event } of db.events.find({ chain }).sort({ seq: 1 })) {
    seq += 1
    if (event.seq !== seq || event.prev_hash !== previous || digest(event) !== hash) return seq
    previous = hash
  }
  const head = await db.chains.findOne({ _id: chain })
  return (head?.seq ?? 0) === seq && (head?.hash ?? '') === previous ? null : seq + 1
}
