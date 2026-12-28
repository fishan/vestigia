// Starts everything for development: a separate database, the API, and the web interface.
import { spawn } from 'node:child_process'
import { homedir } from 'node:os'
import { join } from 'node:path'
import { createServer } from 'vite'
import { startMongo } from './mongo.ts'

const root = join(import.meta.dirname, '..')
const mongo = await startMongo(join(homedir(), '.vestigia/mongo'), 27018)
const api = spawn(process.execPath, ['--watch-path=server', 'server/index.ts'], {
  cwd: root, stdio: 'inherit', env: { ...process.env, MONGO_URL: mongo.url },
})
while (!(await fetch('http://127.0.0.1:3000/api/v1/me').catch(() => null))) await new Promise((r) => setTimeout(r, 200))
const web = await createServer({ root: join(root, 'web') })
await web.listen()
console.log('\nOpen http://localhost:5173\nSign-in codes appear in this window.\n')

async function stop() {
  api.kill()
  await web.close()
  await mongo.stop()
  process.exit(0)
}
process.once('SIGINT', stop)
process.once('SIGTERM', stop)
