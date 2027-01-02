import { useEffect, useRef, useState, useSyncExternalStore } from 'react'
import { api } from './api.ts'
import { Problem, useAction } from './parts.tsx'
import type { Text } from './text.ts'
import { PLAY_EVENT } from './voice.tsx'

/**
 * Small voices beside the texts they were said for. `beside` names what the texts belong to: `memory:<id>`, `collection:<id>`,
 * `circle:<id>`, `self:<person>` for a page about oneself, and `tree:<person>` for a family tree; `self:`, `tree:`, and `legacy:` alone are one's own.
 */
type Said = { id: string; field: string; /** For a theme, a participant, or a keeper: which one. */ text?: string; duration_ms: number }
const known = new Map<string, Said[]>()
const asked = new Map<string, number>()
let turn = 0
const watchers = new Set<() => void>()
const changed = () => { turn++; for (const w of watchers) w() }
const watch = (w: () => void) => { watchers.add(w); return () => { watchers.delete(w) } }

export async function loadSaid(beside: string) {
  const [at, of] = beside.split(':')
  const mine = Date.now()
  asked.set(beside, mine)
  const { items } = await api<{ items: Said[] }>('GET', `/voices?at=${at}${of ? `&of=${of}` : ''}`).catch(() => ({ items: [] }))
  // A later request knows more.
  if (asked.get(beside) === mine) { known.set(beside, items); changed() }
}
/** Somebody else may sign in on this device. */
export const forgetSaid = () => { known.clear(); asked.clear(); changed() }

function useSaid(beside: string | undefined, field: string, text?: string) {
  useSyncExternalStore(watch, () => turn)
  useEffect(() => { if (beside && Date.now() - (asked.get(beside) ?? 0) > 3000) void loadSaid(beside) }, [beside])
  return beside ? (known.get(beside) ?? []).filter((x) => x.field === field && x.text === text) : []
}

function Small({ t, said }: { t: Text; said: Said }) {
  const audio = useRef<HTMLAudioElement>(null)
  const [playing, setPlaying] = useState(false)
  useEffect(() => {
    const other = (e: Event) => { if ((e as CustomEvent).detail !== audio.current) audio.current?.pause() }
    addEventListener(PLAY_EVENT, other)
    return () => removeEventListener(PLAY_EVENT, other)
  }, [])
  const flip = () => {
    const a = audio.current!
    if (!a.paused) { a.pause(); a.currentTime = 0; return }
    a.currentTime = 0
    a.play().catch(() => {})
  }
  return (
    <>
      <audio ref={audio} preload="none" src={`/api/v1/notes/${said.id}/voice`} onPlay={(e) => { setPlaying(true); dispatchEvent(new CustomEvent(PLAY_EVENT, { detail: e.currentTarget })) }} onPause={() => setPlaying(false)} onEnded={() => setPlaying(false)} />
      <button type="button" className="said-play" aria-label={playing ? t.listening.stop : t.notes.hear} title={playing ? t.listening.stop : t.notes.hear} onClick={(e) => { e.preventDefault(); e.stopPropagation(); flip() }}>
        <svg viewBox="0 0 24 24" aria-hidden="true">{playing ? <rect x="6.5" y="6.5" width="11" height="11" rx="1.5" fill="currentColor" /> : <path fill="currentColor" d="M8 5.5v13l11-6.5z" />}</svg>
      </button>
    </>
  )
}

/** Beside a text that is read. */
export function SaidBy({ t, beside, field, text }: { t: Text; beside: string | undefined; field: string; text?: string }) {
  const list = useSaid(beside, field, text)
  return list.length ? <span className="said-by">{list.map((x) => <Small key={x.id} t={t} said={x} />)}</span> : null
}

/** Beside a field that is being written: here the voice can also be taken away. */
export function SaidHere({ t, beside, field, text }: { t: Text; beside: string; field: string; text?: string }) {
  const list = useSaid(beside, field, text)
  const [leaving, setLeaving] = useState('')
  const { busy, error, run } = useAction(t)
  if (!list.length) return null
  const remove = (id: string) => run(async () => { await api('DELETE', `/notes/${id}`); setLeaving(''); await loadSaid(beside) })
  return (
    <div className="said-here">
      {list.map((x) => (
        <p key={x.id} className="row tight">
          <Small t={t} said={x} /><span>{t.notes.yourVoice}</span>
          {leaving === x.id
            ? <><button type="button" className="danger small-btn" disabled={busy} onClick={() => remove(x.id)}>{t.notes.removeYes}</button><button type="button" className="quiet small-btn" onClick={() => setLeaving('')}>{t.confirm.cancel}</button></>
            : <button type="button" className="link" onClick={() => setLeaving(x.id)}>{t.notes.removeVoice}</button>}
        </p>
      ))}
      <Problem>{error}</Problem>
    </div>
  )
}
