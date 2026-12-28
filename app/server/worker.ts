// The assistant works apart from the server: a long story never slows down the page, and a failure here cannot stop recording.
import { hasEars, localEars } from './ai/ears.ts'
import { hasMind, localMind } from './ai/mind.ts'
import { LINES, workOnce } from './assistant.ts'
import { readConfig } from './config.ts'
import { openDb } from './db.ts'
import { localStorage } from './storage.ts'

const config = readConfig(process.env)
if (!hasEars(config.ai)) {
  console.log('The assistant is off: its models are not downloaded. Run "npm run models".')
  process.exit(0)
}
const db = await openDb(config)
const mind = hasMind(config.ai) ? localMind(config.ai) : null
const ears = localEars(config.ai, mind)
console.log(`The assistant is ready${mind ? '' : ', but only turns speech into text: there is no text model'}.`)

let working = true
for (const signal of ['SIGINT', 'SIGTERM'] as const) process.once(signal, () => { working = false; mind?.rest(); setTimeout(() => process.exit(0), 500) })
process.once('exit', () => mind?.rest())
await Promise.all(LINES.map(async (kinds) => {
  while (working) {
    const busy = await workOnce({ db, config, storage: localStorage(config.filesDir), now: () => new Date() }, { ears, mind }, kinds).catch((error) => {
      console.error('The assistant stumbled:', error instanceof Error ? error.message : 'unknown error')
      return false
    })
    if (!busy) await new Promise((r) => setTimeout(r, 500))
  }
}))
