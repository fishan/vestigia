// For the day when something has gone wrong: docs/en/INCIDENT.md. The application ("npm run live") has to be running.
//   npm run alarm -- doors                  signs everybody out and closes all links and connected AIs; stories are not touched
//   npm run alarm -- letter file.txt        shows the letter and how many people would get it; nothing is sent
//   npm run alarm -- letter file.txt send   sends it to everybody, by letter and in the application
import { readFileSync } from 'node:fs'
import { closeDoors, readNotice, tellEveryone } from '../server/alarm.ts'
import { openDb } from '../server/db.ts'
import { resendMailer } from '../server/mail.ts'

const [what, file, send] = process.argv.slice(2)
if (what !== 'doors' && !(what === 'letter' && file)) {
  console.error('What? "npm run alarm -- doors" or "npm run alarm -- letter file.txt"')
  process.exit(1)
}
const db = await openDb({ mongoUrl: process.env.LIVE_MONGO || 'mongodb://127.0.0.1:27019/?replicaSet=vestigia', mongoDb: process.env.LIVE_DB || 'vestigia' })
const alarm = { db, now: () => new Date() }
try {
  if (what === 'doors') {
    const { people, stayed, links, agents } = await closeDoors(alarm)
    console.log(`Signed out: ${people}. Links closed: ${links}. AIs disconnected: ${agents}.${stayed ? ` Still signed in, because they have no way to come back: ${stayed}.` : ''}`)
  } else {
    const notice = readNotice(readFileSync(file!, 'utf8'))
    if (send !== 'send') {
      for (const { subject, text } of [notice.ru, notice.en]) console.log(`\n--- ${subject}\n\n${text}\n`)
      console.log(`People: ${await db.users.countDocuments()}, with an address: ${await db.users.countDocuments({ email: { $type: 'string' } })}. Nothing has been sent. To send it, add the word "send" at the end.`)
    } else {
      const key = process.env.RESEND_API_KEY
      if (!key) throw new Error('RESEND_API_KEY is missing in app/.env.')
      const { people, letters, failed } = await tellEveryone(alarm, resendMailer(key, process.env.MAIL_FROM || 'Vestigia <signin@vestigia.men>'), notice)
      console.log(`In the application: ${people}. Letters sent now: ${letters}.${failed ? ` NOT SENT: ${failed}. Run the same command again: nobody gets a second letter.` : ''}`)
      process.exitCode = failed ? 1 : 0
    }
  }
} catch (error) {
  console.error(error instanceof Error ? error.message : 'unknown error')
  process.exitCode = 1
} finally {
  await db.close()
}
