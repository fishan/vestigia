import assert from 'node:assert/strict'
import { test } from 'node:test'
import type { Spoken } from '../web/src/recorder.ts'

// A browser without a browser: the microphone opens when the test says so.
type Opened = { stopped: boolean; getTracks(): { stop(): void }[]; getAudioTracks(): { muted: boolean }[] }
let waiting: ((s: Opened) => void)[] = []
const opened: Opened[] = []
const allow = () => { for (const give of waiting.splice(0)) { const s: Opened = { stopped: false, getTracks: () => [{ stop: () => { s.stopped = true } }], getAudioTracks: () => [{ muted: false }] }; opened.push(s); give(s) } }
Object.defineProperty(globalThis, 'navigator', { configurable: true, value: { mediaDevices: { getUserMedia: () => new Promise<Opened>((give) => { waiting.push(give) }) } } })
Object.assign(globalThis, {
  addEventListener() {},
  AudioContext: class {
    state = 'suspended'
    resume = async () => {}
    close = async () => {}
    createAnalyser = () => ({ fftSize: 0, getFloatTimeDomainData() {} })
    createMediaStreamSource = () => ({ connect() {} })
  },
  MediaRecorder: class {
    static isTypeSupported = () => true
    state = 'inactive'
    ondataavailable = (_: { data: Blob }) => {}
    onstop = () => {}
    start() { this.state = 'recording' }
    stop() { this.state = 'inactive'; this.ondataavailable({ data: new Blob([new Uint8Array(600)]) }); this.onstop() }
  },
})
const { NotNeeded, recordShort } = await import('../web/src/recorder.ts')
const begin = (spoken: Spoken[], wanted = () => true) => recordShort(45_000, (s) => spoken.push(s), wanted).catch((e) => e as Error)

test('several presses before the microphone opens begin one recording, and another button finishes it', async () => {
  const spoken: Spoken[] = []
  const all = [1, 2, 3, 4].map(() => begin(spoken))
  allow()
  const results = await Promise.all(all)
  assert.deepEqual(results.map((r) => r instanceof NotNeeded), [true, true, true, false], 'only the last press records')
  assert.deepEqual(opened.map((s) => s.stopped), [true, true, true, false], 'the other microphones are closed')
  const next = begin(spoken)
  assert.equal(spoken.length, 1, 'the words said before are finished and kept')
  allow()
  const last = await next
  assert.ok(!(last instanceof Error))
  last.stop()
  assert.equal(spoken.length, 2)
  assert.ok(opened.every((s) => s.stopped))
})

test('nothing records on a page that the person has left', async () => {
  const spoken: Spoken[] = []
  let here = true
  const late = begin(spoken, () => here)
  here = false
  allow()
  assert.ok((await late) instanceof NotNeeded)
  assert.equal(opened.at(-1)!.stopped, true)
  assert.equal(spoken.length, 0)
})
