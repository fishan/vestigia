import { spawn } from 'node:child_process'
import { existsSync } from 'node:fs'
import { createRequire } from 'node:module'
import { join } from 'node:path'
import { Readable } from 'node:stream'
import { pipeline } from 'node:stream/promises'
import type { AiConfig } from '../config.ts'
import type { Segment } from '../db.ts'
import type { Mind } from './mind.ts'
import { noLonger, ONLY_RECORDINGS } from './sound.ts'
import { englishName, wordsOf, type Speech } from './speech.ts'

/** `more`: the person is still speaking. Then only finished phrases are returned, and the rest waits for the next time. */
export type Since = { from_ms: number; more: boolean }
/** Turns speech into text. Another engine can take its place. */
export type Ears = { /** Who listens to this language. */ of(language: Speech): { name: string; version: string }; listen(audio: AsyncIterable<Buffer>, language: Speech, since?: Since, /** The size of the recording, if it is known. */ bytes?: number): Promise<{ segments: Segment[]; upto_ms: number }> }

const RATE = 16_000
const WINDOW = 512
/** The model hears at most this much at once; longer speech is cut at the quietest place. */
const MAX_SECONDS = 20
/** Short phrases are heard together: from a few words alone the model makes twice as many mistakes. */
const ENOUGH_SECONDS = 10
const LONGEST_PAUSE = 3
/** Two tracks: the sound as it is, and a copy with every word equally loud. Pauses are looked for in the copy, or a quiet voice would be
 *  taken for silence; the model hears the first one. The recording itself stays as it is. */
const TRACKS = ['-filter_complex', `[0:a:0]aresample=${RATE},aformat=channel_layouts=mono,asplit[a][b];[b]speechnorm=e=50:p=0.9[c];[a][c]amerge=inputs=2`]
/** The model makes twice as many mistakes with a quiet voice, so every phrase is made equally loud as a whole. */
function louder(samples: Float32Array) {
  const peak = samples.reduce((m, x) => Math.max(m, Math.abs(x)), 0)
  return peak ? samples.map((x) => (x * 0.9) / peak) : samples
}
/** No phrase begins earlier than this before the present moment. */
const KEPT = 30 * RATE

type Sherpa = {
  OfflineRecognizer: new (config: object) => { createStream(): { acceptWaveform(w: { sampleRate: number; samples: Float32Array }): void }; decode(s: object): void; getResult(s: object): { text: string } }
  Vad: new (config: object, seconds: number) => { acceptWaveform(s: Float32Array): void; isEmpty(): boolean; front(): { start: number; samples: Float32Array }; pop(): void; flush(): void }
}

const ENGINE = { name: 'Parakeet TDT 0.6B', version: 'v3-int8', folder: 'parakeet', encoder: 'encoder.int8.onnx', decoder: 'decoder.int8.onnx', joiner: 'joiner.int8.onnx', features: 80 }

export const hasEars = (c: AiConfig) => existsSync(join(c.folder, ENGINE.folder, ENGINE.encoder)) && existsSync(join(c.folder, 'vad.onnx')) && Boolean(c.ffmpeg && existsSync(c.ffmpeg))

function wavOf(samples: Float32Array) {
  const file = Buffer.alloc(44 + samples.length * 2)
  file.write('RIFF', 0)
  file.writeUInt32LE(36 + samples.length * 2, 4)
  file.write('WAVEfmt ', 8)
  file.writeUInt32LE(16, 16)
  file.writeUInt16LE(1, 20)
  file.writeUInt16LE(1, 22)
  file.writeUInt32LE(RATE, 24)
  file.writeUInt32LE(RATE * 2, 28)
  file.writeUInt16LE(2, 32)
  file.writeUInt16LE(16, 34)
  file.write('data', 36)
  file.writeUInt32LE(samples.length * 2, 40)
  samples.forEach((x, i) => file.writeInt16LE(Math.round(Math.max(-1, Math.min(1, x)) * 32767), 44 + i * 2))
  return file
}

/** Works on this very computer: nothing is sent anywhere. Languages that Parakeet does not know are left to Gemma, if it may listen. */
export function localEars(c: AiConfig, mind: Mind | null = null): Ears {
  const byGemma = (language: Speech) => (wordsOf(language)?.gemma && mind?.hear) || null
  const at = (file: string) => join(c.folder, ENGINE.folder, file)
  let recognizer: InstanceType<Sherpa['OfflineRecognizer']> | undefined
  function load(sherpa: Sherpa) {
    return new sherpa.OfflineRecognizer({
      featConfig: { sampleRate: RATE, featureDim: ENGINE.features },
      modelConfig: { transducer: { encoder: at(ENGINE.encoder), decoder: at(ENGINE.decoder), joiner: at(ENGINE.joiner) }, tokens: at('tokens.txt'), numThreads: c.threads, provider: 'cpu', modelType: 'nemo_transducer' },
    })
  }

  return {
    of: (language) => (byGemma(language) ? { name: 'Gemma', version: mind!.version } : { name: ENGINE.name, version: ENGINE.version }),
    async listen(audio, language, { from_ms, more } = { from_ms: 0, more: false }, bytes) {
      const gemma = byGemma(language)
      const sherpa = createRequire(import.meta.url)('sherpa-onnx-node') as Sherpa
      // The decoder is a separate program. It gets the bytes of one recording and nothing else: no files, no network, no settings.
      const decoder = spawn(c.ffmpeg!, ['-v', 'error', '-protocol_whitelist', 'pipe', ...ONLY_RECORDINGS, ...(bytes ? noLonger(bytes) : []), '-i', 'pipe:0', '-vn', ...TRACKS, '-ac', '2', '-ar', String(RATE), '-f', 'f32le', 'pipe:1'], { env: {}, windowsHide: true })
      const closed = new Promise<number | null>((r) => decoder.once('close', r))
      const failed = new Promise<never>((_, no) => decoder.once('error', no))
      failed.catch(() => {})
      let complaint = ''
      decoder.stderr.on('data', (d: Buffer) => { complaint = (complaint + d.toString()).slice(-300) })
      // The decoder may stop reading before the end; that is judged by its exit code, not here.
      const feeding = pipeline(Readable.from(audio), decoder.stdin).catch((e: NodeJS.ErrnoException) => { if (!['EPIPE', 'EOF', 'ERR_STREAM_PREMATURE_CLOSE'].includes(e.code ?? '')) { decoder.kill(); throw e } })
      feeding.catch(() => {})

      const vad = new sherpa.Vad({ sileroVad: { model: join(c.folder, 'vad.onnx'), threshold: 0.4, minSpeechDuration: 0.2, minSilenceDuration: 0.6, maxSpeechDuration: MAX_SECONDS, windowSize: WINDOW }, sampleRate: RATE, numThreads: 1 }, 60)
      const from = Math.round((from_ms / 1000) * RATE)
      const ms = (sample: number) => Math.round(((from + sample) / RATE) * 1000)
      const segments: Segment[] = []
      let upto = 0
      let phrases: { start: number; samples: Float32Array }[] = []
      const length = () => (phrases.length ? phrases.at(-1)!.start + phrases.at(-1)!.samples.length - phrases[0]!.start : 0)
      const hear = async () => {
        if (!phrases.length) return
        const start = phrases[0]!.start
        const samples = new Float32Array(length())
        for (const p of phrases) samples.set(p.samples, p.start - start)
        phrases = []
        let heard: string
        if (gemma) heard = await gemma(wavOf(louder(samples)), englishName(language))
        else {
          recognizer ??= load(sherpa)
          const stream = recognizer.createStream()
          stream.acceptWaveform({ sampleRate: RATE, samples: louder(samples) })
          recognizer.decode(stream)
          heard = recognizer.getResult(stream).text
        }
        // A sound it has no letter for comes out as a mark, which nobody should see.
        const text = heard.replaceAll('<unk>', '').replace(/\s+/g, ' ').trim()
        upto = start + samples.length
        if (text) segments.push({ start_ms: ms(start), end_ms: ms(upto), text })
      }
      // The sound as it is, for the last seconds.
      const recent = new Float32Array(KEPT)
      let count = 0
      const collect = async () => {
        while (!vad.isEmpty()) {
          const { start, samples: { length: size } } = vad.front()
          vad.pop()
          const samples = Float32Array.from({ length: size }, (_, i) => (start + i < count ? recent[(start + i) % KEPT]! : 0))
          if (phrases.length && (start - phrases[0]!.start + samples.length > MAX_SECONDS * RATE || start - phrases[0]!.start - length() > LONGEST_PAUSE * RATE)) await hear()
          phrases.push({ start, samples })
          if (length() >= ENOUGH_SECONDS * RATE) await hear()
        }
      }
      try {
        let rest = Buffer.alloc(0) as Buffer
        // What was heard before is decoded again, because a recording can only be read from its beginning, but not listened to again.
        let skip = from * 8
        for await (let piece of decoder.stdout as AsyncIterable<Buffer>) {
          if (skip) {
            const known = Math.min(skip, piece.length)
            skip -= known
            piece = piece.subarray(known)
          }
          rest = rest.length ? Buffer.concat([rest, piece]) : piece
          const whole = rest.length - (rest.length % (WINDOW * 8))
          const samples = new Float32Array(new Uint8Array(rest.subarray(0, whole)).buffer)
          for (let i = 0; i < samples.length; i += WINDOW * 2) {
            for (let k = 0; k < WINDOW; k++) recent[count++ % KEPT] = samples[i + k * 2]!
            vad.acceptWaveform(Float32Array.from({ length: WINDOW }, (_, k) => samples[i + k * 2 + 1]!))
            await collect()
          }
          rest = rest.subarray(whole)
        }
        const code = await Promise.race([closed, failed])
        await feeding
        // An unfinished recording may break off in the middle of a sound, and that is not a mistake.
        if (code !== 0 && !more) throw new Error(`The sound could not be decoded: ${complaint.replace(/\s+/g, ' ')}`)
        if (!more) {
          vad.flush()
          await collect()
          await hear()
        }
        return { segments, upto_ms: ms(upto) }
      } finally {
        decoder.kill()
      }
    },
  }
}
