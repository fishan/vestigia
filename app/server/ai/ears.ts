import { spawn } from 'node:child_process'
import { existsSync } from 'node:fs'
import { createRequire } from 'node:module'
import { join } from 'node:path'
import { Readable } from 'node:stream'
import { pipeline } from 'node:stream/promises'
import type { AiConfig } from '../config.ts'
import type { Segment } from '../db.ts'

/** `more`: the person is still speaking. Then only finished phrases are returned, and the rest waits for the next time. */
export type Since = { from_ms: number; more: boolean }
/** Turns speech into text. Another engine can take its place. */
export type Ears = { name: string; version: string; listen(audio: AsyncIterable<Buffer>, since?: Since): Promise<{ segments: Segment[]; upto_ms: number }> }

const RATE = 16_000
const WINDOW = 512
/** The model hears at most this much at once; longer speech is cut at the quietest place. */
const MAX_SECONDS = 20
/** Short phrases are heard together: from a few words alone the model makes twice as many mistakes. */
const ENOUGH_SECONDS = 10
const LONGEST_PAUSE = 3

type Sherpa = {
  OfflineRecognizer: new (config: object) => { createStream(): { acceptWaveform(w: { sampleRate: number; samples: Float32Array }): void }; decode(s: object): void; getResult(s: object): { text: string } }
  Vad: new (config: object, seconds: number) => { acceptWaveform(s: Float32Array): void; isEmpty(): boolean; front(): { start: number; samples: Float32Array }; pop(): void; flush(): void }
}

const ENGINES = {
  parakeet: { name: 'Parakeet TDT 0.6B', version: 'v3-int8', folder: 'parakeet', encoder: 'encoder.int8.onnx', decoder: 'decoder.int8.onnx', joiner: 'joiner.int8.onnx', features: 80 },
  gigaam: { name: 'GigaAM', version: 'v4-ru-en-2026-11-28', folder: 'speech', encoder: 'encoder.int8.onnx', decoder: 'decoder.onnx', joiner: 'joiner.onnx', features: 64 },
}

export const hasEars = (c: AiConfig) => existsSync(join(c.folder, ENGINES[c.ears].folder, ENGINES[c.ears].encoder)) && existsSync(join(c.folder, 'vad.onnx')) && Boolean(c.ffmpeg && existsSync(c.ffmpeg))

/** Works on this very computer: nothing is sent anywhere. */
export function localEars(c: AiConfig): Ears {
  const engine = ENGINES[c.ears]
  const at = (file: string) => join(c.folder, engine.folder, file)
  let loaded: { sherpa: Sherpa; recognizer: InstanceType<Sherpa['OfflineRecognizer']> } | undefined
  function load() {
    const sherpa = createRequire(import.meta.url)('sherpa-onnx-node') as Sherpa
    const recognizer = new sherpa.OfflineRecognizer({
      featConfig: { sampleRate: RATE, featureDim: engine.features },
      modelConfig: { transducer: { encoder: at(engine.encoder), decoder: at(engine.decoder), joiner: at(engine.joiner) }, tokens: at('tokens.txt'), numThreads: c.threads, provider: 'cpu', modelType: 'nemo_transducer' },
    })
    return { sherpa, recognizer }
  }

  return {
    name: engine.name,
    version: engine.version,
    async listen(audio, { from_ms, more } = { from_ms: 0, more: false }) {
      const { sherpa, recognizer } = (loaded ??= load())
      // The decoder is a separate program. It gets the bytes of one recording and nothing else: no files, no network, no settings.
      const decoder = spawn(c.ffmpeg!, ['-v', 'error', '-protocol_whitelist', 'pipe', '-i', 'pipe:0', '-vn', '-ac', '1', '-ar', String(RATE), '-f', 'f32le', 'pipe:1'], { env: {}, windowsHide: true })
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
      const hear = () => {
        if (!phrases.length) return
        const start = phrases[0]!.start
        const samples = new Float32Array(length())
        for (const p of phrases) samples.set(p.samples, p.start - start)
        phrases = []
        const stream = recognizer.createStream()
        stream.acceptWaveform({ sampleRate: RATE, samples })
        recognizer.decode(stream)
        const text = recognizer.getResult(stream).text.trim()
        upto = start + samples.length
        if (text) segments.push({ start_ms: ms(start), end_ms: ms(upto), text })
      }
      const collect = () => {
        while (!vad.isEmpty()) {
          const { start, samples } = vad.front()
          vad.pop()
          if (phrases.length && (start - phrases[0]!.start + samples.length > MAX_SECONDS * RATE || start - phrases[0]!.start - length() > LONGEST_PAUSE * RATE)) hear()
          phrases.push({ start, samples: Float32Array.from(samples) })
          if (length() >= ENOUGH_SECONDS * RATE) hear()
        }
      }
      try {
        let rest = Buffer.alloc(0) as Buffer
        // What was heard before is decoded again, because a recording can only be read from its beginning, but not listened to again.
        let skip = from * 4
        for await (let piece of decoder.stdout as AsyncIterable<Buffer>) {
          if (skip) {
            const known = Math.min(skip, piece.length)
            skip -= known
            piece = piece.subarray(known)
          }
          rest = rest.length ? Buffer.concat([rest, piece]) : piece
          const whole = rest.length - (rest.length % (WINDOW * 4))
          const samples = new Float32Array(new Uint8Array(rest.subarray(0, whole)).buffer)
          for (let i = 0; i < samples.length; i += WINDOW) vad.acceptWaveform(samples.slice(i, i + WINDOW))
          collect()
          rest = rest.subarray(whole)
        }
        const code = await Promise.race([closed, failed])
        await feeding
        // An unfinished recording may break off in the middle of a sound, and that is not a mistake.
        if (code !== 0 && !more) throw new Error(`The sound could not be decoded: ${complaint.replace(/\s+/g, ' ')}`)
        if (!more) {
          vad.flush()
          collect()
          hear()
        }
        return { segments, upto_ms: ms(upto) }
      } finally {
        decoder.kill()
      }
    },
  }
}
