import { newId, sha256 } from './crypto.ts'
import type { Db, Language } from './db.ts'
import { record, STAFF, userChain } from './events.ts'
import type { Mailer } from './mail.ts'

/** For the day when something has gone wrong: docs/en/INCIDENT.md. Both are called only at the computer of the server. */
type Alarm = { db: Db; now(): Date }
const KEPT_MS = 90 * 24 * 3_600_000

/**
 * Whoever has come in with somebody else's session, key, or link is outside again. Nothing that people have told is touched.
 * A person who has no way to come back stays signed in: otherwise their stories would be closed to them for good.
 */
export async function closeDoors({ db, now }: Alarm) {
  const signedIn: string[] = await db.sessions.distinct('user_id')
  const back = new Set<string>([
    ...(await db.identities.distinct('user_id')), ...(await db.cards.distinct('user_id', { saved_at: { $ne: null }, lost_at: null })),
    ...(await db.users.distinct('_id', { email: { $type: 'string' } })),
  ])
  const people = signedIn.filter((id) => back.has(id))
  const at = now()
  for (const id of people) await db.transaction(async (tx) => {
    await db.devices.deleteMany({ user_id: id }, { session: tx })
    await db.sessions.deleteMany({ user_id: id }, { session: tx })
    await record(db, tx, { chain: userChain(id), type: 'EveryoneSignedOut', actor: { kind: 'system', id: null }, subject: { kind: 'user', id }, at })
  })
  const links = (await db.readings.deleteMany({})).deletedCount + (await db.treeLinks.deleteMany({})).deletedCount
  const agents = (await db.agentKeys.distinct('agent_id')).length
  for (const started of [db.agentKeys, db.agentRequests, db.codes, db.joins, db.providerRequests]) await started.deleteMany({})
  await db.transaction((tx) => record(db, tx, { chain: STAFF, type: 'EveryoneSignedOut', actor: { kind: 'system', id: null }, subject: { kind: 'staff', id: STAFF }, data: { people: people.length, links, agents }, at }))
  return { people: people.length, stayed: signedIn.length - people.length, links, agents }
}

export type Notice = Record<Language, { subject: string; text: string }>

/** Two letters in one file: Russian, a line with three hyphens, English. The first line of each is its subject. */
export function readNotice(file: string): Notice {
  const parts = file.replaceAll('\r\n', '\n').split(/^---$/m).map((p) => p.trim())
  const [ru, en] = parts.map((p) => { const [subject = '', ...rest] = p.split('\n'); return { subject: subject.trim(), text: rest.join('\n').trim() } })
  if (parts.length !== 2 || !ru?.text || !en?.text) throw new Error('The file needs two letters with a line "---" between them: first Russian, then English. The first line of each is its subject.')
  if (/\[[^\]]*\]/.test(file)) throw new Error('Some [places in brackets] have not been filled in yet.')
  return { ru, en }
}

/** In the application for everybody and by letter for those who have an address. Started again, it goes on from where it stopped. */
export async function tellEveryone({ db, now }: Alarm, mailer: Mailer, notice: Notice, pause = 600) {
  const subject = sha256(JSON.stringify(notice)).slice(0, 32)
  const said = { ru: `${notice.ru.subject}\n\n${notice.ru.text}`, en: `${notice.en.subject}\n\n${notice.en.text}` }
  const done = { people: 0, letters: 0, failed: 0 }
  for (const user of await db.users.find({}, { projection: { email: 1, language: 1 } }).toArray()) {
    const which = { to: user._id, kind: 'notice' as const, subject }
    await db.news.updateOne(which, { $setOnInsert: { _id: newId(now().getTime()), from: null, said, seen: false, expires_at: new Date(now().getTime() + KEPT_MS) } }, { upsert: true })
    done.people++
    if (!user.email || (await db.news.countDocuments({ ...which, mailed: true }))) continue
    try {
      await mailer({ to: user.email, ...notice[user.language] })
      await db.news.updateOne(which, { $set: { mailed: true } })
      done.letters++
    } catch {
      done.failed++
    }
    // The post office takes only a few letters a second.
    await new Promise((r) => setTimeout(r, pause))
  }
  return done
}
