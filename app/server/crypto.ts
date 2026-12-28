import { createHash, createHmac, randomBytes, randomInt, timingSafeEqual } from 'node:crypto'

export const sha256 = (value: string) => createHash('sha256').update(value).digest('hex')
export const hmac = (secret: string, value: string) => createHmac('sha256', secret).update(value).digest('hex')
export const newToken = () => randomBytes(32).toString('base64url')
export const newCode = () => String(randomInt(1_000_000)).padStart(6, '0')

export function sameHash(a: string, b: string) {
  const [x, y] = [Buffer.from(a), Buffer.from(b)]
  return x.length === y.length && timingSafeEqual(x, y)
}

let lastTime = 0
let order = 0
/** UUIDv7: sortable by time and independent of the database. Within one millisecond the order of creation is kept too. */
export function newId(at = Date.now()) {
  order = at === lastTime ? order + 1 : randomInt(1024)
  lastTime = at
  if (order > 0xfff) throw new Error('Too many identifiers in one millisecond')
  const bytes = randomBytes(16)
  bytes.writeUIntBE(at, 0, 6)
  bytes.writeUInt16BE(0x7000 | order, 6)
  bytes[8] = (bytes[8]! & 0x3f) | 0x80
  const hex = bytes.toString('hex')
  return [hex.slice(0, 8), hex.slice(8, 12), hex.slice(12, 16), hex.slice(16, 20), hex.slice(20)].join('-')
}
