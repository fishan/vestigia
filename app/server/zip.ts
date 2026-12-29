import { crc32 } from 'node:zlib'

/** `open` is called twice: once to check the file before a single byte of it is sent, and once to send it. */
export type Entry = { name: string; data: Buffer } | { name: string; size: number; open: () => AsyncIterable<Buffer> }

const BIG = 0xffffffff
const field = (...parts: [size: 2 | 4 | 8, value: number][]) => {
  const out = Buffer.alloc(parts.reduce((n, [size]) => n + size, 0))
  let at = 0
  for (const [size, value] of parts) {
    if (size === 8) out.writeBigUInt64LE(BigInt(value), at)
    else out.writeUIntLE(value, at, size)
    at += size
  }
  return out
}

/** An ordinary ZIP file, made while it is being sent. Nothing is compressed: voices already are.
 *  `broken` is called for a file that could not be read; it is left out, and the others still arrive. */
export async function* zip(entries: AsyncIterable<Entry> | Iterable<Entry>, at: Date, broken: (name: string) => void): AsyncGenerator<Buffer> {
  const time = (at.getUTCHours() << 11) | (at.getUTCMinutes() << 5) | (at.getUTCSeconds() >> 1)
  const date = ((at.getUTCFullYear() - 1980) << 9) | ((at.getUTCMonth() + 1) << 5) | at.getUTCDate()
  const index: Buffer[] = []
  let offset = 0
  for await (const entry of entries) {
    const name = Buffer.from(entry.name)
    const size = 'data' in entry ? entry.data.length : entry.size
    let crc = 0
    if ('data' in entry) crc = crc32(entry.data)
    else {
      try {
        let read = 0
        for await (const piece of entry.open()) { crc = crc32(piece, crc); read += piece.length }
        if (read !== size) throw new Error('The size is different')
      } catch {
        broken(entry.name)
        continue
      }
    }
    // Bit 11: the names are in UTF-8.
    const common = field([2, 0x800], [2, 0], [2, time], [2, date], [4, crc], [4, size], [4, size], [2, name.length])
    const head = Buffer.concat([field([4, 0x04034b50], [2, 20]), common, field([2, 0]), name])
    const far = offset >= BIG
    const extra = far ? field([2, 1], [2, 8], [8, offset]) : Buffer.alloc(0)
    index.push(Buffer.concat([field([4, 0x02014b50], [2, 45], [2, far ? 45 : 20]), common, field([2, extra.length], [2, 0], [2, 0], [2, 0], [4, 0], [4, far ? BIG : offset]), name, extra]))
    yield head
    if ('data' in entry) yield entry.data
    else yield* entry.open()
    offset += head.length + size
  }
  const list = Buffer.concat(index)
  yield list
  if (offset >= BIG || index.length >= 0xffff) {
    const end = offset + list.length
    yield field([4, 0x06064b50], [8, 44], [2, 45], [2, 45], [4, 0], [4, 0], [8, index.length], [8, index.length], [8, list.length], [8, offset])
    yield field([4, 0x07064b50], [4, 0], [8, end], [4, 1])
  }
  const count = Math.min(index.length, 0xffff)
  yield field([4, 0x06054b50], [2, 0], [2, 0], [2, count], [2, count], [4, list.length], [4, Math.min(offset, BIG)], [2, 0])
}
