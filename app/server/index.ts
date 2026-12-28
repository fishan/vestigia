import { createApp } from './app.ts'
import { readConfig } from './config.ts'
import { openDb } from './db.ts'
import { chooseMailer } from './mail.ts'
import { createProviders } from './providers.ts'

const config = readConfig(process.env)
const db = await openDb(config)
const server = createApp({ db, config, mailer: chooseMailer(config), providers: createProviders(config), now: () => new Date() }).listen(config.port, () => {
  console.log(`Vestigia server is listening on port ${config.port}`)
})

for (const signal of ['SIGINT', 'SIGTERM'] as const) {
  process.once(signal, () => server.close(() => db.close().then(() => process.exit(0))))
}
