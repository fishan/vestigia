import { useCallback, useEffect, useRef, useState, useSyncExternalStore } from 'react'
import { api, ApiFailure } from './api.ts'
import { useAwake } from './awake.ts'
import { copyText, Problem, useAction, useHere } from './parts.tsx'
import { MIN_AUDIO_BYTES, recordShort } from './recorder.ts'
import { forgetSaid, loadSaid, SaidHere } from './said.tsx'
import { hashOf, type SaidForStory } from './stories.ts'
import { Live, reason } from './tell.tsx'
import type { Text } from './text.ts'
import { Deck } from './voice.tsx'

type Kind = 'memory' | 'collection' | 'person' | 'legacy' | 'dictate'
type Note = { id: string; kind: Kind; state: 'waiting' | 'written' | 'unclear' | 'kept'; duration_ms: number; text: string; /** Its words stand in the text already, and the voice stays beside them. */ done?: boolean; back: boolean; /** Where it was dictated: `page|field`. */ place?: string | null }
const LOOK_MS = 2000

const send = async (kind: Kind, of: string, mode: 'append' | 'replace', s: { sound: Blob; mime: string; duration_ms: number }, place?: string) =>
  (await api<{ note: Note }>('POST', `/notes?kind=${kind}${of && `&of=${of}`}&mode=${mode}&duration_ms=${s.duration_ms}${place ? `&place=${encodeURIComponent(place)}` : ''}`, s.sound, { 'Content-Type': s.mime, 'X-Part-SHA256': await hashOf(await s.sound.arrayBuffer()) })).note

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

/** The voice of a dictated line stays beside its text, goes together with a message to somebody, or is erased, because the words were only for the program. */
type Fate = 'stays' | 'sent' | 'erased'
const fateOf = (home?: string): Fate => (!home ? 'erased' : home.startsWith('send:') ? 'sent' : 'stays')
/** One recording: what has become of it, and what can be done. The voice goes only when the person says so. */
function NoteItem({ t, note, able, loose, fate = 'stays', onInsert, onOpen, astray, onChange, onWrite }: { t: Text; note: Note; able: boolean; /** Its text stands in no form, so together with the voice it would be gone. */ loose?: boolean; /** What becomes of the voice of a dictated line when the form is saved. */ fate?: Fate; /** The field it was said for is right here. */ onInsert?: (words: string) => void; /** The field is on another page. */ onOpen?: () => void; /** That place could not be found, so the person decides here. */ astray?: boolean; onChange: (n: Note | null, before: Note) => void; onWrite?: () => void }) {
  const { busy, error, run } = useAction(t)
  const [leaving, setLeaving] = useState(false)
  const [copied, setCopied] = useState(false)
  const n = t.notes
  const change = (method: 'PUT' | 'POST', what: string) => run(async () => onChange((await api<{ note: Note }>(method, `/notes/${note.id}/${what}`)).note, note))
  const remove = () => run(async () => { await api('DELETE', `/notes/${note.id}`); onChange(null, note) })
  const where = loose && !onInsert && note.place ? placeName(t, note.place) : ''
  // Whoever decides far from the field forgets what the words were for. So it is decided there.
  const there = onOpen && !astray
  if (note.state === 'waiting') return <p className="person-note pending" role="status">{where && <><b>{where}</b><br /></>}{t.people.noteWriting}<span className="dots" aria-hidden="true"><i /><i /><i /></span></p>
  const keep = note.kind !== 'dictate' && note.state === 'unclear' && <button type="button" className="quiet" disabled={busy} onClick={() => change('PUT', 'keep')}>{n.keep}</button>
  return (
    <div className={`panel spoken-note ${note.state}`}>
      {where && <h3>{where}</h3>}
      {onOpen && <p className="row said-open"><button type="button" className="main" onClick={onOpen}>{n.openPlace}</button></p>}
      <p role="status"><b>{onInsert && note.state === 'written' ? n.saidHere : n[note.state]}</b>{note.state !== 'kept' && <> {onInsert && note.state === 'written' ? n.saidHereLead : there ? (note.state === 'written' ? n.elsewhereLead : n.elsewhereUnclear) : astray ? n.astray : loose && note.state === 'written' ? n.looseLead : note.state === 'written' ? (note.kind === 'dictate' ? n.writtenThen[fate] : n.writtenLead) : note.kind === 'dictate' ? n.unclearLine : n.unclearLead}</>}</p>
      {note.kind === 'dictate' && note.text && <p className="said">{note.text}</p>}
      <Deck t={t} src={`/api/v1/notes/${note.id}/voice`} ms={note.duration_ms} />
      {there ? null : leaving ? (
        <div className="confirm-inline">
          <p><b>{n.removeAsk}</b></p>
          <p className="row"><button type="button" className="danger" disabled={busy} onClick={remove}>{n.removeYes}</button><button type="button" className="quiet" onClick={() => setLeaving(false)}>{t.confirm.cancel}</button></p>
        </div>
      ) : (
        <p className="row">
          {note.state === 'written' && note.kind !== 'dictate' && <button type="button" className="main" disabled={busy} onClick={() => change('PUT', 'keep')}>{n.right}</button>}
          {note.state === 'written' && onInsert && <button type="button" className="main" disabled={busy} onClick={() => onInsert(note.text)}>{n.insert}</button>}
          {note.state === 'written' && loose && !onInsert && <button type="button" className={onOpen ? 'quiet' : 'main'} disabled={busy} onClick={() => run(async () => { await copyText(note.text); setCopied(true) })}>{copied ? n.copied : n.copy}</button>}
          {note.state === 'written' && note.back && <button type="button" className="quiet" disabled={busy} onClick={() => change('POST', 'undo')}>{n.undo}</button>}
          {note.state !== 'written' && !note.done && able && <button type="button" className={note.state === 'unclear' && !onOpen ? 'main' : 'quiet'} disabled={busy} onClick={() => change('POST', 'again')}>{note.state === 'unclear' ? n.again : n.toText}</button>}
          {note.state === 'unclear' && onWrite && <button type="button" className="quiet" onClick={onWrite}>{n.write}</button>}
          {keep}
          <button type="button" className="link" disabled={busy} onClick={() => setLeaving(true)}>{n.remove}</button>
        </p>
      )}
      <Problem>{error}</Problem>
    </div>
  )
}

/** Everything spoken about one story, collection, or person that has not been settled yet or is to remain a voice. */
export function Notes({ t, kind, of = '', able, version = 0, onText, onWrite }: { t: Text; kind: Kind; of?: string; able: boolean; /** Changes when something new has been said. */ version?: number; /** The text has changed on the server. */ onText: () => void; onWrite?: () => void }) {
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
  if (!list.length) return null
  return (
    <div className="spoken-notes">
      {list.map((n) => <NoteItem key={n.id} t={t} note={n} able={able} onWrite={onWrite} onChange={(next, old) => {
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

/**
 * Dictated lines that were not saved: the person left the page, or it was loaded anew. Each one remembers the field it was said for
 * and waits there. One list serves every field on the screen.
 */
let left: Note[] = []
let asking: Promise<void> | null = null
let askedAt = 0
let again: ReturnType<typeof setTimeout> | undefined
/** Dictated lines whose text now stands in a form. Saving the form means that the person has read it. */
const inForms = new Set<string>()
/** Those that a field is showing by itself at the moment, and those that are settled. */
const held = new Set<string>()
const settled = new Set<string>()
/**
 * Where the voice of a dictated line stays once its text is saved: `tree::<id>.name`, `memory:<id>:title`. Themes, participants, and keepers
 * are known by their words: `memory:<id>:theme|Childhood`. `send:<form>:text` is a message, and the voice goes with it.
 */
type Keeping = { home?: string; /** The text was said anew instead of the old one. */ replace: boolean }
const keeping = new Map<string, Keeping>()
/** The fields on the screen, and the one the person wants to come to. */
const fields = new Map<string, number>()
let sought = ''
/** Places that did not open: what they belonged to may have been deleted. */
const lost = new Set<string>()

let turn = 0
const watchers = new Set<() => void>()
const changed = () => { turn++; for (const w of watchers) w() }
const watch = (w: () => void) => { watchers.add(w); return () => { watchers.delete(w) } }
const useLeft = () => useSyncExternalStore(watch, () => turn)

/** What is said to a search field is no memory: the voice goes as soon as the words are in the field. */
const isSearch = (place?: string | null) => Boolean(place && /[|.]search$/.test(place))
/** If it does not get through, the next look at the list erases it. */
const erase = (id: string) => { settled.add(id); api('DELETE', `/notes/${id}`).catch(() => { settled.delete(id) }) }

function loadLeft(now = false): Promise<void> {
  // A request that is on its way may have left before the last words were kept.
  if (asking) return now ? asking.then(() => loadLeft(true)) : asking
  if (!now && Date.now() - askedAt < 3000) return Promise.resolve()
  askedAt = Date.now()
  asking = api<{ items: Note[] }>('GET', '/notes?kind=dictate').then(({ items }) => {
    left = items
    clearTimeout(again)
    const loose = left.filter((n) => !held.has(n.id) && !settled.has(n.id))
    // The page was loaded anew before the words came.
    for (const n of loose) if (isSearch(n.place) && n.state !== 'waiting') erase(n.id)
    if (watchers.size && loose.some((n) => n.state === 'waiting')) again = setTimeout(() => { void loadLeft(true) }, LOOK_MS)
  }, () => {}).finally(() => { asking = null; changed() })
  return asking
}
const waitingHere = (place?: string) => left.filter((n) => !isSearch(n.place) && !inForms.has(n.id) && !held.has(n.id) && !settled.has(n.id) && (place === undefined || n.place === place))
const putLeft = (next: Note | null, old: Note) => {
  if (next) left = left.map((n) => (n.id === old.id ? next : n))
  else settled.add(old.id)
  changed()
  if (next?.state === 'waiting') void loadLeft(true)
}
/** Somebody else may sign in on this device. */
export const forgetLeft = () => { left = []; lost.clear(); keeping.clear(); forgetSaid(); askedAt = 0; sought = ''; clearTimeout(again); changed() }

/** `self::photo.1.caption` is the field `photo.1.caption` beside `self:`. */
const parted = (home: string) => { const at = home.indexOf(':', home.indexOf(':') + 1); const [field = '', text] = home.slice(at + 1).split(/\|(.*)/s); return { beside: home.slice(0, at), field, text } }
/** One after another: a voice that replaces the old ones must not take away those that were said after it. */
async function keepVoices(ids: string[], name: (home: string) => string = (x) => x) {
  for (const id of ids) {
    settled.add(id)
    const { home, replace } = keeping.get(id) ?? { replace: false }
    if (!home) { api('DELETE', `/notes/${id}`).catch(() => {}); continue }
    const { beside, field, text } = parted(name(home))
    const [at, of] = beside.split(':')
    try {
      await api('PUT', `/notes/${id}/keep`, { at, ...(of ? { of } : {}), field, ...(text ? { text: text.slice(0, 200) } : {}), replace })
      await loadSaid(beside)
    } catch {
      // It waits at its field again, and the person decides.
      settled.delete(id)
    }
  }
  changed()
}
/** The form is saved: the person has read the text. The voice stays beside it, or goes if the text was only on its way somewhere. `name` gives the right name to what had none yet.
 * There may be other forms on the same page whose words are not saved yet; `only` says which fields belong to this one. */
export const settleDictated = (name?: (home: string) => string, only: (home: string) => boolean = (home) => !/^send:|:(theme|participant|fact|words)\b/.test(home)) => {
  const ids = [...inForms].filter((id) => only(keeping.get(id)?.home ?? ''))
  for (const id of ids) { inForms.delete(id); settled.add(id) }
  changed()
  void keepVoices(ids, name)
}
/** For a story that is still on its way: its voices go with it and are kept as soon as it arrives; see stories.ts. */
export function saidForStory() {
  const list: SaidForStory[] = []
  for (const id of inForms) {
    const { home, replace } = keeping.get(id) ?? { replace: false }
    if (!home?.startsWith('memory:new:')) continue
    inForms.delete(id)
    settled.add(id)
    list.push({ note: id, field: parted(home).field, replace })
  }
  changed()
  return list
}

/** The voices of a message that is being written in the form of this name. */
const spokenIn = (form: string) => [...inForms].filter((id) => keeping.get(id)?.home?.startsWith(`send:${form}:`))
export const useSpokenIn = (form: string) => { useLeft(); return spokenIn(form).length > 0 }
/** Sends a message together with its voices. They belong to the message afterwards; without `voice` they are erased, because the person wanted to send only the text. */
export async function sendSpoken<R>(form: string, send: (notes: string[]) => Promise<R>, voice = true) {
  const ids = spokenIn(form)
  const reply = await send(voice ? ids : [])
  for (const id of ids) { inForms.delete(id); if (voice) settled.add(id); else erase(id) }
  changed()
  return reply
}

/** The person said no: what is dictated in the form that is closing now waits for them and is not saved by itself. */
let refused = false
export const cancelDictated = () => { refused = true; setTimeout(() => { refused = false }, 50) }
/** What was left without an answer is saved in turn, so that two fields of one form do not overwrite each other. */
let queue: Promise<unknown> = Promise.resolve()
const inTurn = (work: () => Promise<unknown>) => { queue = queue.then(work, work).catch(() => {}) }
/** The words may still be on their way when the person leaves. */
async function wordsOf(id: string) {
  for (let n = 0; n < 90; n++) {
    const { note } = await api<{ note: Note }>('GET', `/notes/${id}`)
    if (note.state === 'written') return note.text
    if (note.state !== 'waiting') break
    await new Promise((r) => setTimeout(r, LOOK_MS))
  }
  throw new Error('No words')
}

const SPOT = /^#\/[\w/:-]{0,100}\|[\w.-]{1,100}$/
const pageNow = () => (/^#\/./.test(location.hash) ? location.hash : '#/')
/** What the person sees instead of an address: «Family tree: name». */
function placeName(t: Text, place: string) {
  const [page = '', field = ''] = place.split('|')
  const [, name = '', part = ''] = page.split('/')
  const [line, , kind] = field.split('.')
  const { pages, fields: names } = t.notes
  return [pages[name === 'about' && part ? part : name || 'home'] ?? '', (line === 'line' && t.about.kinds[kind as keyof Text['about']['kinds']]) || names[field.split('.').at(-1)!] || ''].filter(Boolean).join(': ')
}

/** Opens the form a person is looking for. `open` gets what follows `name` in the name of the field. */
export function useSought(name: string, open: (rest: string[]) => void, ready = true) {
  const [page] = useState(pageNow)
  const start = name.includes('|') ? name : `${page}|${name}`
  const now = useSyncExternalStore(watch, () => sought)
  const go = useRef(open)
  go.current = open
  useEffect(() => { if (ready && now.startsWith(`${start}.`)) go.current(now.slice(start.length + 1).split('.')) }, [now, start, ready])
}
/** The page the person is looking for, to open the right part of it. */
export const useSoughtPage = () => useSyncExternalStore(watch, () => sought).split('|')[0]!

/** Everything dictated and not saved, on the page about oneself: what is not on the screen already, with the way to its field. */
export function LeftNotes({ t, able }: { t: Text; able: boolean }) {
  useLeft()
  useEffect(() => { void loadLeft(true) }, [])
  const { busy, error, run } = useAction(t)
  const [clearing, setClearing] = useState(false)
  const list = waitingHere().filter((n) => !n.place || !fields.has(n.place))
  if (!list.length) return null
  const way = (n: Note) => (able && n.place ? () => go(n.place!) : undefined)
  const loose = list.filter((n) => !way(n))
  const removeAll = () => run(async () => {
    try { for (const n of loose) { await api('DELETE', `/notes/${n.id}`); settled.add(n.id) } } finally { setClearing(false); changed() }
  })
  const go = (place: string) => {
    sought = place
    // What it was said for may be gone. Then nothing must open by itself later.
    lost.delete(place)
    setTimeout(() => { if (sought === place) { sought = ''; lost.add(place); changed() } }, 10_000)
    const page = place.split('|')[0]!
    if (pageNow() !== page) location.hash = page
    changed()
  }
  return (
    <section className="page-block left-notes">
      <h2>{t.notes.left}</h2>
      {list.map((n) => <NoteItem key={n.id} t={t} note={n} able={able} loose onOpen={way(n)} astray={Boolean(n.place && lost.has(n.place))} onChange={putLeft} />)}
      {loose.length > 1 && (clearing ? (
        <div className="confirm-inline">
          <p><b>{t.notes.removeAllAsk}</b></p>
          <p className="row"><button type="button" className="danger" disabled={busy} onClick={removeAll}>{t.notes.removeYes}</button><button type="button" className="quiet" disabled={busy} onClick={() => setClearing(false)}>{t.confirm.cancel}</button></p>
        </div>
      ) : <p className="row"><button type="button" className="quiet" onClick={() => setClearing(true)}>{t.notes.removeAll}: {loose.length}</button></p>)}
      <Problem>{error}</Problem>
    </section>
  )
}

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

type Dictating = {
  t: Text
  /** The name of the field, for example `title`; with the address of the page before it (`#/about/tree|…`) when the address bar does not tell. */
  place: string
  able?: boolean
  hasText?: boolean
  onText: (words: string, mode: 'append' | 'replace') => void
  disabled?: boolean
  compact?: boolean
  /** The field may go off the screen before the form is saved, and its text stays in the form. */
  stays?: boolean
  /** Where the voice stays beside the text: `memory:<id>:title`. Without it the words are only for the program, and the voice goes as soon as the form is saved. */
  home?: string
  /**
   * Saves this one field if the person leaves without an answer. Only for a field that was empty: nothing that was there before is changed by itself.
   * `words` are given if they came after the person had left.
   */
  accept?: (words: string | undefined, said: SaidForStory[]) => Promise<unknown>
}
const isNew = (home: string) => /[:.]new[:.-]/.test(home)
/** Puts words into a field only if it is still empty. */
export const intoEmpty = (now: string | null | undefined, words: string) => {
  if (!words) throw new Error('The person has taken the words out')
  if (now && now !== words) throw new Error('The field is not empty any more')
  return words
}
/**
 * Voice-to-text dictation helper placed under any text input or textarea.
 * Shows "Speak it aloud" when empty, or "Add by voice" / "Replace by voice" when text is already present.
 * Words said here earlier and not saved wait here too.
 */
export function DictateButton(p: Dictating) {
  const [page] = useState(pageNow)
  const place = p.place.includes('|') ? p.place : `${page}|${p.place}`
  // Another person of the tree or another photograph is another field.
  return <Dictate key={place} {...p} place={place} />
}
function Dictate({ t, place, able, hasText = false, onText, disabled, compact = false, stays = false, home, accept }: Dictating) {
  const globalAble = useSpeechAble()
  const canDictate = able ?? globalAble
  const [note, setNote] = useState<Note | null>(null)
  const [missed, setMissed] = useState(false)
  const mode = useRef<'append' | 'replace'>('append')
  const here = useRef(true)
  const box = useRef<HTMLDivElement>(null)
  // Everything that was said in this field while it was on the screen.
  const mine = useRef(new Set<string>())
  const latest = useRef({ accept, note, home })
  latest.current = { accept, note, home }
  const wasEmpty = useRef(false)
  const take = (n: Note) => { keeping.set(n.id, { home, replace: mode.current === 'replace' }); mine.current.add(n.id); held.add(n.id); setNote(n); changed() }
  const { live, busy, start, panel } = useWords(t, compact ? 45_000 : 90_000, async (s) => {
    const n = await send('dictate', '', 'append', s, SPOT.test(place) ? place : undefined)
    if (here.current) {
      if (note) held.delete(note.id)
      take(n)
    } else if (isSearch(place)) erase(n.id)
    void loadLeft(true)
  })
  const put = useRef(onText)
  put.current = onText
  useLeft()
  useEffect(() => {
    here.current = true
    void loadLeft()
    return () => {
      here.current = false
      const { accept, note, home } = latest.current
      const coming = note?.state === 'waiting' ? note.id : null
      const said = [...mine.current].filter((id) => inForms.has(id) || id === coming)
      if (accept && !refused && wasEmpty.current && said.length) {
        for (const id of said) { inForms.delete(id); keeping.set(id, { ...keeping.get(id)!, home }) }
        inTurn(async () => {
          try {
            const words = coming ? await wordsOf(coming) : undefined
            if (!home?.startsWith('memory:new:')) { await accept(words, []); await keepVoices(said); return }
            await accept(words, said.map((note) => ({ note, field: parted(home).field, replace: false })))
            for (const id of said) settled.add(id)
          } finally {
            for (const id of said) held.delete(id)
            void loadLeft(true)
          }
        })
        return
      }
      for (const id of mine.current) { if (isSearch(place) && !settled.has(id)) erase(id); held.delete(id); if (!stays) inForms.delete(id) }
      // The form was closed without saving: the words wait here until next time.
      if (mine.current.size) { void loadLeft(true); changed() }
    }
  }, [])
  useEffect(() => {
    if (!canDictate) return
    const count = (by: number) => {
      const now = (fields.get(place) ?? 0) + by
      if (now) fields.set(place, now); else fields.delete(place)
      if (left.some((n) => n.place === place)) changed()
    }
    count(1)
    return () => count(-1)
  }, [canDictate])
  const wanted = useSyncExternalStore(watch, () => sought === place)
  useEffect(() => {
    if (!wanted || !canDictate) return
    // The page is still filling up and would push the field away.
    const timer = setTimeout(() => { sought = ''; changed(); box.current?.scrollIntoView({ block: 'center', behavior: 'smooth' }) }, 400)
    return () => clearTimeout(timer)
  }, [wanted, canDictate])
  useEffect(() => {
    if (note?.state !== 'waiting') return
    const timer = setInterval(() => {
      api<{ note: Note }>('GET', `/notes/${note.id}`).then(({ note: n }) => {
        if (n.state === 'waiting' || !here.current) return
        if (isSearch(place)) {
          erase(n.id)
          if (n.state === 'written') put.current(n.text, mode.current); else setMissed(true)
          return setNote(null)
        }
        if (n.state === 'written') { inForms.add(n.id); put.current(n.text, mode.current) }
        // The text stands in the field, so it is not shown for the second time.
        setNote({ ...n, text: '' })
      }, () => {})
    }, 1500)
    return () => clearInterval(timer)
  }, [note?.id, note?.state])
  // What is being written may get another name on the way: a keeper is known by the name in the field.
  useEffect(() => { for (const id of mine.current) { const k = keeping.get(id); if (k && k.home !== home) keeping.set(id, { ...k, home }) } }, [home])
  const voices = home && fateOf(home) === 'stays' && !isNew(home) && !/:(theme|participant)$/.test(home) ? <SaidHere t={t} {...parted(home)} /> : null
  if (!canDictate) return compact ? voices : <p className="hint after">{t.notes.noDictation}</p>
  const speak = (how: 'append' | 'replace') => { if (!mine.current.size) wasEmpty.current = !hasText; mode.current = how; setMissed(false); void start() }
  const shown = note && !settled.has(note.id) ? note : null
  const insert = (n: Note) => (words: string) => {
    if (!mine.current.size) wasEmpty.current = !hasText
    mode.current = 'append'
    if (note) held.delete(note.id)
    inForms.add(n.id)
    onText(words, 'append')
    take({ ...n, text: '' })
  }
  return (
    <div ref={box} className={compact ? 'dictate-wrap compact' : 'dictate-wrap'}>
      {!live && shown?.state !== 'waiting' && (hasText ? (
        <div className="voice-choice">
          <button type="button" className="speak-go" disabled={busy || disabled} onClick={() => speak('append')}>{t.people.noteAppend}</button>
          <button type="button" className="quiet" disabled={busy || disabled} onClick={() => speak('replace')}>{t.people.noteReplace}</button>
        </div>
      ) : (
        <button type="button" className="speak-go" disabled={busy || disabled} onClick={() => speak('append')}>{t.about.dictate}</button>
      ))}
      {panel}
      {missed && !live && <p className="hint after" role="status">{t.notes.searchMissed}</p>}
      {shown && !live && <NoteItem t={t} note={shown} able={canDictate} fate={fateOf(home)} onChange={(n, old) => { inForms.delete(old.id); if (!n) settled.add(old.id); setNote(n); changed() }} />}
      {!live && waitingHere(place).map((n) => <NoteItem key={n.id} t={t} note={n} able={canDictate} loose onInsert={insert(n)} onChange={putLeft} />)}
      {!live && voices}
    </div>
  )
}
