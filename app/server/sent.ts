import { spawn } from 'node:child_process'
import { existsSync } from 'node:fs'
import { Readable, type Writable } from 'node:stream'
import { pipeline } from 'node:stream/promises'
import type { ClientSession } from 'mongodb'
import { z } from 'zod'
import { noLonger, ONLY_RECORDINGS } from './ai/sound.ts'
import type { Note } from './db.ts'
import type { Core, Member } from './http.ts'
import { mishap } from './mishap.ts'
import { dropNotes, noteKey, notePath } from './notes.ts'
import { getFile } from './vault.ts'

/**
 * Words dictated into a message that goes to somebody else: a question, or a few lines to the developer. The voice goes together
 * with the text. Whoever spoke several times sends one recording, because one is easier to hear.
 */
export const spokenIds = z.array(z.uuid()).max(20).default([])
export type Sent = { sound: Buffer; mime: string; duration_ms: number; /** In the same transaction in which the message is kept: the voice now belongs to it. */ gone: (tx: ClientSession) => Promise<void> }

const RATE = '44100'
const QUIET = ['-v', 'error', '-protocol_whitelist', 'pipe']
/** The converter gets bytes and nothing else: no files, no network, no settings. */
function run(ffmpeg: string, args: string[], from: AsyncIterable<Buffer>) {
  const program = spawn(ffmpeg, [...QUIET, ...args], { env: {}, windowsHide: true, stdio: ['pipe', 'pipe', 'ignore'] })
  const feeding = pipeline(Readable.from(from), program.stdin as Writable).catch((e: NodeJS.ErrnoException) => {
    // The program may stop reading before the end; that is judged by its exit code.
    if (!['EPIPE', 'EOF', 'ERR_STREAM_PREMATURE_CLOSE'].includes(e.code ?? '')) { program.kill(); throw e }
  })
  const ended = new Promise<void>((yes, no) => {
    program.once('error', no)
    program.once('close', (code) => (code === 0 ? yes() : no(new Error(`The converter stopped with ${code}`))))
  })
  for (const p of [feeding, ended]) p.catch(() => {})
  return (async function* () {
    try {
      yield* program.stdout as AsyncIterable<Buffer>
      await Promise.all([feeding, ended])
    } finally { program.kill() }
  })()
}
/** One after another, as they were said. */
export async function joined(ffmpeg: string, sounds: { bytes: AsyncIterable<Buffer>; size: number }[]) {
  const plain = ['-ac', '1', '-ar', RATE, '-f', 's16le']
  async function* all() { for (const x of sounds) yield* run(ffmpeg, [...ONLY_RECORDINGS, ...noLonger(x.size), '-i', 'pipe:0', '-map', '0:a:0', ...plain, 'pipe:1'], x.bytes) }
  const out: Buffer[] = []
  for await (const piece of run(ffmpeg, ['-f', 's16le', '-ac', '1', '-ar', RATE, '-i', 'pipe:0', '-c:a', 'libmp3lame', '-b:a', '64k', '-write_xing', '0', '-id3v2_version', '0', '-f', 'mp3', 'pipe:1'], all())) out.push(piece)
  return Buffer.concat(out)
}

/** What was dictated for this message. Nothing that stays beside another text can be taken, and a voice that is gone does not hold up the text. */
export async function takeSpoken(s: Member, ids: string[]): Promise<Sent | null> {
  if (!ids.length) return null
  const notes = await s.db.notes.find({ _id: { $in: ids }, owner_id: s.auth.user._id, kind: 'dictate', home: { $exists: false }, state: { $in: ['written', 'unclear'] } }).sort({ _id: 1 }).toArray()
  if (!notes.length) return null
  const bytes = (n: Note) => getFile(s.storage, noteKey(s, n), notePath(n), n.size)
  const whole = async (n: Note) => { const out: Buffer[] = []; for await (const piece of bytes(n)) out.push(piece); return Buffer.concat(out) }
  const gone = (tx: ClientSession) => dropNotes(s, tx, { _id: { $in: notes.map((n) => n._id) } })
  const { ffmpeg } = s.config.ai
  if (notes.length > 1 && ffmpeg && existsSync(ffmpeg)) {
    try {
      const sound = await joined(ffmpeg, notes.map((n) => ({ bytes: bytes(n), size: n.size })))
      if (sound.length) return { sound, mime: 'audio/mpeg', duration_ms: notes.reduce((sum, n) => sum + n.duration_ms, 0), gone }
    } catch (error) { console.error('Dictated words could not be put together:', mishap(error)) }
  }
  // Better one recording than none, and the longest says the most.
  const longest = notes.reduce((a, b) => (b.duration_ms > a.duration_ms ? b : a))
  return { sound: await whole(longest), mime: longest.mime, duration_ms: longest.duration_ms, gone }
}

/** The file of a message that could not be kept must not stay behind. */
export const unsend = (s: Core, path: string) => s.storage.remove(path).catch(() => {})
