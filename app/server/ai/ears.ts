import { spawn } from 'node:child_process'
import { existsSync } from 'node:fs'
import { createRequire } from 'node:module'
import { join } from 'node:path'
import { Readable } from 'node:stream'
import { pipeline } from 'node:stream/promises'
import type { AiConfig } from '../config.ts'
import type { Segment } from '../db.ts'

/** Turns speech into text. Another engine can take its place. */
export type Ears = { name: string; version: string; listen(audio: AsyncIterable<Buffer>): Promise<Segment[]> }

const RATE = 16_000
const WINDOW = 512
/** The model hears at most this much at once; longer speech is cut at the quietest place. */
const MAX_SECONDS = 20

type Sherpa = {
  OfflineRecognizer: new (config: object) => { createStream(): { acceptWaveform(w: { sampleRate: number; samples: Float32Array }): void }; decode(s: object): void; getResult(s: object): { text: string } }
  Vad: new (config: object, seconds: number) => { acceptWaveform(s: Float32Array): void; isEmpty(): boolean; front(): { start: number; samples: Float32Array }; pop(): void; flush(): void }
}

export const hasEars = (c: AiConfig) => existsSync(join(c.folder, 'speech/encoder.int8.onnx')) && existsSync(join(c.folder, 'vad.onnx')) && Boolean(c.ffmpeg && existsSync(c.ffmpeg))

/** GigaAM on this very computer: nothing is sent anywhere. */
export function localEars(c: AiConfig): Ears {
  const at = (file: string) => join(c.folder, 'speech', file)
  let engine: { sherpa: Sherpa; recognizer: InstanceType<Sherpa['OfflineRecognizer']> } | undefined
  function load() {
    const sherpa = createRequire(import.meta.url)('sherpa-onnx-node') as Sherpa
    const recognizer = new sherpa.OfflineRecognizer({
      featConfig: { sampleRate: RATE, featureDim: 64 },
      modelConfig: { transducer: { encoder: at('encoder.int8.onnx'), decoder: at('decoder.onnx'), joiner: at('joiner.onnx') }, tokens: at('tokens.txt'), numThreads: c.threads, provider: 'cpu', modelType: 'nemo_transducer' },
    })
    return { sherpa, recognizer }
  }

  return {
    name: 'GigaAM',
    version: 'v4-ru-en-2026-11-28',
    async listen(audio) {
      const { sherpa, recognizer } = (engine ??= load())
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
      const segments: Segment[] = []
      const collect = () => {
        while (!vad.isEmpty()) {
          const { start, samples } = vad.front()
          vad.pop()
          const stream = recognizer.createStream()
          stream.acceptWaveform({ sampleRate: RATE, samples })
          recognizer.decode(stream)
          const text = recognizer.getResult(stream).text.trim()
          if (text) segments.push({ start_ms: Math.round(start / RATE * 1000), end_ms: Math.round((start + samples.length) / RATE * 1000), text })
        }
      }
      try {
        let rest = Buffer.alloc(0) as Buffer
        for await (const piece of decoder.stdout as AsyncIterable<Buffer>) {
          rest = rest.length ? Buffer.concat([rest, piece]) : piece
          const whole = rest.length - (rest.length % (WINDOW * 4))
          const samples = new Float32Array(new Uint8Array(rest.subarray(0, whole)).buffer)
          for (let i = 0; i < samples.length; i += WINDOW) vad.acceptWaveform(samples.slice(i, i + WINDOW))
          collect()
          rest = rest.subarray(whole)
        }
        vad.flush()
        collect()
        const code = await Promise.race([closed, failed])
        await feeding
        if (code !== 0) throw new Error(`The sound could not be decoded: ${complaint.replace(/\s+/g, ' ')}`)
        return segments
      } finally {
        decoder.kill()
      }
    },
  }
}
