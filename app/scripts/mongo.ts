import { spawn } from 'node:child_process'
import { existsSync, mkdirSync, readdirSync } from 'node:fs'
import { join } from 'node:path'
import { MongoClient, MongoNetworkError, type Document } from 'mongodb'

/** Finds the MongoDB server: the MONGOD variable, the standard Windows folder, or the system path. */
function findMongod() {
  if (process.env.MONGOD) return process.env.MONGOD
  const home = 'C:/Program Files/MongoDB/Server'
  if (existsSync(home)) {
    const newest = readdirSync(home).sort((a, b) => Number(b) - Number(a))[0]
    if (newest) return join(home, newest, 'bin/mongod.exe')
  }
  return 'mongod'
}

/** Starts a separate database that accepts connections only from this computer. */
export async function startMongo(folder: string, port: number) {
  mkdirSync(folder, { recursive: true })
  const child = spawn(findMongod(), ['--dbpath', folder, '--port', String(port), '--bind_ip', '127.0.0.1', '--replSet', 'vestigia', '--quiet'], { stdio: 'ignore' })
  const failed = new Promise<never>((_, reject) => {
    child.once('error', () => reject(new Error('MongoDB was not found. Install it or set MONGOD to the path of mongod.')))
    child.once('exit', (code) => reject(new Error(`MongoDB stopped with code ${code}`)))
  })
  failed.catch(() => {})
  const client = new MongoClient(`mongodb://127.0.0.1:${port}/?directConnection=true`, { serverSelectionTimeoutMS: 30_000 })
  await Promise.race([client.connect(), failed])
  const admin = client.db('admin')
  const host = `127.0.0.1:${port}`
  // Connections break off while the database is finding its place, and that is not a failure.
  async function ask(command: Document) {
    for (const end = Date.now() + 30_000; ;) {
      try {
        return await Promise.race([admin.command(command), failed])
      } catch (error) {
        if (!(error instanceof MongoNetworkError) || Date.now() > end) throw error
        await new Promise((r) => setTimeout(r, 100))
      }
    }
  }
  try {
    await ask({ replSetInitiate: { _id: 'vestigia', members: [{ _id: 0, host }] } })
  } catch (error) {
    if ((error as { codeName?: string }).codeName !== 'AlreadyInitialized') throw error
    // A folder remembers the port it was made on. One that came back from the second copy is opened on another.
    const { config } = await ask({ replSetGetConfig: 1 })
    if (config.members[0].host !== host) await ask({ replSetReconfig: { ...config, version: config.version + 1, members: [{ ...config.members[0], host }] }, force: true })
  }
  while (!(await ask({ hello: 1 })).isWritablePrimary) await new Promise((r) => setTimeout(r, 100))
  await client.close()
  return {
    url: `mongodb://127.0.0.1:${port}/?replicaSet=vestigia`,
    stop: () => new Promise<void>((done) => { child.once('exit', () => done()); child.kill() }),
  }
}
