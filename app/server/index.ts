import { createApp } from './app.ts'
import { readConfig } from './config.ts'
import { openDb } from './db.ts'
import { recount } from './fair.ts'
import { chooseMailer } from './mail.ts'
import { askAgain } from './farewell.ts'
import { tidyUp } from './memories.ts'
import { mishap } from './mishap.ts'
import { createProviders } from './providers.ts'
import { createPush } from './push.ts'
import { untie } from './recordings.ts'
import { localStorage } from './storage.ts'
import { counted } from './tally.ts'

const config = readConfig(process.env)
const db = await openDb(config)
await untie(db, config.masterKey)
await recount(db)
const services = counted({ db, config, mailer: chooseMailer(config), providers: createProviders(config), push: createPush(config.secret), storage: localStorage(config.filesDir), now: () => new Date() })
const server = createApp(services).listen({ port: config.port, host: config.host }, () => {
  console.log(`Vestigia server is listening on port ${config.port}`)
})

const tidy = () => tidyUp(services).then(() => askAgain(services)).catch((error) => console.error('Regular work failed:', mishap(error)))
tidy()
setInterval(tidy, 15 * 60_000).unref()

for (const signal of ['SIGINT', 'SIGTERM'] as const) {
  process.once(signal, () => server.close(() => db.close().then(() => process.exit(0))))
}
