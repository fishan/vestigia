import { useEffect, useLayoutEffect, useRef, useState } from 'react'
import type { Memory } from './api.ts'
import { clock } from './tell.tsx'
import type { Text } from './text.ts'

const STEP = 10
const WITH_PAUSES = 'vestigia-with-pauses'
/** Whatever begins to play stops the others. */
export const PLAY_EVENT = 'vestigia-deck-play'

export const Icon = ({ kind }: { kind: 'play' | 'pause' | 'stop' | 'back' | 'forward' }) => (
  <svg viewBox="0 0 24 24" aria-hidden="true" className="deck-icon">
    {kind === 'play' && <path fill="currentColor" d="M7 5.5v13l11.5-6.5z" />}
    {kind === 'pause' && <path fill="currentColor" d="M6.5 5.5h4v13h-4zm7 0h4v13h-4z" />}
    {kind === 'stop' && <rect x="6" y="6" width="12" height="12" rx="1.5" fill="currentColor" />}
    {kind === 'back' && <path fill="currentColor" d="M11.5 6.5v11L3.5 12zm9 0v11L12.5 12z" />}
    {kind === 'forward' && <path fill="currentColor" d="M3.5 6.5v11L11.5 12zm9 0v11L20.5 12z" />}
  </svg>
)

/**
 * Whether the words on the keys have no room. Then all keys show only their signs, so that none looks different from the others.
 * The words are measured and not guessed, because the font, its size, and the language are chosen by the person.
 */
function useTight(deck: React.RefObject<HTMLDivElement | null>, playing: boolean) {
  const [tight, setTight] = useState(false)
  /** "Pause" is shorter than "Play": the words must not come and go with every touch, only when there is more room. */
  const tightAt = useRef(0)
  useLayoutEffect(() => {
    const box = deck.current
    if (!box) return
    const measure = () => {
      const width = box.clientWidth
      if (!width) return
      const cut = [...box.querySelectorAll<HTMLElement>('.deck-key')].some((key) => {
        const word = key.querySelector<HTMLElement>('.deck-word')
        if (!key.clientWidth || !word) return false
        const style = getComputedStyle(key)
        const sign = style.flexDirection.startsWith('row') ? key.querySelector('svg')!.getBoundingClientRect().width + parseFloat(style.columnGap || '0') : 0
        return word.offsetWidth + sign > key.clientWidth - parseFloat(style.paddingLeft) - parseFloat(style.paddingRight) + 1
      })
      if (cut) tightAt.current = Math.max(tightAt.current, width)
      setTight(cut || width <= tightAt.current)
    }
    measure()
    if (typeof ResizeObserver === 'undefined') return
    const watch = new ResizeObserver(measure)
    watch.observe(box)
    // A font may arrive later, or be changed.
    for (const word of box.querySelectorAll('.deck-word')) watch.observe(word)
    return () => watch.disconnect()
  }, [playing])
  return tight
}

/**
 * A cassette-deck style audio player built for clarity and older hands:
 * large separate physical-feeling keys, clear digital counter, thick seek bar, and no volume slider
 * (always full volume; loudness is controlled with the device buttons).
 */
export function Deck({
  t, src, ms = null, autoPlay, onPlay, onEnded, onError, at, quiet = [], skipPauses = false, chained = false, extra,
}: {
  t: Text
  src: string
  ms?: number | null
  autoPlay?: boolean
  onPlay?: () => void
  onEnded?: () => void
  onError?: () => void
  at?: { ms: number } | null
  quiet?: [from_ms: number, to_ms: number][]
  skipPauses?: boolean
  /** Each new sound begins by itself, because the person listens to several in a row. */
  chained?: boolean
  extra?: React.ReactNode
}) {
  const audio = useRef<HTMLAudioElement>(null)
  const [playing, setPlaying] = useState(false)
  const deck = useRef<HTMLDivElement>(null)
  const tight = useTight(deck, playing)
  const [now, setNow] = useState(0)
  const [duration, setDuration] = useState(() => (ms && ms > 0 ? ms / 1000 : 0))

  useEffect(() => {
    setNow(0)
    setPlaying(false)
    setDuration(ms && ms > 0 ? ms / 1000 : 0)
  }, [src, ms])

  const first = useRef(true)
  useEffect(() => {
    if (first.current) { first.current = false; return }
    if (chained) audio.current?.play().catch(() => {})
  }, [src, chained])

  // Always full volume, and pause this deck if another deck on the page starts playing.
  useEffect(() => {
    const p = audio.current
    if (!p) return
    p.volume = 1
    p.muted = false
    const otherStarted = (e: Event) => {
      if ((e as CustomEvent<HTMLAudioElement>).detail !== p && !p.paused) p.pause()
    }
    window.addEventListener(PLAY_EVENT, otherStarted)
    return () => window.removeEventListener(PLAY_EVENT, otherStarted)
  }, [])

  const knownTotal = duration > 0 ? duration : (ms && ms > 0 ? ms / 1000 : 0)

  const seek = (seconds: number) => {
    const p = audio.current
    if (!p) return
    const limit = Number.isFinite(p.duration) && p.duration > 0 ? p.duration : knownTotal
    const target = Math.max(0, limit > 0 ? Math.min(seconds, Math.max(0, limit - 0.1)) : seconds)
    p.currentTime = target
    setNow(target)
  }

  useEffect(() => {
    const p = audio.current
    if (!p || !at) return
    const begin = () => seek(at.ms / 1000)
    p.volume = 1
    p.muted = false
    // Phones let a page play only at the very moment of a touch, so it starts first and finds the place as soon as it can.
    p.play().catch(() => {})
    if (p.readyState) return begin()
    p.addEventListener('loadedmetadata', begin, { once: true })
    return () => p.removeEventListener('loadedmetadata', begin)
  }, [at])

  const syncDuration = () => {
    const p = audio.current
    if (p && Number.isFinite(p.duration) && p.duration > 0) setDuration(p.duration)
  }

  const toggle = () => {
    const p = audio.current
    if (!p) return
    if (p.paused) {
      p.volume = 1
      p.muted = false
      if (knownTotal > 0 && p.currentTime >= knownTotal - 0.2) p.currentTime = 0
      p.play().catch(() => {})
    } else {
      p.pause()
    }
  }

  const stop = () => {
    const p = audio.current
    if (!p) return
    p.pause()
    p.currentTime = 0
    setNow(0)
    setPlaying(false)
  }

  const onTimeUpdate = () => {
    const p = audio.current
    if (!p) return
    if (skipPauses && !p.paused && !p.seeking && quiet.length) {
      const curMs = p.currentTime * 1000
      const pause = quiet.find(([from, to]) => curMs >= from && curMs < to - 300)
      if (pause) {
        p.currentTime = pause[1] / 1000
        setNow(pause[1] / 1000)
        return
      }
    }
    setNow(p.currentTime)
    if (Number.isFinite(p.duration) && p.duration > 0 && p.duration !== duration) setDuration(p.duration)
  }

  const handlePlay = () => {
    const p = audio.current
    if (p) {
      p.volume = 1
      p.muted = false
      window.dispatchEvent(new CustomEvent(PLAY_EVENT, { detail: p }))
    }
    setPlaying(true)
    onPlay?.()
  }

  const percent = knownTotal > 0 ? Math.min(100, Math.max(0, (now / knownTotal) * 100)) : 0
  const status = playing ? t.listening.playing : now > 0.4 ? t.listening.paused : t.listening.ready

  return (
    <div ref={deck} className={`deck${playing ? ' playing' : ''}${tight ? ' tight' : ''}`} role="region" aria-label={t.listening.player}>
      <audio
        ref={audio}
        className="deck-audio"
        preload="metadata"
        autoPlay={autoPlay}
        src={src}
        onPlay={handlePlay}
        onPause={() => setPlaying(false)}
        onEnded={() => { setPlaying(false); setNow(0); onEnded?.() }}
        onLoadedMetadata={syncDuration}
        onDurationChange={syncDuration}
        onTimeUpdate={onTimeUpdate}
        onError={onError}
      />

      <div className="deck-window">
        <div className="deck-head">
          <span className="deck-status">
            <span className="deck-wave" aria-hidden="true"><i /><i /><i /><i /></span>
            <span>{status}</span>
          </span>
        </div>

        <input
          type="range"
          className="deck-track"
          aria-label={t.listening.position}
          min={0}
          max={knownTotal || 1}
          step={0.1}
          value={knownTotal > 0 ? Math.min(now, knownTotal) : 0}
          disabled={knownTotal <= 0}
          style={{ '--done': `${percent}%` } as React.CSSProperties}
          onChange={(e) => seek(Number(e.target.value))}
        />

        {/* The time stands between the slider and the keys, so that a finger on the slider does not touch a key. */}
        <p className="deck-clock">
          <b>{clock(now * 1000)}</b>
          {knownTotal > 0 && <span className="deck-total"> / {clock(knownTotal * 1000)}</span>}
        </p>

        {/* Also under a short recording: a key that is sometimes missing has to be looked for. */}
        <div className="deck-keys deck-steps">
          <button type="button" className="deck-key" disabled={now < 0.5} onClick={() => seek(now - STEP)} aria-label={t.listening.back}>
            <Icon kind="back" />
            <span className="deck-word">−{STEP} {t.listening.sec}</span>
          </button>
          <button type="button" className="deck-key" disabled={knownTotal > 0 && now >= knownTotal - 0.5} onClick={() => seek(now + STEP)} aria-label={t.listening.forward}>
            <span className="deck-word">+{STEP} {t.listening.sec}</span>
            <Icon kind="forward" />
          </button>
        </div>
      </div>

      <div className="deck-keys">
        <button type="button" className={playing ? 'deck-key play active' : 'deck-key play'} aria-pressed={playing} onClick={toggle}>
          <Icon kind={playing ? 'pause' : 'play'} />
          <span className="deck-word">{playing ? t.listening.pause : t.listening.play}</span>
        </button>
        <button type="button" className="deck-key" disabled={!playing && now < 0.5} onClick={stop}>
          <Icon kind="stop" />
          <span className="deck-word">{t.listening.stop}</span>
        </button>
      </div>

      {extra && <div className="deck-extra">{extra}</div>}
    </div>
  )
}

/** Shows the recording player directly without hiding it behind an extra button. */
export function Voice({ t, src, ms, children }: { t: Text; src?: string; ms: number | null; label?: string; big?: boolean; /** A fuller player than the one of the browser. */ children?: React.ReactNode }) {
  return children ?? (src ? <Deck t={t} src={src} ms={ms} /> : null)
}
const voiceOf = (memory: string, media: string) => `/api/v1/memories/${memory}/media/${media}`
export const originalOf = (memory: string, media: string) => `${voiceOf(memory, media)}?download`

/** A question asked with the voice can be heard as it was asked. */
export const AskVoice = ({ t, ask, ms = null, big }: { t: Text; ask: string; ms?: number | null; big?: boolean }) => <Voice t={t} src={`/api/v1/asks/${ask}/voice`} ms={ms} label={t.people.hearQuestion} big={big} />

export type Recording = Pick<Memory['media'][number], 'id' | 'kind' | 'duration_ms' | 'listening'>

/** The copy for listening where there is one; the original always remains to be played. */
export const soundOf = Object.assign((memory: string, file: Recording) => ({
  src: file.listening ? `${voiceOf(memory, file.id)}/listening` : voiceOf(memory, file.id), original: file.listening ? voiceOf(memory, file.id) : null,
  ms: file.listening?.duration_ms ?? file.duration_ms ?? null, quiet: file.listening?.pauses ?? [],
}), { /** Whether this person skips long pauses. */ skips: () => localStorage.getItem(WITH_PAUSES) !== 'yes' })

/**
 * Plays a recording. In a long one a person can step back and forward without aiming at a thin line, and long pauses are
 * skipped unless they want to hear them. `at` starts from that moment; a new object means a new wish.
 */
export function Player({ t, memory, file, onPlay, autoPlay, at }: { t: Text; memory: string; file: Recording; onPlay?: () => void; autoPlay?: boolean; at?: { ms: number } | null }) {
  const video = useRef<HTMLVideoElement>(null)
  // The original always remains to be played, even if something is wrong with the copy.
  const [original, setOriginal] = useState(!file.listening)
  const [pauses, setPauses] = useState(() => localStorage.getItem(WITH_PAUSES) === 'yes')
  const quiet = original ? [] : file.listening!.pauses
  const saved = quiet.reduce((sum, [from, to]) => sum + to - from, 0)
  const src = original ? voiceOf(memory, file.id) : `${voiceOf(memory, file.id)}/listening`
  const ms = file.listening?.duration_ms ?? file.duration_ms ?? null

  useEffect(() => {
    const p = video.current
    if (!p || !at || file.kind !== 'video') return
    const begin = () => {
      p.currentTime = Math.max(0, Number.isFinite(p.duration) ? Math.min(at.ms / 1000, p.duration - 0.2) : at.ms / 1000)
    }
    p.play().catch(() => {})
    if (p.readyState) return begin()
    p.addEventListener('loadedmetadata', begin, { once: true })
    return () => p.removeEventListener('loadedmetadata', begin)
  }, [at, file.kind])

  if (file.kind === 'video') {
    return (
      <video
        playsInline
        className="player"
        controls
        preload="metadata"
        autoPlay={autoPlay}
        onPlay={onPlay}
        src={src}
        onError={() => setOriginal(true)}
        ref={video}
      />
    )
  }

  return (
    <div className="listening">
      <Deck
        t={t}
        src={src}
        ms={ms}
        autoPlay={autoPlay}
        onPlay={onPlay}
        onError={() => setOriginal(true)}
        at={at}
        quiet={quiet}
        skipPauses={!pauses}
        extra={saved >= 5000 ? (
          <label className="tick">
            <input
              type="checkbox"
              checked={!pauses}
              onChange={(e) => {
                setPauses(!e.target.checked)
                localStorage.setItem(WITH_PAUSES, e.target.checked ? 'no' : 'yes')
              }}
            />
            <span>{t.listening.skip} ({clock(saved)})</span>
          </label>
        ) : undefined}
      />
    </div>
  )
}
