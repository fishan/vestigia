import { keepPart, keepStory, lockName, sendStories, type Kind, type Story } from './stories.ts'
import type { Language } from './text.ts'

const TYPES: Record<Kind, string[]> = {
  audio: ['audio/webm;codecs=opus', 'audio/mp4', 'audio/ogg;codecs=opus'],
  video: ['video/webm;codecs=vp9,opus', 'video/webm;codecs=vp8,opus', 'video/webm', 'video/mp4'],
}
const PART_MS = 5000
/** For one voice this is hard to tell from the double, and takes half the space: about 0.5 MB a minute. */
const VOICE_BITS = 64_000

export type Recording = {
  story: Story
  stream: MediaStream
  /** Milliseconds of speech, without pauses. */
  elapsed(): number
  /** From 0 to 1, or null if the browser does not let us measure it. */
  loudness(): number | null
  pause(): void
  resume(): void
  stop(): Promise<Story>
}

/** `onEnd` is called if the recording stops by itself, for example when a phone call takes the microphone. */
export async function record(kind: Kind, user: string, language: Language, answer: Pick<Story, 'memory' | 'question' | 'talk'>, onEnd: (story: Story, deviceFull: boolean) => void): Promise<Recording> {
  // The voice is kept as it is: no noise removal that could swallow a sigh or a laugh. Only the volume is evened out.
  const stream = await navigator.mediaDevices.getUserMedia({
    audio: { channelCount: 1, echoCancellation: false, noiseSuppression: false, autoGainControl: true },
    video: kind === 'video' ? { facingMode: 'user', width: { ideal: 1280 }, height: { ideal: 720 } } : false,
  })
  const release = () => { for (const track of stream.getTracks()) track.stop() }
  try {
    const mimeType = TYPES[kind].find((t) => MediaRecorder.isTypeSupported(t))
    if (!mimeType) throw new DOMException('', 'NotSupportedError')
    const recorder = new MediaRecorder(stream, { mimeType, audioBitsPerSecond: VOICE_BITS, ...(kind === 'video' ? { videoBitsPerSecond: 2_500_000 } : {}) })
    let story: Story = {
      id: crypto.randomUUID(), client_id: crypto.randomUUID(), user, kind, mime: mimeType.split(';')[0]!, language,
      recorded_at: new Date().toISOString(), duration_ms: 0, parts: 0, finished: false, title: '', ...answer,
    }
    navigator.storage?.persist?.().catch(() => {})
    let unlock = () => {}
    await new Promise<void>((held) => { navigator.locks.request(lockName(story.id), () => { held(); return new Promise<void>((r) => { unlock = r }) }) })
    await keepStory(story)

    let before = 0
    let since = 0
    const elapsed = () => before + (since ? performance.now() - since : 0)
    const hold = () => { before = elapsed(); since = 0 }

    const context = new AudioContext()
    context.resume().catch(() => {})
    const analyser = context.createAnalyser()
    analyser.fftSize = 1024
    context.createMediaStreamSource(stream).connect(analyser)
    const samples = new Float32Array(analyser.fftSize)

    // Parts are written strictly one after another.
    let writing = Promise.resolve()
    let deviceFull = false
    recorder.ondataavailable = ({ data }) => {
      if (!data.size) return
      writing = writing.then(async () => {
        if (deviceFull) return
        const next = { ...story, duration_ms: elapsed() }
        await keepPart(next, story.parts + 1, await data.arrayBuffer())
        story = { ...next, parts: story.parts + 1 }
        sendStories()
      }).catch(() => { deviceFull = true; if (recorder.state !== 'inactive') recorder.stop() })
    }
    let asked = false
    const ended = new Promise<Story>((done) => {
      recorder.onstop = async () => {
        hold()
        release()
        context.close().catch(() => {})
        await writing
        story = { ...story, duration_ms: before, finished: true }
        await keepStory(story).catch(() => {})
        unlock()
        sendStories()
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
      loudness() {
        if (context.state !== 'running') return null
        analyser.getFloatTimeDomainData(samples)
        return Math.min(1, Math.sqrt(samples.reduce((sum, x) => sum + x * x, 0) / samples.length) * 6)
      },
      pause() { if (recorder.state === 'recording') { recorder.pause(); hold(); recorder.requestData() } },
      resume() { if (recorder.state === 'paused') { recorder.resume(); since = performance.now() } },
      stop() { asked = true; if (recorder.state !== 'inactive') recorder.stop(); return ended },
    }
  } catch (error) {
    release()
    throw error
  }
}
