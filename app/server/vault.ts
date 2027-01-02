import { createCipheriv, createDecipheriv, createHash, hkdfSync, randomBytes } from 'node:crypto'
import type { Storage } from './storage.ts'

// Every story and every recording has its own key. The key is stored encrypted with the master key, and destroying it destroys what it opens.
// A file is a random salt followed by frames. Each frame is encrypted and checked separately, so playback can start anywhere.
const FRAME = 64 * 1024
const SALT = 16
const TAG = 16

export const newKey = (master: Buffer, id: string) => wrapKey(master, id, randomBytes(32))
export function wrapKey(master: Buffer, id: string, key: Buffer) {
  const iv = randomBytes(12)
  const cipher = createCipheriv('aes-256-gcm', master, iv).setAAD(Buffer.from(id))
  return Buffer.concat([iv, cipher.update(key), cipher.final(), cipher.getAuthTag()]).toString('base64')
}

export function openKey(master: Buffer, memoryId: string, wrapped: string) {
  const all = Buffer.from(wrapped, 'base64')
  const decipher = createDecipheriv('aes-256-gcm', master, all.subarray(0, 12)).setAAD(Buffer.from(memoryId)).setAuthTag(all.subarray(-TAG))
  return Buffer.concat([decipher.update(all.subarray(12, -TAG)), decipher.final()])
}

/** Encrypts a small piece of data, such as a transcript, with the key of what it belongs to. `purpose` ties it to its place. */
export function seal(key: Buffer, purpose: string, value: unknown) {
  const iv = randomBytes(12)
  const cipher = createCipheriv('aes-256-gcm', Buffer.from(hkdfSync('sha256', key, '', 'sealed', 32)), iv).setAAD(Buffer.from(purpose))
  return Buffer.concat([iv, cipher.update(JSON.stringify(value)), cipher.final(), cipher.getAuthTag()]).toString('base64')
}

export function open(key: Buffer, purpose: string, sealed: string): unknown {
  const all = Buffer.from(sealed, 'base64')
  const decipher = createDecipheriv('aes-256-gcm', Buffer.from(hkdfSync('sha256', key, '', 'sealed', 32)), all.subarray(0, 12)).setAAD(Buffer.from(purpose)).setAuthTag(all.subarray(-TAG))
  return JSON.parse(Buffer.concat([decipher.update(all.subarray(12, -TAG)), decipher.final()]).toString())
}

const fileKey = (key: Buffer, salt: Buffer, path: string) => Buffer.from(hkdfSync('sha256', key, salt, path, 32))
function nonce(index: number) {
  const n = Buffer.alloc(12)
  n.writeUIntBE(index, 6, 6)
  return n
}

/** Encrypts and stores a file; returns the size and hash of the original bytes. */
export async function putFile(storage: Storage, key: Buffer, path: string, source: AsyncIterable<Buffer>) {
  const hash = createHash('sha256')
  let size = 0
  async function* sealed() {
    const salt = randomBytes(SALT)
    const secret = fileKey(key, salt, path)
    yield salt
    let index = 0
    const seal = (frame: Buffer) => {
      const cipher = createCipheriv('aes-256-gcm', secret, nonce(index++))
      return Buffer.concat([cipher.update(frame), cipher.final(), cipher.getAuthTag()])
    }
    let rest: Buffer = Buffer.alloc(0)
    for await (const piece of source) {
      hash.update(piece)
      size += piece.length
      rest = rest.length ? Buffer.concat([rest, piece]) : piece
      while (rest.length >= FRAME) {
        yield seal(rest.subarray(0, FRAME))
        rest = rest.subarray(FRAME)
      }
    }
    if (rest.length) yield seal(rest)
  }
  await storage.write(path, sealed())
  return { size, sha256: hash.digest('hex') }
}

/** The size of the original bytes, from the size of the encrypted file. */
export const plainSize = (sealed: number) => (sealed <= SALT ? 0 : sealed - SALT - Math.ceil((sealed - SALT) / (FRAME + TAG)) * TAG)

async function readAll(source: AsyncIterable<Buffer>) {
  const pieces: Buffer[] = []
  for await (const piece of source) pieces.push(piece)
  return Buffer.concat(pieces)
}

/** Reads original bytes from `start` to `end`, both included. Fails if anything was changed or cut off. */
export async function* getFile(storage: Storage, key: Buffer, path: string, size: number, start = 0, end = size - 1) {
  if (size === 0) return
  const secret = fileKey(key, await readAll(storage.read(path, 0, SALT - 1)), path)
  const first = Math.floor(start / FRAME)
  const last = Math.floor(end / FRAME)
  const sealedLength = (i: number) => Math.min(FRAME, size - i * FRAME) + TAG
  let index = first
  let rest: Buffer = Buffer.alloc(0)
  for await (const piece of storage.read(path, SALT + first * (FRAME + TAG), SALT + last * (FRAME + TAG) + sealedLength(last) - 1)) {
    rest = rest.length ? Buffer.concat([rest, piece]) : piece
    while (index <= last && rest.length >= sealedLength(index)) {
      const frame = rest.subarray(0, sealedLength(index))
      rest = rest.subarray(frame.length)
      const decipher = createDecipheriv('aes-256-gcm', secret, nonce(index)).setAuthTag(frame.subarray(-TAG))
      const plain = Buffer.concat([decipher.update(frame.subarray(0, -TAG)), decipher.final()])
      const from = index === first ? start - first * FRAME : 0
      const to = index === last ? end - last * FRAME + 1 : plain.length
      yield plain.subarray(from, to)
      index++
    }
  }
  if (index !== last + 1) throw new Error('The stored file is incomplete')
}
