import { createHash } from 'node:crypto'
import { createReadStream, createWriteStream, existsSync } from 'node:fs'
import { rm, stat } from 'node:fs/promises'
import { Readable } from 'node:stream'
import { pipeline } from 'node:stream/promises'

export type Remote = { name: string; url: string; size: number; sha256: string }

async function hashOf(file: string) {
  const hash = createHash('sha256')
  await pipeline(createReadStream(file), hash)
  return hash.digest('hex')
}

async function receive(item: Remote, file: string) {
  for (let attempt = 1; ; attempt++) {
    const have = existsSync(file) ? (await stat(file)).size : 0
    if (have === item.size) return
    try {
      const reply = await fetch(item.url, { headers: have ? { Range: `bytes=${have}-` } : {} })
      if (!reply.ok || !reply.body) throw new Error(`The server answered ${reply.status}`)
      let got = reply.status === 206 ? have : 0
      let shown = 0
      await pipeline(Readable.fromWeb(reply.body as import('node:stream/web').ReadableStream), async function* (source) {
        for await (const piece of source as AsyncIterable<Buffer>) {
          got += piece.length
          if (got > item.size) throw new Error('The file is larger than expected')
          const part = Math.floor((got / item.size) * 10)
          if (part > shown) { shown = part; console.log(`  ${part * 10}%`) }
          yield piece
        }
      }, createWriteStream(file, { flags: got ? 'a' : 'w' }))
    } catch (error) {
      if (attempt >= 5) throw error
      console.log(`  The connection was lost, trying again (${error instanceof Error ? error.message : ''})`)
      await new Promise((r) => setTimeout(r, attempt * 2000))
    }
  }
}

/** Continues from the place where the connection was lost. A file with another checksum is not used, wherever it comes from. */
export async function download(item: Remote, file: string) {
  await receive(item, file)
  if ((await hashOf(file)) === item.sha256) return
  await rm(file, { force: true })
  throw new Error(`The checksum of "${item.name}" is different, so the file was not used`)
}
