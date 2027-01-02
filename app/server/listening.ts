import { spawn } from 'node:child_process'
import { constants, setPriority } from 'node:os'
import type { Readable, Writable } from 'node:stream'
import { pipeline } from 'node:stream/promises'
import type { MediaFile } from './db.ts'
import type { Core } from './http.ts'
import { mishap } from './mishap.ts'
import { listeningPath, mediaKey, originalPath } from './recordings.ts'
import { codeOf, MAX_TRIES } from './tally.ts'
import { noLonger, ONLY_RECORDINGS } from './ai/sound.ts'
import { getFile, putFile } from './vault.ts'

/**
 * A copy of a recording for listening. A browser writes its recording without a table of contents, so a player cannot tell
 * how long it is or move to the middle, and some phones do not play it at all. This copy plays everywhere and every second
 * of it takes the same number of bytes, so any moment is found at once. The original stays as it is; the copy can always be
 * made again, and therefore it takes none of the person's space and does not go to the second place.
 */
export const LISTENING = { version: 1, mime: 'audio/mpeg' }
const BYTES_PER_SECOND = 64_000 / 8
/** More than a copy of a whole day of speech. */
const SPARE = 1024 ** 3

// ---- Pauses

const RATE = 8000
/** Loudness is measured in pieces of this length. */
const PIECE_MS = 50
const LONG_PAUSE_MS = 3000
/** What remains of a pause: a breath after the last word and a moment before the next one. */
const BREATH_MS = 700
const BEFORE_WORD_MS = 500
const decibels = (level: number) => (level > 0 ? 20 * Math.log10(level) : -100)

/**
 * Long pauses are only marked, never cut out: the listener decides whether to skip them. Silence is measured against the
 * same recording, so quiet speech, a sigh, laughter, or a song in the distance is not taken for a pause.
 */
export function longPauses(levels: number[]): [from_ms: number, to_ms: number][] {
  if (!levels.length) return []
  const loudness = levels.map(decibels)
  const sorted = [...loudness].sort((a, b) => a - b)
  const at = (share: number) => sorted[Math.floor((sorted.length - 1) * share)]!
  const quiet = Math.max(-60, at(0.1))
  const loud = at(0.9)
  const border = Math.min(quiet + (loud - quiet) * 0.3, loud - 25)
  const found: [number, number][] = []
  let began = 0
  for (let i = 0; i <= loudness.length; i++) {
    if (i < loudness.length && loudness[i]! <= border) continue
    const [from, to] = [began * PIECE_MS, i * PIECE_MS]
    // The silence at the very end leads to nothing, so there is nothing to skip to.
    if (to - from >= LONG_PAUSE_MS && i < loudness.length) found.push([from ? from + BREATH_MS : 0, to - BEFORE_WORD_MS])
    began = i + 1
  }
  return found
}

async function levelsOf(sound: AsyncIterable<Buffer>) {
  const size = ((RATE * PIECE_MS) / 1000) * 2
  const levels: number[] = []
  let rest: Buffer = Buffer.alloc(0)
  for await (const piece of sound) {
    rest = rest.length ? Buffer.concat([rest, piece]) : piece
    let from = 0
    for (; from + size <= rest.length; from += size) {
      let sum = 0
      for (let i = from; i < from + size; i += 2) sum += rest.readInt16LE(i) ** 2
      levels.push(Math.sqrt(sum / (size / 2)) / 32768)
    }
    rest = rest.subarray(from)
  }
  return levels
}

// ---- The copy

/** The converter is a separate program. It gets the bytes of one recording and nothing else: no files, no network, no settings. */
function convert(ffmpeg: string, original: AsyncIterable<Buffer>, size: number) {
  const program = spawn(ffmpeg, [
    '-v', 'error', '-protocol_whitelist', 'pipe', ...ONLY_RECORDINGS, '-threads', '1', ...noLonger(size), '-i', 'pipe:0',
    '-map', '0:a:0', '-ac', '1', '-ar', '44100', '-c:a', 'libmp3lame', '-b:a', '64k', '-compression_level', '5', '-write_xing', '0', '-id3v2_version', '0', '-f', 'mp3', 'pipe:1',
    '-map', '0:a:0', '-ac', '1', '-ar', String(RATE), '-f', 's16le', 'pipe:3',
  ], { env: {}, windowsHide: true, stdio: ['pipe', 'pipe', 'pipe', 'pipe'] })
  // Nobody waits for it, and somebody may be talking with the assistant at this moment.
  try { if (program.pid) setPriority(program.pid, constants.priority.PRIORITY_BELOW_NORMAL) } catch { /* It may have finished already. */ }
  let complaint = ''
  program.stderr!.on('data', (d: Buffer) => { complaint = (complaint + d.toString()).slice(-300) })
  const feeding = pipeline(original, program.stdin as Writable).catch((e: NodeJS.ErrnoException) => {
    // The program may stop reading before the end; that is judged by its exit code.
    if (!['EPIPE', 'EOF', 'ERR_STREAM_PREMATURE_CLOSE'].includes(e.code ?? '')) { program.kill(); throw e }
  })
  const ended = new Promise<void>((yes, no) => {
    program.once('error', no)
    program.once('close', (code) => (code === 0 ? yes() : no(Object.assign(new Error(`The recording could not be read: ${complaint.trim() || code}`), { code: `FFMPEG_${code}` }))))
  })
  const levels = levelsOf(program.stdio[3] as Readable)
  for (const p of [feeding, ended, levels]) p.catch(() => {})
  async function* sound() {
    yield* program.stdout as AsyncIterable<Buffer>
    // Only now is it known whether this was all of it.
    await Promise.all([feeding, ended])
  }
  return { sound: sound(), levels, stop: () => program.kill() }
}

/**
 * Transient failures (such as a shutdown mid-conversion) are retried after a restart.
 * Permanently unreadable files (`FFMPEG_*`, `NO_SOUND`) and deleted stories are not retried on every boot.
 */
export const tryAgain = (s: Core) =>
  s.db.media.updateMany(
    { listening_tries: { $exists: true }, listening_error: { $not: /^(FFMPEG_|NO_SOUND$|DELETED$)/ } },
    { $unset: { listening_tries: true, listening_error: true } },
  )

/** Makes one copy that is still missing, the newest first. Returns false if there is nothing to do. */
export async function prepareOne(s: Core, ffmpeg: string): Promise<boolean> {
  // New stories need the last of the space more than copies do.
  if ((await s.storage.free()) - SPARE < s.config.minFreeBytes) return false
  const media = await s.db.media.findOneAndUpdate(
    { kind: 'audio', 'listening.version': { $ne: LISTENING.version }, listening_tries: { $not: { $gte: MAX_TRIES } } },
    { $inc: { listening_tries: 1 } },
    { sort: { _id: -1 }, returnDocument: 'after' },
  )
  if (!media) return false
  if (!media.wrapped_key || !(await s.db.memories.countDocuments({ _id: { $in: media.stories.map((x) => x.id) }, status: { $ne: 'deleted' } }))) {
    await s.db.media.updateOne({ _id: media._id }, { $set: { listening_tries: MAX_TRIES, listening_error: 'DELETED' } })
    return true
  }
  const path = listeningPath(media)
  const work = convert(ffmpeg, getFile(s.storage, mediaKey(s, media), originalPath(media), media.size), media.size)
  try {
    const { size } = await putFile(s.storage, mediaKey(s, media), path, work.sound)
    if (!size) throw Object.assign(new Error('There is no sound in the recording'), { code: 'NO_SOUND' })
    const duration_ms = Math.round((size / BYTES_PER_SECOND) * 1000)
    const listening: MediaFile['listening'] = { ...LISTENING, size, duration_ms, pauses: longPauses(await work.levels) }
    const { matchedCount } = await s.db.media.updateOne({ _id: media._id }, { $set: { listening }, $unset: { listening_tries: true, listening_error: true } })
    // The story was erased while its copy was being made.
    if (!matchedCount) await s.storage.remove(path)
  } catch (error) {
    work.stop()
    await s.db.media.updateOne({ _id: media._id }, { $set: { listening_error: codeOf(error) } })
    console.error('A copy for listening was not made:', mishap(error))
  }
  return true
}
