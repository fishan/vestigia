// Runs the application for real people from this computer: its own database, keys, and assistant, apart from development.
// Cloudflare Tunnel leads the public address here. The computer opens no ports, and its own address stays unknown.
import { execFileSync, spawn, spawnSync, type ChildProcess } from 'node:child_process'
import { randomBytes } from 'node:crypto'
import { appendFileSync, chmodSync, cpSync, existsSync, mkdirSync, readFileSync, renameSync, rmSync, statSync, writeFileSync } from 'node:fs'
import { hostname } from 'node:os'
import { join } from 'node:path'
import { parseEnv } from 'node:util'
import { build } from 'vite'
import { newToken, sha256 } from '../server/crypto.ts'
import { openDb } from '../server/db.ts'
import { download } from './download.ts'
import { startMongo } from './mongo.ts'

const root = join(import.meta.dirname, '..')
// The keys are kept apart from the recordings, so that a stolen copy of the folder opens nothing.
const live = process.env.LIVE_DIR || join(root, '.data/live')
const secrets = process.env.LIVE_KEYS || join(root, '.env.live')
const PORT = 8090
const origin = new URL(process.env.LIVE_ORIGIN || 'https://app.vestigia.men').origin
const host = new URL(origin).hostname
const domain = host.split('.').slice(-2).join('.')
const RELEASE = 'https://github.com/cloudflare/cloudflared/releases/download/2026.12.2'
const PROGRAMS: Record<string, [file: string, size: number, sha256: string]> = {
  'win32-x64': ['cloudflared-windows-amd64.exe', 56006800, '6957105acaf646bd45a85f651057bde93738a7124dc41d6324f8abfe530a7264'],
  'linux-x64': ['cloudflared-linux-amd64', 40733367, '758796d8fdea3c095a6899865e50a7a80b99d12d63a6e0e881ac14dcb1da51c2'],
  'linux-arm64': ['cloudflared-linux-arm64', 38129246, '4dcab96c353485a9b7f3919c2762f2875560553469460c821a696b6f16e2d947'],
}
function stopWith(message: string): never {
  console.error(`\n${message}\n`)
  process.exit(1)
}

// ---- Keys

if (existsSync(join(live, 'mongo')) && !existsSync(secrets)) {
  stopWith('There are recordings in app/.data/live, but the file app/.env.live with their keys is missing.\nPut it back from your copy. New keys would not open the old recordings.')
}
mkdirSync(live, { recursive: true })
if (!existsSync(secrets)) {
  appendFileSync(secrets, `# The keys of all recordings of the real application. If this file is lost, every recording is lost.\n# Keep a copy away from this computer, for example on a flash drive. Never publish it.\nMASTER_KEY=${randomBytes(32).toString('base64')}\nAPP_SECRET=${randomBytes(32).toString('hex')}\n`, { mode: 0o600 })
  console.log('New keys are in app/.env.live. Copy this file to a flash drive: without it nobody can open the recordings.')
}
if (!process.env.RESEND_API_KEY) stopWith('RESEND_API_KEY is missing in app/.env: without it nobody will receive a sign-in code.')

// ---- The tunnel

const tunnelHome = join(live, 'tunnel')
const cert = join(tunnelHome, '.cloudflared/cert.pem')
const credentials = join(tunnelHome, 'credentials.json')
const place = join(tunnelHome, 'tunnel.json')
const program = join(live, process.platform === 'win32' ? 'cloudflared.exe' : 'cloudflared')
// All its files stay in the folder of the project.
// It needs no keys of ours: they are taken out, so that the program of the tunnel never holds them.
const tunnelEnv = { ...Object.fromEntries(Object.entries(process.env).filter(([name]) => !/SECRET|KEY|TOKEN|PASSWORD|COPY_|RELAY_|MONGO/i.test(name))), HOME: tunnelHome, USERPROFILE: tunnelHome }
const cloudflared = (...args: string[]) => execFileSync(program, args, { env: tunnelEnv, encoding: 'utf8', stdio: ['ignore', 'pipe', 'pipe'] })

mkdirSync(join(tunnelHome, '.cloudflared'), { recursive: true })
if (!existsSync(program)) {
  const found = PROGRAMS[`${process.platform}-${process.arch}`] ?? stopWith('There is no tunnel program for this system.')
  console.log('Cloudflare Tunnel: 56 MB')
  await download({ name: 'Cloudflare Tunnel', url: `${RELEASE}/${found[0]}`, size: found[1], sha256: found[2] }, `${program}.part`)
  renameSync(`${program}.part`, program)
  chmodSync(program, 0o755)
}
if (!existsSync(place)) {
  if (!existsSync(cert)) {
    console.log(`\nA page of Cloudflare will open now. Choose ${domain} there and press "Authorize". This is needed only once.\n`)
    const { status } = spawnSync(program, ['tunnel', 'login'], { env: tunnelEnv, stdio: 'inherit' })
    if (status !== 0 || !existsSync(cert)) stopWith('Cloudflare has not given its permission. Start again when you are ready.')
  }
  const name = `vestigia-${sha256(`${hostname()}:${live}`).slice(0, 8)}`
  try {
    if (!existsSync(credentials)) cloudflared('tunnel', '--origincert', cert, 'create', '--credentials-file', credentials, name)
    const id = (JSON.parse(readFileSync(credentials, 'utf8')) as { TunnelID: string }).TunnelID
    // Another record for the same name is not replaced silently.
    cloudflared('tunnel', '--origincert', cert, 'route', 'dns', id, host)
    writeFileSync(place, JSON.stringify({ id, name, host }))
  } catch (error) {
    stopWith(`Cloudflare did not make the tunnel:\n${String((error as { stderr?: string }).stderr || error).trim()}\n\nIf it says that the tunnel "${name}" or the address ${host} already exists, delete it on the Cloudflare page and start again.`)
  }
}
const { id: tunnel, host: tunnelHost } = JSON.parse(readFileSync(place, 'utf8')) as { id: string; host: string }
if (tunnelHost !== host) stopWith(`The tunnel was made for ${tunnelHost}, not for ${host}.`)
const settings = join(tunnelHome, 'config.yml')
writeFileSync(settings, [
  `tunnel: ${tunnel}`, `credentials-file: ${JSON.stringify(credentials)}`,
  'ingress:', `  - hostname: ${host}`, `    service: http://127.0.0.1:${PORT}`, '  - service: http_status:404', '',
].join('\n'))

// ---- The application

/**
 * When the order of things in the database changes, the database as it was is kept beside it for a month: to go back, stop everything
 * and put the folder in the place of "mongo". Nothing runs at this moment, so the copy is whole.
 */
const LAYOUT = '2'
const layout = join(live, 'layout')
const older = join(live, 'mongo-before')
if (existsSync(join(live, 'mongo')) && (!existsSync(layout) || readFileSync(layout, 'utf8') !== LAYOUT)) {
  console.log('The database is copied before its order is changed')
  const draft = `${older}.part`
  rmSync(draft, { recursive: true, force: true })
  try {
    cpSync(join(live, 'mongo'), draft, { recursive: true })
  } catch (error) {
    stopWith(`The database could not be copied, so nothing was changed. Is another "npm run live" still running?\n${(error as Error).message}`)
  }
  rmSync(older, { recursive: true, force: true })
  renameSync(draft, older)
}
// What people have erased must not live on in an old copy.
if (existsSync(older) && Date.now() - statSync(older).birthtimeMs > 30 * 24 * 3_600_000) rmSync(older, { recursive: true, force: true })

console.log('Preparing the pages')
await build({ root: join(root, 'web'), logLevel: 'error', build: { outDir: join(live, 'web') } })
const mongo = await startMongo(join(live, 'mongo'), 27019)
const { RELAY_KEY: _key, RELAY_URL: _url, PHONE_ORIGIN: _phone, COPY_URL, COPY_KEY_ID, COPY_SECRET, ...shared } = process.env
const cloud = COPY_URL && COPY_KEY_ID && COPY_SECRET ? { COPY_URL, COPY_KEY_ID, COPY_SECRET } : null
const env = {
  ...shared, ...parseEnv(readFileSync(secrets, 'utf8')), NODE_ENV: 'production', HOST: '127.0.0.1', PORT: String(PORT), APP_ORIGIN: origin,
  MONGO_URL: mongo.url, FILES_DIR: join(live, 'files'), WEB_DIR: join(live, 'web'), TRUST_PROXY: '1', REGISTRATION: 'invited', QUOTA_GB: process.env.QUOTA_GB || '1', SECOND_COPY: cloud ? 'on' : 'off',
}

let stopping = false
const running = new Map<string, ChildProcess>()
/** Whatever stops by itself is started again, a little later each time. */
function keep(name: string, file: string, args: string[], environment: NodeJS.ProcessEnv, output: 'inherit' | 'ignore' = 'inherit', failures = 0) {
  const started = Date.now()
  const child = spawn(file, args, { cwd: root, env: environment, stdio: ['ignore', output, name === 'The tunnel' ? 'pipe' : 'inherit'] })
  running.set(name, child)
  child.once('error', (error) => console.error(`${name}: ${error.message}`))
  // A player takes the beginning of a recording and lets the rest go. The tunnel calls it an error, and it is not.
  child.stderr?.on('data', (piece: Buffer) => {
    const lines = piece.toString().split('\n').filter((l) => !/canceled by remote|context canceled/.test(l)).join('\n')
    if (lines.trim()) process.stderr.write(lines)
  })
  child.once('close', (code) => {
    // The assistant leaves by itself when its models are not downloaded.
    if (stopping || (name === 'The assistant' && code === 0)) return
    const again = Date.now() - started > 60_000 ? 0 : failures + 1
    console.error(`${name} has stopped and will start again`)
    setTimeout(() => { if (!stopping) keep(name, file, args, environment, output, again) }, Math.min(60_000, 1000 * 2 ** again))
  })
}
const answers = (address: string) => fetch(`${address}/api/v1/auth/providers`, { signal: AbortSignal.timeout(5000) }).then((r) => r.ok, () => false)
async function until(address: string, seconds: number) {
  for (const end = Date.now() + seconds * 1000; Date.now() < end;) {
    if (await answers(address)) return true
    await new Promise((r) => setTimeout(r, 500))
  }
  return false
}
async function stop(code = 0) {
  if (stopping) return
  stopping = true
  for (const child of running.values()) child.kill()
  await mongo.stop()
  process.exit(code)
}
process.once('SIGINT', () => stop())
process.once('SIGTERM', () => stop())

// Its list of requests is of no use in this window; mistakes are still shown.
keep('The server', process.execPath, ['server/index.ts'], env, 'ignore')
if (!(await until(`http://127.0.0.1:${PORT}`, 60))) {
  console.error('The server did not start.')
  await stop(1)
}
writeFileSync(layout, LAYOUT)
keep('The assistant', process.execPath, ['server/worker.ts'], env)
// Only this program gets the keys of the cloud.
if (cloud) keep('The second copy', process.execPath, ['server/copier.ts'], { ...env, ...cloud })
else console.log('All recordings are only on this computer: the second copy is not set up yet (COPY_URL in app/.env).')
keep('The tunnel', program, ['tunnel', '--no-autoupdate', '--loglevel', 'error', '--config', settings, 'run'], tunnelEnv)

const db = await openDb({ mongoUrl: mongo.url, mongoDb: 'vestigia' })
if (!(await db.users.countDocuments())) {
  await db.invites.deleteMany({ from: null })
  const token = newToken()
  await db.invites.insertOne({ _id: sha256(token), from: null, expires_at: new Date(Date.now() + 14 * 24 * 3_600_000) })
  console.log(`\nNobody is here yet. This link is for you, the first person, and works once:\n${origin}/#invite=${token}\n`)
}
await db.close()
console.log((await until(origin, 90)) ? `\n${origin} is open to the world while this window is open and the computer is awake.\n` : `\n${origin} does not answer yet. A new address may need a few minutes.\n`)
