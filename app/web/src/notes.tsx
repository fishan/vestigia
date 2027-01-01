import { useCallback, useEffect, useRef, useState, useSyncExternalStore } from 'react'
import { api, ApiFailure } from './api.ts'
import { useAwake } from './awake.ts'
import { copyText, Problem, useAction, useHere } from './parts.tsx'
import { MIN_AUDIO_BYTES, recordShort } from './recorder.ts'
import { hashOf } from './stories.ts'
import { Live, reason } from './tell.tsx'
import type { Text } from './text.ts'
import { Deck } from './voice.tsx'

type Kind = 'memory' | 'collection' | 'person' | 'legacy' | 'dictate'
type Note = { id: string; kind: Kind; state: 'waiting' | 'written' | 'unclear' | 'kept'; duration_ms: number; text: string; back: boolean }
const LOOK_MS = 2000

const send = async (kind: Kind, of: string, mode: 'append' | 'replace', s: { sound: Blob; mime: string; duration_ms: number }) =>
  (await api<{ note: Note }>('POST', `/notes?kind=${kind}${of && `&of=${of}`}&mode=${mode}&duration_ms=${s.duration_ms}`, s.sound, { 'Content-Type': s.mime, 'X-Part-SHA256': await hashOf(await s.sound.arrayBuffer()) })).note

/** Records a few words. `onSpoken` gets the recording as soon as the person has finished. */
function useWords(t: Text, longest: number, onSpoken: (s: { sound: Blob; mime: string; duration_ms: number }) => Promise<void>) {
  const [live, setLive] = useState<Awaited<ReturnType<typeof recordShort>> | null>(null)
  const [problem, setProblem] = useState('')
  // A recording that did not get through is not lost: it can be sent once more.
  const [unsent, setUnsent] = useState<{ sound: Blob; mime: string; duration_ms: number } | null>(null)
  const { busy, error, run } = useAction(t)
  const here = useHere()
  // The browser may be asking about the microphone where nobody looks, and then the button seems not to work.
  const [asking, setAsking] = useState(false)
  useEffect(() => () => live?.stop(), [live])
  useAwake(live !== null)
  const deliver = (s: { sound: Blob; mime: string; duration_ms: number }) => run(async () => { setUnsent(s); await onSpoken(s); setUnsent(null) })
  const start = (before?: () => Promise<void>) => run(async () => {
    setProblem('')
    let timer: ReturnType<typeof setTimeout> | undefined
    try {
      await before?.()
      timer = setTimeout(() => setAsking(true), 600)
      setLive(await recordShort(longest, (s) => {
        setLive(null)
        // Quiet words are sent too, as long as real audio bytes arrived.
        if (s.duration_ms < 700 || s.sound.size < MIN_AUDIO_BYTES) { setProblem(t.tell.emptyRecording); return }
        void deliver(s)
      }, here))
    } catch (e) {
      // Something typed before could not be saved. This says nothing about the microphone.
      if (e instanceof ApiFailure) { if (e.code !== 'confirmation_required') throw e } else setProblem(reason(t, e, 'audio'))
    } finally {
      clearTimeout(timer)
      setAsking(false)
    }
  })
  const panel = live ? (
    <div className="panel">
      <Live t={t} recording={live} paused={false} kind="audio" />
      <div className="big"><button type="button" className="main" onClick={live.stop}>{t.people.noteReady}</button></div>
    </div>
  ) : asking ? <p className="hint after" role="status">{t.notes.asking}</p> : (problem || error || unsent) ? (
    <>
      <Problem>{problem || error}</Problem>
      {unsent && !busy && <p className="row"><button type="button" className="main" onClick={() => deliver(unsent)}>{t.notes.sendAgain}</button></p>}
    </>
  ) : null
  return { live, busy, start, panel }
}

/** One recording: what has become of it, and what can be done. The voice goes only when the person says so. */
function NoteItem({ t, note, able, loose, onChange, onWrite }: { t: Text; note: Note; able: boolean; /** Its text stands in no form, so together with the voice it would be gone. */ loose?: boolean; onChange: (n: Note | null, before: Note) => void; onWrite?: () => void }) {
  const { busy, error, run } = useAction(t)
  const [leaving, setLeaving] = useState(false)
  const [copied, setCopied] = useState(false)
  const n = t.notes
  const change = (method: 'PUT' | 'POST', what: string) => run(async () => onChange((await api<{ note: Note }>(method, `/notes/${note.id}/${what}`)).note, note))
  const remove = () => run(async () => { await api('DELETE', `/notes/${note.id}`); onChange(null, note) })
  if (note.state === 'waiting') return <p className="person-note pending" role="status">{t.people.noteWriting}<span className="dots" aria-hidden="true"><i /><i /><i /></span></p>
  const keep = note.kind !== 'dictate' && note.state !== 'kept' && <button type="button" className="quiet" disabled={busy} onClick={() => change('PUT', 'keep')}>{note.state === 'written' ? n.keepToo : n.keep}</button>
  return (
    <div className={`panel spoken-note ${note.state}`}>
      <p role="status"><b>{n[note.state]}</b>{note.state !== 'kept' && <> {loose ? n.looseLead : note.state === 'written' ? n.writtenLead : note.kind === 'dictate' ? n.unclearLine : n.unclearLead}</>}</p>
      {note.kind === 'dictate' && note.text && <p className="said">{note.text}</p>}
      <Deck t={t} src={`/api/v1/notes/${note.id}/voice`} ms={note.duration_ms} />
      {leaving ? (
        <div className="confirm-inline">
          <p><b>{n.removeAsk}</b></p>
          <p className="row"><button type="button" className="danger" disabled={busy} onClick={remove}>{n.removeYes}</button><button type="button" className="quiet" onClick={() => setLeaving(false)}>{t.confirm.cancel}</button></p>
        </div>
      ) : (
        <p className="row">
          {note.state === 'written' && !loose && <button type="button" className="main" disabled={busy} onClick={remove}>{n.right}</button>}
          {note.state === 'written' && loose && <button type="button" className="main" disabled={busy} onClick={() => run(async () => { await copyText(note.text); setCopied(true) })}>{copied ? n.copied : n.copy}</button>}
          {note.state === 'written' && note.back && <button type="button" className="quiet" disabled={busy} onClick={() => change('POST', 'undo')}>{n.undo}</button>}
          {note.state !== 'written' && able && <button type="button" className={note.state === 'unclear' ? 'main' : 'quiet'} disabled={busy} onClick={() => change('POST', 'again')}>{note.state === 'unclear' ? n.again : n.toText}</button>}
          {note.state === 'unclear' && onWrite && <button type="button" className="quiet" onClick={onWrite}>{n.write}</button>}
          {keep}
          {(note.state !== 'written' || loose) && <button type="button" className="link" disabled={busy} onClick={() => setLeaving(true)}>{n.remove}</button>}
        </p>
      )}
      <Problem>{error}</Problem>
    </div>
  )
}

/** Everything spoken about one story, collection, or person that has not been settled yet or is to remain a voice. */
export function Notes({ t, kind, of = '', able, version = 0, title, onText, onWrite }: { t: Text; kind: Kind; of?: string; able: boolean; /** Changes when something new has been said. */ version?: number; title?: string; /** The text has changed on the server. */ onText: () => void; onWrite?: () => void }) {
  const [list, setList] = useState<Note[]>([])
  const before = useRef<Note[]>([])
  const tell = useRef(onText)
  tell.current = onText
  const put = (next: Note[]) => {
    if (before.current.some((b) => b.state === 'waiting' && next.find((n) => n.id === b.id)?.state === 'written')) tell.current()
    before.current = next
    setList(next)
  }
  const load = useCallback(async () => put((await api<{ items: Note[] }>('GET', `/notes?kind=${kind}${of && `&of=${of}`}`)).items), [kind, of])
  useEffect(() => { load().catch(() => {}) }, [load, version])
  const waiting = list.some((n) => n.state === 'waiting')
  useEffect(() => {
    if (!waiting) return
    const timer = setInterval(() => { load().catch(() => {}) }, LOOK_MS)
    return () => clearInterval(timer)
  }, [waiting, load])
  const { busy, error, run } = useAction(t)
  const [clearing, setClearing] = useState(false)
  if (!list.length) return null
  const removeAll = () => run(async () => {
    try { for (const n of list) await api('DELETE', `/notes/${n.id}`) } finally { setClearing(false); await load() }
  })
  return (
    <div className="spoken-notes">
      {title && <p><b>{title}</b></p>}
      {kind === 'dictate' && list.length > 1 && (clearing ? (
        <div className="confirm-inline">
          <p><b>{t.notes.removeAllAsk}</b></p>
          <p className="row"><button type="button" className="danger" disabled={busy} onClick={removeAll}>{t.notes.removeYes}</button><button type="button" className="quiet" disabled={busy} onClick={() => setClearing(false)}>{t.confirm.cancel}</button></p>
        </div>
      ) : <p className="row"><button type="button" className="quiet" onClick={() => setClearing(true)}>{t.notes.removeAll}: {list.length}</button></p>)}
      <Problem>{error}</Problem>
      {list.map((n) => <NoteItem key={n.id} t={t} note={n} able={able} loose={kind === 'dictate'} onWrite={onWrite} onChange={(next, old) => {
        put(list.flatMap((x) => (x.id === old.id ? (next ? [next] : []) : [x])))
        if (old.state === 'written' && next?.state === 'unclear') tell.current()
      }} />)}
    </div>
  )
}

/** For those to whom a collection is open: what its author has said about it. */
export function NotesHeard({ t, of }: { t: Text; of: string }) {
  const [list, setList] = useState<Note[]>([])
  useEffect(() => { api<{ items: Note[] }>('GET', `/notes?kind=collection&of=${of}`).then((r) => setList(r.items), () => {}) }, [of])
  return list.map((n) => <Deck key={n.id} t={t} src={`/api/v1/notes/${n.id}/voice`} ms={n.duration_ms} />)
}

/** Speaking instead of typing. What is typed but not saved yet is saved first, so that the spoken words come after it. */
export function SpeakNote({ t, kind, of, longest, hasText, able, first, before, onSent }: { t: Text; kind: Kind; of: string; longest: number; hasText: boolean; able: boolean; /** The button while there is no text yet. */ first: string; before: () => Promise<void>; onSent: () => void }) {
  const mode = useRef<'append' | 'replace'>('append')
  const { live, busy, start, panel } = useWords(t, longest, async (s) => { await send(kind, of, mode.current, s); onSent() })
  const speak = (how: 'append' | 'replace') => { mode.current = how; void start(before) }
  return (
    <div className="desc-voice">
      {!live && (hasText && able ? (
        <div className="voice-choice">
          <button type="button" className="speak-go" disabled={busy} onClick={() => speak('append')}>{t.people.noteAppend}</button>
          <button type="button" className="quiet" disabled={busy} onClick={() => speak('replace')}>{t.people.noteReplace}</button>
        </div>
      ) : <button type="button" className="speak-go" disabled={busy} onClick={() => speak('append')}>{first}</button>)}
      {!able && !live && <p className="hint after">{t.notes.onlyVoice}</p>}
      {panel}
    </div>
  )
}

/** Dictated lines whose text now stands in a form. Saving the form means that the person has read it. */
const inForms = new Set<string>()
export const settleDictated = () => { for (const id of inForms) { inForms.delete(id); api('DELETE', `/notes/${id}`).catch(() => {}) } }

/** Shared flag so any text field in the app knows whether voice-to-text is available for the current user. */
let speechAble = false
const speechListeners = new Set<() => void>()
export function setSpeechAble(able: boolean) {
  if (speechAble === able) return
  speechAble = able
  for (const l of speechListeners) l()
}
export const useSpeechAble = () => useSyncExternalStore((l) => { speechListeners.add(l); return () => speechListeners.delete(l) }, () => speechAble)

/** Joins or replaces a text field value with newly dictated words. */
export const applyDictated = (prev: string, words: string, mode: 'append' | 'replace' = 'append') =>
  mode === 'replace' || !prev.trim() ? words : `${prev.trim()} ${words}`

/**
 * Voice-to-text dictation helper placed under any text input or textarea.
 * Shows "Speak it aloud" when empty, or "Add by voice" / "Replace by voice" when text is already present.
 */
export function DictateButton({
  t, able, hasText = false, onText, disabled, compact = false,
}: {
  t: Text
  able?: boolean
  hasText?: boolean
  onText: (words: string, mode: 'append' | 'replace') => void
  disabled?: boolean
  compact?: boolean
}) {
  const globalAble = useSpeechAble()
  const canDictate = able ?? globalAble
  const [note, setNote] = useState<Note | null>(null)
  const mode = useRef<'append' | 'replace'>('append')
  const { live, busy, start, panel } = useWords(t, compact ? 45_000 : 90_000, async (s) => setNote(await send('dictate', '', 'append', s)))
  const put = useRef(onText)
  put.current = onText
  useEffect(() => {
    if (note?.state !== 'waiting') return
    const timer = setInterval(() => {
      api<{ note: Note }>('GET', `/notes/${note.id}`).then(({ note: n }) => {
        if (n.state === 'waiting') return
        if (n.state === 'written') { inForms.add(n.id); put.current(n.text, mode.current) }
        // The text stands in the field, so it is not shown for the second time.
        setNote({ ...n, text: '' })
      }, () => {})
    }, 1500)
    return () => clearInterval(timer)
  }, [note?.id, note?.state])
  if (!canDictate) return compact ? null : <p className="hint after">{t.notes.noDictation}</p>
  const speak = (how: 'append' | 'replace') => { mode.current = how; void start() }
  return (
    <div className={compact ? 'dictate-wrap compact' : 'dictate-wrap'}>
      {!live && note?.state !== 'waiting' && (hasText ? (
        <div className="voice-choice">
          <button type="button" className="speak-go" disabled={busy || disabled} onClick={() => speak('append')}>{t.people.noteAppend}</button>
          <button type="button" className="quiet" disabled={busy || disabled} onClick={() => speak('replace')}>{t.people.noteReplace}</button>
        </div>
      ) : (
        <button type="button" className="speak-go" disabled={busy || disabled} onClick={() => speak('append')}>{t.about.dictate}</button>
      ))}
      {panel}
      {note && !live && <NoteItem t={t} note={note} able={canDictate} onChange={(n, old) => { inForms.delete(old.id); setNote(n) }} />}
    </div>
  )
}
