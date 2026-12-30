// Brings the application back from the second copy into a new folder and checks every recording. Nothing is changed in the cloud
// or in the folder of the working application. "npm run restore -- E:/somewhere/new", and, if needed, the time of an older copy.
// "npm run restore -- list" shows the times of all copies. The whole way, step by step: docs/en/RESTORE.md.
import { existsSync, mkdirSync, readdirSync, readFileSync } from 'node:fs'
import { join, resolve } from 'node:path'
import { parseEnv } from 'node:util'
import { createCloud } from '../server/cloud.ts'
import { readConfig } from '../server/config.ts'
import { bringBack, copiesOfDatabase } from '../server/copies.ts'
import { openDb } from '../server/db.ts'
import { localStorage } from '../server/storage.ts'
import { startMongo } from './mongo.ts'

const [to, chosen] = process.argv.slice(2)
const secrets = process.env.LIVE_KEYS || join(import.meta.dirname, '../.env.live')
function stopWith(message: string): never {
  console.error(message)
  process.exit(1)
}
if (!to) stopWith('Where to? For example: npm run restore -- .data/restored')
const folder = resolve(to)
const listing = to === 'list'
if (!listing && existsSync(folder) && readdirSync(folder).length) stopWith(`${folder} is not empty. Choose a new folder.`)
if (!existsSync(secrets)) stopWith('The file app/.env.live with the keys is missing. Put it back from your copy: without it nobody can open the recordings.')
const { cloud, masterKey } = readConfig({ ...process.env, ...parseEnv(readFileSync(secrets, 'utf8')), NODE_ENV: 'development' })
if (!cloud) stopWith('COPY_URL, COPY_KEY_ID, and COPY_SECRET are missing in app/.env.')

if (listing) {
  for (const { time, at } of await copiesOfDatabase(createCloud(cloud))) console.log(`${time}  ${at.toLocaleString()}`)
  process.exit()
}

mkdirSync(folder, { recursive: true })
const mongo = await startMongo(join(folder, 'mongo'), 27021)
try {
  const db = await openDb({ mongoUrl: mongo.url, mongoDb: 'vestigia' })
  const back = await bringBack({ db, storage: localStorage(join(folder, 'files')), cloud: createCloud(cloud), config: { masterKey }, now: () => new Date() }, chosen)
  await db.close()
  console.log(`\nThe copy of ${back.from.toLocaleString()} is in ${folder}\nPeople: ${back.people}. Stories: ${back.stories}. Recordings that match their hashes: ${back.whole}.${back.lost.length ? ` MISSING: ${back.lost.length}.` : ' Nothing is missing.'}\n`)
  process.exitCode = back.lost.length ? 1 : 0
} catch (error) {
  console.error(`It did not work: ${error instanceof Error ? error.message : 'unknown error'}`)
  process.exitCode = 1
} finally {
  await mongo.stop()
}
