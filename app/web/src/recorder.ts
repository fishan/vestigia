import { discardStory, keepPart, keepStory, lockName, sendStories, type Kind, type Story } from './stories.ts'

const TYPES: Record<Kind, string[]> = {
  audio: ['audio/webm;codecs=opus', 'audio/mp4', 'audio/ogg;codecs=opus'],
  video: ['video/webm;codecs=vp9,opus', 'video/webm;codecs=vp8,opus', 'video/webm', 'video/mp4'],
}
const PART_MS = 5000
/** For one voice this is hard to tell from the double, and takes half the space: about 0.5 MB a minute. */
const VOICE_BITS = 64_000
/** Any real WebM/MP4/Ogg recording is well over 512 bytes; tiny browser glitches (e.g. 5-byte stubs) must never be uploaded. */
export const MIN_AUDIO_BYTES = 512
/** Stories and replies shorter than 2 seconds are discarded and never kept in the archive. */
export const MIN_STORY_MS = 2000

export type Recording = {
  story: Story
  stream: MediaStream
  /** Milliseconds of speech, without pauses. */
  elapsed(): number
  /** From 0 to 1, or null if the browser does not let us measure it. */
  loudness(): number | null
  /** The telephone has taken the microphone away for a while, for example for a call. The recording waits by itself. */
  taken(): boolean
  pause(): void
  resume(): void
  /** Returns null when the recording was too short or silent, so no empty story is created. */
  stop(): Promise<Story | null>
}

// The voice is kept as it is: no noise removal that could swallow a sigh or a laugh. Only the volume is evened out.
const VOICE = { channelCount: 1, echoCancellation: false, noiseSuppression: false, autoGainControl: true }

/** The person has meanwhile pressed another button or left the page. Nothing is wrong, and nothing has to be said about it. */
export class NotNeeded extends Error {}
let turn = 0
let finishWords: (() => void) | null = null
/**
 * While a browser asks for the microphone or wakes it, several buttons may be pressed. Only the last of them may record:
 * otherwise all would begin at once, and the same words would be kept many times. And nothing may record where nobody sees it.
 */
async function microphone(wanted: () => boolean, what: MediaStreamConstraints) {
  // Words that are being dictated are finished and kept, as if the person had pressed "Ready".
  finishWords?.()
  const mine = ++turn
  const stream = await navigator.mediaDevices.getUserMedia(what)
  if (mine === turn && wanted()) return stream
  for (const track of stream.getTracks()) track.stop()
  throw new NotNeeded()
}

function meter(stream: MediaStream) {
  const context = new AudioContext()
  context.resume().catch(() => {})
  const analyser = context.createAnalyser()
  analyser.fftSize = 1024
  context.createMediaStreamSource(stream).connect(analyser)
  const samples = new Float32Array(analyser.fftSize)
  return {
    wake: () => { context.resume().catch(() => {}) },
    close: () => { context.close().catch(() => {}) },
    loudness() {
      if (context.state !== 'running') return null
      analyser.getFloatTimeDomainData(samples)
      return Math.min(1, Math.sqrt(samples.reduce((sum, x) => sum + x * x, 0) / samples.length) * 6)
    },
  }
}

export type Spoken = { sound: Blob; mime: string; duration_ms: number; empty?: boolean }
/** A few words, such as a question. They stay in the memory of the page until they are sent. `onEnd` is called when the time is up or the microphone is taken away. `wanted`: the page that asked is still there. */
export async function recordShort(longest: number, onEnd: (spoken: Spoken) => void, wanted: () => boolean): Promise<Pick<Recording, 'stream' | 'elapsed' | 'loudness' | 'taken'> & { stop(): void }> {
  const stream = await microphone(wanted, { audio: VOICE })
  const release = () => { for (const track of stream.getTracks()) track.stop() }
  try {
    const mimeType = TYPES.audio.find((t) => MediaRecorder.isTypeSupported(t))
    if (!mimeType) throw new DOMException('', 'NotSupportedError')
    const recorder = new MediaRecorder(stream, { mimeType, audioBitsPerSecond: VOICE_BITS })
    const level = meter(stream)
    const pieces: Blob[] = []
    const since = performance.now()
    const elapsed = () => performance.now() - since
    let sampled = 0
    let heardMs = 0
    const listen = setInterval(() => {
      if (recorder.state !== 'recording') return
      const v = level.loudness()
      if (v === null) return
      sampled++
      if (v >= 0.02) heardMs += 100
    }, 100)
    const stop = () => { if (recorder.state !== 'inactive') recorder.stop() }
    const timer = setTimeout(stop, longest)
    finishWords = stop
    recorder.ondataavailable = ({ data }) => { pieces.push(data) }
    recorder.onstop = () => {
      const duration_ms = Math.round(elapsed())
      if (finishWords === stop) finishWords = null
      clearTimeout(timer)
      clearInterval(listen)
      release()
      level.close()
      const mime = mimeType.split(';')[0]!
      const sound = new Blob(pieces, { type: mime })
      const empty = sound.size < MIN_AUDIO_BYTES || duration_ms < 700 || (sampled > 0 && heardMs < 150)
      onEnd({ sound, mime, duration_ms, empty })
    }
    recorder.start()
    return { stream, elapsed, loudness: level.loudness, taken: () => stream.getAudioTracks()[0]!.muted, stop }
  } catch (error) {
    release()
    throw error
  }
}

/** `onEnd` is called if the recording stops by itself, for example when a phone call takes the microphone. */
export async function record(kind: Kind, user: string, language: string, answer: Pick<Story, 'memory' | 'question' | 'talk' | 'circle' | 'hold' | 'description' | 'said' | 'branch' | 'link'> & { title?: string }, onEnd: (story: Story | null, deviceFull: boolean) => void, wanted: () => boolean): Promise<Recording> {
  const stream = await microphone(wanted, {
    audio: VOICE,
    video: kind === 'video' ? { facingMode: 'user', width: { ideal: 1280 }, height: { ideal: 720 } } : false,
  })
  const release = () => { for (const track of stream.getTracks()) track.stop() }
  try {
    const mimeType = TYPES[kind].find((t) => MediaRecorder.isTypeSupported(t))
    if (!mimeType) throw new DOMException('', 'NotSupportedError')
    const recorder = new MediaRecorder(stream, { mimeType, audioBitsPerSecond: VOICE_BITS, ...(kind === 'video' ? { videoBitsPerSecond: 2_500_000 } : {}) })
    let story: Story = {
      id: crypto.randomUUID(), client_id: crypto.randomUUID(), user, kind, mime: mimeType.split(';')[0]!, language,
      recorded_at: new Date().toISOString(), duration_ms: 0, parts: 0, finished: false, ...answer, title: answer.title ?? '',
    }
    navigator.storage?.persist?.().catch(() => {})
    let unlock = () => {}
    await new Promise<void>((held) => { navigator.locks.request(lockName(story.id), () => { held(); return new Promise<void>((r) => { unlock = r }) }) })
    await keepStory(story)

    let before = 0
    let since = 0
    const elapsed = () => before + (since ? performance.now() - since : 0)
    const hold = () => { before = elapsed(); since = 0 }

    const level = meter(stream)
    let sampled = 0
    let heardMs = 0
    let sending = false
    const listen = setInterval(() => {
      if (recorder.state !== 'recording') return
      const v = level.loudness()
      if (v === null) return
      sampled++
      if (v >= 0.02) heardMs += 100
    }, 100)
    const pause = () => { if (recorder.state === 'recording') { recorder.pause(); hold(); recorder.requestData() } }
    const resume = () => { level.wake(); if (recorder.state === 'paused') { recorder.resume(); since = performance.now() } }
    // Otherwise minutes of silence would stand in the middle of a story. What has been said is already kept.
    let taken = false
    const [voice] = stream.getAudioTracks()
    voice!.addEventListener('mute', () => { if (recorder.state === 'recording') { taken = true; pause() } })
    voice!.addEventListener('unmute', () => { if (taken) { taken = false; resume() } })

    // Parts are written strictly one after another.
    let writing = Promise.resolve()
    let deviceFull = false
    let totalBytes = 0
    recorder.ondataavailable = ({ data }) => {
      if (!data.size) return
      totalBytes += data.size
      writing = writing.then(async () => {
        if (deviceFull) return
        const next = { ...story, duration_ms: elapsed() }
        await keepPart(next, story.parts + 1, await data.arrayBuffer())
        story = { ...next, parts: story.parts + 1 }
        // Do not upload a silent, too-short (< 2s), or broken tiny recording before real speech exists.
        if (!sending && elapsed() >= MIN_STORY_MS && totalBytes >= MIN_AUDIO_BYTES && (heardMs >= 150 || sampled === 0)) sending = true
        if (sending && !story.hold) sendStories()
      }).catch(() => { deviceFull = true; if (recorder.state !== 'inactive') recorder.stop() })
    }
    let asked = false
    const ended = new Promise<Story | null>((done) => {
      recorder.onstop = async () => {
        clearInterval(listen)
        hold()
        release()
        level.close()
        await writing
        const empty = before < MIN_STORY_MS || totalBytes < MIN_AUDIO_BYTES || story.parts === 0 || (sampled > 0 && heardMs < 150)
        if (empty) {
          await discardStory(story.id).catch(() => {})
          unlock()
          done(null)
          if (!asked) onEnd(null, deviceFull)
          return
        }
        story = { ...story, duration_ms: before, finished: true }
        await keepStory(story).catch(() => {})
        unlock()
        if (!story.hold) sendStories()
        done(story)
        if (!asked) onEnd(story, deviceFull)
      }
    })
    recorder.start(PART_MS)
    since = performance.now()
    return {
      get story() { return story },
      stream,
      elapsed,
      loudness: level.loudness,
      taken: () => taken,
      // A pause made by the person lasts until the person ends it.
      pause() { taken = false; pause() },
      resume,
      stop() { asked = true; if (recorder.state !== 'inactive') recorder.stop(); return ended },
    }
  } catch (error) {
    release()
    throw error
  }
}
