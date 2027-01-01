import { createReadStream, lstatSync, openAsBlob, realpathSync } from 'node:fs'
import { lstat, mkdir, open, realpath, rename, rm, stat, statfs } from 'node:fs/promises'
import { dirname, join, sep } from 'node:path'

/** Keeps encrypted files. It never sees keys or content, so another provider can take its place. */
export type Storage = {
  name: string
  write(path: string, source: AsyncIterable<Buffer>): Promise<void>
  /** Both ends are included. */
  read(path: string, start: number, end: number): AsyncIterable<Buffer>
  /** Removes a file or a folder; a missing one is not an error. */
  remove(path: string): Promise<void>
  /** Bytes that can still be written. */
  free(): Promise<number>
  /** Of the whole disk, where there is one. */
  total?(): Promise<number>
}

/** Files on this computer can also be taken whole, as they lie there. */
export type LocalStorage = Storage & { file(path: string): Promise<Blob> }

/** Windows refuses for a moment if the same file is being replaced or read by someone else. */
async function replace(from: string, to: string) {
  for (let attempt = 1; ; attempt++) {
    try {
      return await rename(from, to)
    } catch (error) {
      if (attempt === 10 || !['EPERM', 'EACCES', 'EBUSY'].includes((error as NodeJS.ErrnoException).code ?? '')) throw error
      await new Promise((r) => setTimeout(r, attempt * 10))
    }
  }
}

const VALID_PATH = /^[\w-]+(\/[\w-]+)*$/
const inside = (root: string, candidate: string) => candidate === root || candidate.startsWith(root.endsWith(sep) ? root : root + sep)

async function assertContained(folder: string, path: string, ensureRoot = false): Promise<string> {
  if (!VALID_PATH.test(path)) throw new Error('Unexpected path')
  if (ensureRoot) await mkdir(folder, { recursive: true })
  const rootReal = await realpath(folder)
  const parts = path.split('/')
  let cur = folder
  let deepestExisting = folder
  for (const part of parts) {
    cur = join(cur, part)
    try {
      const st = await lstat(cur)
      if (st.isSymbolicLink()) throw new Error('Unexpected path')
      deepestExisting = cur
    } catch (err) {
      if ((err as NodeJS.ErrnoException).code === 'ENOENT') break
      throw err
    }
  }
  const resolved = await realpath(deepestExisting)
  if (!inside(rootReal, resolved)) throw new Error('Unexpected path')
  return join(folder, path)
}

function assertContainedSync(folder: string, path: string): string {
  if (!VALID_PATH.test(path)) throw new Error('Unexpected path')
  const rootReal = realpathSync(folder)
  const parts = path.split('/')
  let cur = folder
  let deepestExisting = folder
  for (const part of parts) {
    cur = join(cur, part)
    try {
      const st = lstatSync(cur)
      if (st.isSymbolicLink()) throw new Error('Unexpected path')
      deepestExisting = cur
    } catch (err) {
      if ((err as NodeJS.ErrnoException).code === 'ENOENT') break
      throw err
    }
  }
  const resolved = realpathSync(deepestExisting)
  if (!inside(rootReal, resolved)) throw new Error('Unexpected path')
  return join(folder, path)
}

export function localStorage(folder: string): LocalStorage {
  return {
    name: 'local',
    async write(path, source) {
      const target = await assertContained(folder, path, true)
      const draft = `${target}.${process.pid}-${Math.random().toString(36).slice(2)}.tmp`
      await mkdir(dirname(target), { recursive: true })
      const file = await open(draft, 'wx')
      try {
        for await (const piece of source) await file.writeFile(piece)
        // The file must be on the disk before anyone is told that it is safe.
        await file.sync()
        await file.close()
        await replace(draft, target)
      } catch (error) {
        await file.close().catch(() => {})
        await rm(draft, { force: true })
        throw error
      }
    },
    async file(path) {
      const target = await assertContained(folder, path)
      // A missing file is said by its name, as everywhere else.
      await stat(target)
      return openAsBlob(target)
    },
    read: (path, start, end) => createReadStream(assertContainedSync(folder, path), { start, end }),
    async free() {
      await mkdir(folder, { recursive: true })
      const disk = await statfs(folder)
      return disk.bavail * disk.bsize
    },
    async total() {
      await mkdir(folder, { recursive: true })
      const disk = await statfs(folder)
      return disk.blocks * disk.bsize
    },
    async remove(path) {
      let target: string
      try {
        target = await assertContained(folder, path)
      } catch (err) {
        if ((err as NodeJS.ErrnoException).code === 'ENOENT') return
        throw err
      }
      await rm(target, { recursive: true, force: true, maxRetries: 5, retryDelay: 100 })
    },
  }
}
