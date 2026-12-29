import { createHash } from 'node:crypto'
import { AwsClient } from 'aws4fetch'
import type { Storage } from './storage.ts'

/** Another place for encrypted files: any storage that speaks S3, for example Cloudflare R2. It never gets a key to what it keeps. */
export type CloudSettings = { url: string; keyId: string; secret: string }
export type Cloud = Storage & {
  /** Sends a whole file; the storage itself compares its hash. */
  send(path: string, file: Blob): Promise<void>
  list(prefix: string): Promise<{ path: string; size: number }[]>
}

const PATH = /^[\w-]+(\/[\w-]+)*$/
const UNMARK: Record<string, string> = { '&amp;': '&', '&lt;': '<', '&gt;': '>', '&quot;': '"', '&apos;': "'" }
const field = (xml: string, name: string) => xml.match(new RegExp(`<${name}>([^<]*)</${name}>`))?.[1]?.replace(/&\w+;/g, (m) => UNMARK[m] ?? m)

export function createCloud({ url, keyId, secret }: CloudSettings): Cloud {
  const base = url.replace(/\/+$/, '')
  const client = new AwsClient({ accessKeyId: keyId, secretAccessKey: secret, service: 's3', region: 'auto', retries: 3 })
  async function ask(method: string, address: string, body?: Blob, headers: Record<string, string> = {}) {
    // A long story on a slow line may take many minutes, but not for ever.
    const reply = await client.fetch(address, { method, headers, ...(body ? { body } : {}), signal: AbortSignal.timeout(30 * 60_000) })
    if (reply.ok || (method === 'DELETE' && reply.status === 404)) return reply
    // The answer names the reason in one word. It may also hold an address, which has no place in a log.
    throw new Error(`The cloud answered ${reply.status} ${field(await reply.text().catch(() => ''), 'Code') ?? ''}`.trim())
  }
  const place = (path: string) => {
    if (!PATH.test(path)) throw new Error('Unexpected path')
    return `${base}/${path}`
  }
  const cloud: Cloud = {
    name: 'cloud',
    async send(path, file) {
      const hash = createHash('md5')
      for await (const piece of file.stream()) hash.update(piece)
      const md5 = hash.digest()
      const reply = await ask('PUT', place(path), file, { 'Content-MD5': md5.toString('base64'), 'Content-Type': 'application/octet-stream' })
      await reply.body?.cancel()
      const mark = reply.headers.get('etag')?.replace(/^W\/|"/g, '')
      if (mark !== md5.toString('hex')) throw new Error('The cloud keeps something else than what was sent')
    },
    async write(path, source) {
      const pieces: Uint8Array<ArrayBuffer>[] = []
      for await (const piece of source) pieces.push(new Uint8Array(piece))
      await cloud.send(path, new Blob(pieces))
    },
    async *read(path, start, end) {
      const reply = await ask('GET', place(path), undefined, { Range: `bytes=${start}-${end}` })
      for await (const piece of reply.body!) yield Buffer.from(piece)
    },
    async list(prefix) {
      const found: { path: string; size: number }[] = []
      for (let next: string | undefined = ''; next !== undefined;) {
        const query = new URLSearchParams({ 'list-type': '2', prefix, ...(next ? { 'continuation-token': next } : {}) })
        const xml = await (await ask('GET', `${base}?${query}`)).text()
        for (const [, one] of xml.matchAll(/<Contents>([^]*?)<\/Contents>/g)) found.push({ path: field(one!, 'Key')!, size: Number(field(one!, 'Size')) })
        next = field(xml, 'IsTruncated') === 'true' ? field(xml, 'NextContinuationToken') : undefined
      }
      return found
    },
    async remove(path) {
      place(path)
      for (const f of await cloud.list(path)) if (f.path === path || f.path.startsWith(`${path}/`)) await (await ask('DELETE', place(f.path))).body?.cancel()
    },
    free: async () => Infinity,
  }
  return cloud
}
