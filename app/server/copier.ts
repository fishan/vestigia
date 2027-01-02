// Keeps the second copy. It works apart from the server and is the only one that has the keys of the cloud,
// so whoever breaks into the server still cannot reach the copy.
import { createCloud } from './cloud.ts'
import { readConfig } from './config.ts'
import { AT_ONCE, checkOld, copyDatabase, sendNew, thinOut } from './copies.ts'
import { openDb } from './db.ts'
import { mishap } from './mishap.ts'
import { untie } from './recordings.ts'
import { localStorage } from './storage.ts'

const config = readConfig(process.env)
if (!config.cloud) {
  console.log('There is no second copy yet: COPY_URL, COPY_KEY_ID, and COPY_SECRET are not set.')
  process.exit(0)
}
const db = await openDb(config)
await untie(db, config.masterKey)
const s = { db, config, storage: localStorage(config.filesDir), cloud: createCloud(config.cloud), now: () => new Date() }

let working = true
for (const signal of ['SIGINT', 'SIGTERM'] as const) process.once(signal, () => { working = false; setTimeout(() => process.exit(0), 500) })

const HOUR = 3_600_000
let last = ''
let copied = 0
let thinned = 0
let failures = 0
while (working) {
  let sent = 0
  try {
    sent = await sendNew(s)
    // A recording without the key from the database is lost, so the two go one after the other.
    if (sent || Date.now() - copied > HOUR) {
      last = await copyDatabase(s, last)
      if (!copied || failures) console.log('The second copy in the cloud is up to date.')
      copied = Date.now()
    }
    if (Date.now() - thinned > 6 * HOUR) { await thinOut(s); thinned = Date.now() }
    await checkOld(s)
    failures = 0
  } catch (error) {
    failures++
    // A short break in the connection is not worth a word.
    if (failures === 3 || failures % 100 === 0 || !copied) console.error('The second copy is waiting:', mishap(error))
  }
  // At first there may be many recordings to send.
  await new Promise((r) => setTimeout(r, sent >= AT_ONCE ? 1000 : 5 * 60_000))
}
