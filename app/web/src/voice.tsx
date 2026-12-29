import { useEffect, useRef, useState } from 'react'
import type { Memory } from './api.ts'
import { clock } from './tell.tsx'
import type { Text } from './text.ts'

/** The voice from which a text was written down. The player appears only when somebody wants to listen. */
export function Voice({ t, src, ms, label, big = false, children }: { t: Text; src?: string; ms: number | null; label?: string; big?: boolean; /** A fuller player than the one of the browser. */ children?: React.ReactNode }) {
  const [open, setOpen] = useState(false)
  return open ? (children ?? <audio className="player" controls autoPlay src={src} />) : (
    <button type="button" className={big ? 'quiet hear' : 'link voice'} onClick={() => setOpen(true)}><span aria-hidden="true">▶</span> {label ?? t.talk.listen}{ms ? ` · ${clock(ms)}` : ''}</button>
  )
}
const voiceOf = (memory: string, media: string) => `/api/v1/memories/${memory}/media/${media}`
export const originalOf = (memory: string, media: string) => `${voiceOf(memory, media)}?download`

/** A question asked with the voice can be heard as it was asked. */
export const AskVoice = ({ t, ask, ms = null, big }: { t: Text; ask: string; ms?: number | null; big?: boolean }) => <Voice t={t} src={`/api/v1/asks/${ask}/voice`} ms={ms} label={t.people.hearQuestion} big={big} />

export type Recording = Pick<Memory['media'][number], 'id' | 'kind' | 'duration_ms' | 'listening'>
const STEP = 15
/** Shorter recordings are easy to hear once more from the beginning. */
const LONG_MS = 60_000
const WITH_PAUSES = 'vestigia-with-pauses'

/**
 * Plays a recording. In a long one a person can step back and forward without aiming at a thin line, and long pauses are
 * skipped unless they want to hear them. `at` starts from that moment; a new object means a new wish.
 */
export function Player({ t, memory, file, onPlay, autoPlay, at }: { t: Text; memory: string; file: Recording; onPlay?: () => void; autoPlay?: boolean; at?: { ms: number } | null }) {
  const player = useRef<HTMLMediaElement>(null)
  // The original always remains to be played, even if something is wrong with the copy.
  const [original, setOriginal] = useState(!file.listening)
  const [pauses, setPauses] = useState(() => localStorage.getItem(WITH_PAUSES) === 'yes')
  const quiet = original ? [] : file.listening!.pauses
  const saved = quiet.reduce((sum, [from, to]) => sum + to - from, 0)

  const go = (seconds: number) => {
    const p = player.current
    if (p) p.currentTime = Math.max(0, Number.isFinite(p.duration) ? Math.min(seconds, p.duration - 0.2) : seconds)
  }
  useEffect(() => {
    const p = player.current
    if (!p || !at) return
    const begin = () => go(at.ms / 1000)
    // Phones let a page play only at the very moment of a touch, so it starts first and finds the place as soon as it can.
    p.play().catch(() => {})
    if (p.readyState) return begin()
    p.addEventListener('loadedmetadata', begin, { once: true })
    return () => p.removeEventListener('loadedmetadata', begin)
  }, [at])
  const skip = () => {
    const p = player.current
    if (!p || pauses || p.paused || p.seeking) return
    const now = p.currentTime * 1000
    const pause = quiet.find(([from, to]) => now >= from && now < to - 300)
    if (pause) p.currentTime = pause[1] / 1000
  }
  const props = {
    className: 'player', controls: true, preload: 'metadata', autoPlay, onPlay, onTimeUpdate: skip,
    src: original ? voiceOf(memory, file.id) : `${voiceOf(memory, file.id)}/listening`, onError: () => setOriginal(true),
  } as const
  const long = (file.listening?.duration_ms ?? file.duration_ms ?? 0) >= LONG_MS
  if (file.kind === 'video') return <video playsInline ref={player as React.RefObject<HTMLVideoElement>} {...props} />
  return (
    <div className="listening">
      <audio ref={player as React.RefObject<HTMLAudioElement>} {...props} />
      {long && (
        <p className="row">
          <button type="button" className="quiet" aria-label={t.listening.back} onClick={() => go(player.current!.currentTime - STEP)}><span aria-hidden="true">←</span> {STEP} {t.listening.seconds}</button>
          <button type="button" className="quiet" aria-label={t.listening.forward} onClick={() => go(player.current!.currentTime + STEP)}>{STEP} {t.listening.seconds} <span aria-hidden="true">→</span></button>
        </p>
      )}
      {saved >= 5000 && (
        <label className="tick"><input type="checkbox" checked={!pauses} onChange={(e) => { setPauses(!e.target.checked); localStorage.setItem(WITH_PAUSES, e.target.checked ? 'no' : 'yes') }} /> <span>{t.listening.skip} ({clock(saved)})</span></label>
      )}
    </div>
  )
}
