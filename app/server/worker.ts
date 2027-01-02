// The assistant works apart from the server: a long story never slows down the page, and a failure here cannot stop recording.
import { existsSync } from 'node:fs'
import { hasEars, localEars } from './ai/ears.ts'
import { hasMind, localMind } from './ai/mind.ts'
import { LINES, workOnce } from './assistant.ts'
import { readConfig } from './config.ts'
import { prepareOne, tryAgain } from './listening.ts'
import { openDb } from './db.ts'
import { mishap } from './mishap.ts'
import { untie } from './recordings.ts'
import { localStorage } from './storage.ts'

const config = readConfig(process.env)
const db = await openDb(config)
await untie(db, config.masterKey)
const services = { db, config, storage: localStorage(config.filesDir), now: () => new Date() }
const { ffmpeg } = config.ai
const mind = hasEars(config.ai) && hasMind(config.ai) ? localMind(config.ai) : null
const ears = hasEars(config.ai) ? localEars(config.ai, mind) : null
console.log(ears ? `The assistant is ready${mind ? '' : ', but only turns speech into text: there is no text model'}.` : 'The assistant is off: its models are not downloaded. Run "npm run models".')

await tryAgain(services)
let working = true
for (const signal of ['SIGINT', 'SIGTERM'] as const) process.once(signal, () => { working = false; mind?.rest(); setTimeout(() => process.exit(0), 500) })
process.once('exit', () => mind?.rest())
async function keepAt(work: () => Promise<boolean>, rest_ms: number) {
  while (working) {
    const busy = await work().catch((error) => {
      console.error('The assistant stumbled:', mishap(error))
      return false
    })
    if (!busy) await new Promise((r) => setTimeout(r, rest_ms))
  }
}
await Promise.all([
  ...(ears ? LINES.map((kinds) => keepAt(() => workOnce(services, { ears, mind }, kinds), 500)) : []),
  // Copies for listening need no models and no permission: nobody reads or hears anything here.
  ...(ffmpeg && existsSync(ffmpeg) ? [keepAt(() => prepareOne(services, ffmpeg), 2000)] : []),
])
