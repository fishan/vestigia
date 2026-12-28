// Starts everything for development: a separate database, the API, the assistant, and the web interface.
// It also opens a protected address for phones in the same network: without https they give no microphone or camera.
import { spawn } from 'node:child_process'
import { join } from 'node:path'
import basicSsl from '@vitejs/plugin-basic-ssl'
import { createServer } from 'vite'
import { homeAddress, usualAddress } from './home.ts'
import { startMongo } from './mongo.ts'

const root = join(import.meta.dirname, '..')
const address = homeAddress()
const phoneOrigin = address && `https://${address}:5174`

const mongo = await startMongo(join(root, '.data/mongo'), 27018)
const run = (file: string) => spawn(process.execPath, ['--env-file-if-exists=.env', '--watch', file], {
  cwd: root, stdio: 'inherit', env: { ...process.env, MONGO_URL: mongo.url, ...(phoneOrigin ? { PHONE_ORIGIN: phoneOrigin } : {}) },
})
const api = run('server/index.ts')
while (!(await fetch('http://127.0.0.1:3000/api/v1/me').catch(() => null))) await new Promise((r) => setTimeout(r, 200))
// The assistant is started after the server, which prepares the database.
const worker = run('server/worker.ts')
const servers = [await createServer({ root: join(root, 'web') })]
if (phoneOrigin) {
  servers.push(await createServer({
    root: join(root, 'web'), cacheDir: join(root, 'node_modules/.vite-phone'), plugins: [basicSsl(), usualAddress('http://localhost:5173')], server: { host: true, port: 5174 },
  }))
}
for (const s of servers) await s.listen()
console.log('\nOn this computer open http://localhost:5173\nSign-in codes appear in this window.\n')
if (phoneOrigin) console.log(`On a phone in the same Wi-Fi network open ${phoneOrigin}\nThe phone will warn about the certificate: it was made by this computer. Choose "Advanced" and continue.\n`)

async function stop() {
  api.kill()
  worker.kill()
  await Promise.all(servers.map((s) => s.close()))
  await mongo.stop()
  process.exit(0)
}
process.once('SIGINT', stop)
process.once('SIGTERM', stop)
