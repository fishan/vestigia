import { createReadStream, openAsBlob } from 'node:fs'
import { mkdir, open, rename, rm, stat, statfs } from 'node:fs/promises'
import { dirname, join } from 'node:path'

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

export function localStorage(folder: string): LocalStorage {
  const place = (path: string) => {
    if (!/^[\w-]+(\/[\w-]+)*$/.test(path)) throw new Error('Unexpected path')
    return join(folder, path)
  }
  return {
    name: 'local',
    async write(path, source) {
      const target = place(path)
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
      // A missing file is said by its name, as everywhere else.
      await stat(place(path))
      return openAsBlob(place(path))
    },
    read: (path, start, end) => createReadStream(place(path), { start, end }),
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
    remove: (path) => rm(place(path), { recursive: true, force: true, maxRetries: 5, retryDelay: 100 }),
  }
}
