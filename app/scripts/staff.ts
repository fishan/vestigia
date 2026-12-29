// Lets a person into the operator panel, or no longer lets them. The application ("npm run live") has to be running.
//   npm run operator -- anna@example.com        looks after the server: everything in docs/en/ADMIN.md
//   npm run checker -- anna@example.com         sees how the server is doing and looks at the documents that keepers send
//   npm run checker -- anna@example.com off     an ordinary person again; the same with "operator"
// Two people have to agree on every document. An operator is made only here, at the computer of the server, and never on a page.
import { openDb, type User } from '../server/db.ts'
import { record, STAFF, userChain } from '../server/events.ts'

const [wanted, email, off] = process.argv.slice(2)
if (!email || !['admin', 'moderator'].includes(wanted ?? '')) {
  console.error('Who? For example: npm run operator -- anna@example.com')
  process.exit(1)
}
const db = await openDb({ mongoUrl: process.env.LIVE_MONGO || 'mongodb://127.0.0.1:27019/?replicaSet=vestigia', mongoDb: process.env.LIVE_DB || 'vestigia' })
const role = (off === 'off' ? 'participant' : wanted) as User['role']
const user = await db.users.findOne({ email: email.trim().toLowerCase() })
if (user && user.role !== role) {
  await db.transaction(async (tx) => {
    await db.users.updateOne({ _id: user._id }, { $set: { role } }, { session: tx })
    const event = { type: 'RoleChanged', actor: { kind: 'system' as const, id: null }, subject: { kind: 'user', id: user._id }, data: { role, reason: 'At the computer of the server' }, at: new Date() }
    for (const chain of [STAFF, userChain(user._id)]) await record(db, tx, { chain, ...event })
  })
}
console.log(!user ? 'Nobody has this address.' : role === 'participant' ? 'Done: this person no longer sees the panel.' : 'Done: the link "Operator panel" is now in the menu of this person. The application has to be loaded again on their device.')
await db.close()
