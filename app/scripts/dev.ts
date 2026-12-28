// Starts everything for development: a separate database, the API, and the web interface.
// With --phone it also opens a protected address for phones in the same network: without https they give no microphone or camera.
import { spawn } from 'node:child_process'
import { networkInterfaces } from 'node:os'
import { join } from 'node:path'
import basicSsl from '@vitejs/plugin-basic-ssl'
import { createServer } from 'vite'
import { startMongo } from './mongo.ts'

/** The address of this computer in the home network. Virtual networks of Docker, WSL, and VPN usually have other ranges. */
function homeAddress() {
  const all = Object.values(networkInterfaces()).flat().filter((a) => a?.family === 'IPv4' && !a.internal).map((a) => a!.address)
  return all.find((a) => a.startsWith('192.168.')) ?? all.find((a) => a.startsWith('10.')) ?? all[0]
}

const root = join(import.meta.dirname, '..')
const address = process.argv.includes('--phone') ? homeAddress() : undefined
if (process.argv.includes('--phone') && !address) console.log('This computer is not connected to a network, so a phone cannot reach it.')
const phoneOrigin = address && `https://${address}:5174`

const mongo = await startMongo(join(root, '.data/mongo'), 27018)
const api = spawn(process.execPath, ['--env-file-if-exists=.env', '--watch', 'server/index.ts'], {
  cwd: root, stdio: 'inherit', env: { ...process.env, MONGO_URL: mongo.url, ...(phoneOrigin ? { PHONE_ORIGIN: phoneOrigin } : {}) },
})
while (!(await fetch('http://127.0.0.1:3000/api/v1/me').catch(() => null))) await new Promise((r) => setTimeout(r, 200))
const servers = [await createServer({ root: join(root, 'web') })]
if (phoneOrigin) {
  servers.push(await createServer({
    root: join(root, 'web'), cacheDir: join(root, 'node_modules/.vite-phone'), plugins: [basicSsl()], server: { host: true, port: 5174 },
  }))
}
for (const s of servers) await s.listen()
console.log('\nOpen http://localhost:5173\nSign-in codes appear in this window.\n')
if (phoneOrigin) console.log(`On a phone in the same Wi-Fi network open ${phoneOrigin}\nThe phone will warn about the certificate: it was made by this computer. Choose "Advanced" and continue.\n`)

async function stop() {
  api.kill()
  await Promise.all(servers.map((s) => s.close()))
  await mongo.stop()
  process.exit(0)
}
process.once('SIGINT', stop)
process.once('SIGTERM', stop)
