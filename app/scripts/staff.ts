// Lets a person look at the documents that keepers send, or no longer lets them. "npm run checker -- anna@example.com" and, to end it,
// "npm run checker -- anna@example.com off". The application ("npm run live") has to be running. Two such people have to agree on every document.
import { openDb } from '../server/db.ts'

const [email, off] = process.argv.slice(2)
if (!email) {
  console.error('Who? For example: npm run checker -- anna@example.com')
  process.exit(1)
}
const db = await openDb({ mongoUrl: process.env.LIVE_MONGO || 'mongodb://127.0.0.1:27019/?replicaSet=vestigia', mongoDb: 'vestigia' })
const { matchedCount } = await db.users.updateOne({ email: email.trim().toLowerCase(), role: { $ne: 'admin' } }, { $set: { role: off === 'off' ? 'participant' : 'moderator' } })
console.log(!matchedCount ? 'Nobody has this address.' : off === 'off' ? 'Done: this person no longer sees the documents.' : 'Done: the page "Documents to check" is now on the first page of this person.')
await db.close()
