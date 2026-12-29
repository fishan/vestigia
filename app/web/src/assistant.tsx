import { useCallback, useEffect, useState } from 'react'
import { api, type Assistant, type Fact, type Memory } from './api.ts'
import { Form, Problem, useAction } from './parts.tsx'
import type { Text } from './text.ts'
import { Player, Voice } from './voice.tsx'
import { clock } from './tell.tsx'

/** What the assistant is doing with one story. While it works, the page looks every few seconds; `news` asks to look now. */
export function useAssistant(memory: string | undefined, news: unknown = null, pace = 2500) {
  const [state, setState] = useState<Assistant | null>(null)
  const [turn, setTurn] = useState(0)
  useEffect(() => {
    if (!memory) return
    let current = true
    api<Assistant>('GET', `/memories/${memory}/assistant`).then((s) => { if (current) setState(s) }, () => { if (current) setTimeout(() => current && setTurn((n) => n + 1), 5000) })
    return () => { current = false }
  }, [memory, turn, news])
  const working = state?.state === 'listening' || state?.state === 'thinking'
  useEffect(() => {
    if (!working) return
    const timer = setTimeout(() => setTurn((n) => n + 1), pace)
    return () => clearTimeout(timer)
  }, [working, state])
  return [state, setState] as const
}

const consent = (memory: string, assistant: boolean, remember = false) => api<Assistant>('PUT', `/memories/${memory}/consents`, { assistant, remember })

/** Asked once for a story, and never again after "always" or "never". */
export function Invite({ t, memory, onAnswer }: { t: Text; memory: string; onAnswer: (state: Assistant) => void | Promise<void> }) {
  const { busy, error, run } = useAction(t)
  const answer = (yes: boolean, always = false) => run(async () => onAnswer(await consent(memory, yes, always)))
  return (
    <section className="panel">
      <h2>{t.assistant.inviteTitle}</h2>
      <p>{t.assistant.invite}</p>
      <div className="big">
        <button className="main" disabled={busy} onClick={() => answer(true)}>{t.assistant.yes}</button>
        <button className="provider" disabled={busy} onClick={() => answer(true, true)}>{t.assistant.always}</button>
        <button className="link" disabled={busy} onClick={() => answer(false)}>{t.assistant.no}</button>
      </div>
      <Problem>{error}</Problem>
    </section>
  )
}

const KINDS = ['person', 'place', 'date'] as const
type Draft = Pick<Fact, 'kind' | 'value' | 'note'> & { id?: string; key: string }

/** The person sees what was understood and corrects it. Until then these are only guesses of a program. */
function Facts({ t, state, memory, onChange }: { t: Text; state: Assistant; memory: string; onChange: (s: Assistant) => void }) {
  const [draft, setDraft] = useState<Draft[] | null>(null)
  const [open, setOpen] = useState('')
  const { busy, error, run } = useAction(t)
  const known: Draft[] = state.facts.map(({ id, kind, value, note }) => ({ id, key: id, kind, value, note }))
  const facts = draft ?? known
  const fresh = state.facts.some((f) => !f.confirmed_by_author)
  if (!facts.length && !draft) return null
  const edit = (key: string, change: Partial<Draft>) => setDraft(facts.map((f) => (f.key === key ? { ...f, ...change } : f)))
  const add = (kind: Draft['kind']) => { const key = crypto.randomUUID(); setDraft([...facts, { key, kind, value: '', note: '' }]); setOpen(key) }
  const save = () => run(async () => {
    onChange(await api<Assistant>('POST', `/memories/${memory}/confirm`, { facts: facts.filter((f) => f.value.trim()).map(({ id, kind, value, note }) => ({ ...(id ? { id } : {}), kind, value, note })) }))
    setDraft(null)
    setOpen('')
  })
  return (
    <section className="facts">
      <h2>{fresh ? t.assistant.rightTitle : t.assistant.known}</h2>
      {fresh && <p>{t.assistant.rightLead}</p>}
      <Form onSubmit={save}>
        {KINDS.map((kind) => {
          const some = facts.filter((f) => f.kind === kind)
          if (!some.length && !draft) return null
          return (
            <div key={kind}>
              <h3>{t.assistant.kinds[kind]}</h3>
              <ul className="list">
                {some.map((f) => (
                  <li key={f.key}>
                    {open === f.key ? (
                      <div className="fields">
                        <label>{t.assistant.fields[kind]}<input maxLength={120} autoFocus value={f.value} onChange={(e) => edit(f.key, { value: e.target.value })} /></label>
                        {kind === 'person' && <label>{t.assistant.relation}<input maxLength={80} value={f.note} placeholder={t.assistant.relationExample} onChange={(e) => edit(f.key, { note: e.target.value })} /></label>}
                      </div>
                    ) : <span><b>{f.value}</b>{f.note && <small>{f.note}</small>}</span>}
                    <span className="row tight">
                      {open !== f.key && <button type="button" className="link" onClick={() => setOpen(f.key)}>{t.assistant.fix}</button>}
                      <button type="button" className="link" onClick={() => setDraft(facts.filter((x) => x.key !== f.key))}>{t.assistant.drop}</button>
                    </span>
                  </li>
                ))}
              </ul>
              {draft && <button type="button" className="link" onClick={() => add(kind)}>{t.assistant.add[kind]}</button>}
            </div>
          )
        })}
        <Problem>{error}</Problem>
        {(fresh || draft) && <p className="row after-list"><button className="main" disabled={busy}>{draft ? t.profile.save : t.assistant.right}</button></p>}
        {!draft && <button type="button" className="link" onClick={() => setDraft(known)}>{t.assistant.addMore}</button>}
      </Form>
    </section>
  )
}

function Words({ t, state, memory, files, onChange }: { t: Text; state: Assistant; memory: string; files: Memory['media']; onChange: (s: Assistant) => void }) {
  const [draft, setDraft] = useState<{ media: string; version: number; texts: string[] } | null>(null)
  const [from, setFrom] = useState<{ media: string; ms: number } | null>(null)
  const { busy, error, run } = useAction(t)
  if (!state.transcript.length) return null
  const save = () => run(async () => {
    onChange(await api<Assistant>('PUT', `/memories/${memory}/transcript`, { media_id: draft!.media, version: draft!.version, texts: draft!.texts }))
    setDraft(null)
  })
  return (
    <details>
      <summary>{t.assistant.words}</summary>
      <p className="hint after">{t.assistant.wordsHint}</p>
      {state.transcript.map((part) => {
        const file = files.find((f) => f.id === part.media_id)
        const question = file?.question
        const mine = draft?.media === part.media_id ? draft : null
        return (
          <div key={part.media_id} className="words">
            {question && <h3>{question}</h3>}
            {file?.kind === 'audio' && (from?.media === file.id
              ? <div className="beside"><Player t={t} memory={memory} file={file} at={from} /></div>
              : <Voice t={t} ms={file.duration_ms}><Player t={t} memory={memory} file={file} autoPlay /></Voice>)}
            {!part.segments.length && <p>{t.assistant.noWords}</p>}
            {mine ? (
              <Form onSubmit={save}>
                {mine.texts.map((text, i) => (
                  <textarea key={i} aria-label={`${t.assistant.passage} ${i + 1}`} maxLength={5000} rows={Math.ceil(text.length / 36) + 1} value={text}
                    onChange={(e) => setDraft({ ...mine, texts: mine.texts.map((x, n) => (n === i ? e.target.value : x)) })} />
                ))}
                <Problem>{error}</Problem>
                <p className="row"><button className="main" disabled={busy}>{t.profile.save}</button><button type="button" className="link" onClick={() => setDraft(null)}>{t.confirm.cancel}</button></p>
              </Form>
            ) : (
              <>
                {part.segments.map((s, i) => s.text && (
                  <p key={i}>{file?.kind === 'audio' && part.segments.length > 1 && <button type="button" className="link moment" aria-label={`${t.listening.from} ${clock(s.start_ms)}`} onClick={() => setFrom({ media: file.id, ms: s.start_ms })}>▶ {clock(s.start_ms)}</button>}{s.text}</p>
                ))}
                {part.segments.length > 0 && !draft && <button className="link" onClick={() => setDraft({ media: part.media_id, version: part.version, texts: part.segments.map((s) => s.text) })}>{t.assistant.fixWords}</button>}
              </>
            )}
          </div>
        )
      })}
    </details>
  )
}

/** Everything the assistant shows on the page of a story. `onName` offers the title it has thought of. */
export function AssistantPart({ t, memory, news, onName }: { t: Text; memory: Memory; news: unknown; onName: (title: string) => void }) {
  const [state, setState] = useAssistant(memory.id, news)
  const { busy, error, run } = useAction(t)
  const send = useCallback((work: () => Promise<Assistant>) => run(async () => setState(await work())), [run, setState])
  if (!state) return null
  const skip = (enough: boolean) => send(() => api<Assistant>('POST', `/memories/${memory.id}/assistant/skip`, { question_id: state.question!.id, enough }))
  return (
    <>
      {state.available && !state.asked_before && <Invite t={t} memory={memory.id} onAnswer={setState} />}
      {state.question ? (
        <section className="panel ask">
          <p className="question">{state.question.text}</p>
          <div className="big">
            <a className="main button" href={`#/${state.talk ? 'talk' : 'answer'}/${memory.id}`}>{t.assistant.answer}</a>
          </div>
          <p className="row links">
            <button className="link" disabled={busy} onClick={() => skip(false)}>{t.assistant.other}</button>
            <button className="link" disabled={busy} onClick={() => skip(true)}>{t.assistant.enough}</button>
          </p>
        </section>
      ) : state.state === 'listening' || state.state === 'thinking' ? <p className="panel" role="status">{t.assistant[state.state]}</p> : null}
      {state.state === 'failed' && (
        <div className="panel"><p>{t.assistant.failed}</p><button className="provider" disabled={busy} onClick={() => send(() => consent(memory.id, true))}>{t.assistant.retry}</button></div>
      )}
      <Problem>{error}</Problem>
      {!memory.title && state.title && (
        <div className="panel"><p>{t.assistant.name}</p><button className="provider" onClick={() => onName(state.title)}>{state.title}</button></div>
      )}
      <Facts t={t} state={state} memory={memory.id} onChange={setState} />
      <Words t={t} state={state} memory={memory.id} files={memory.media} onChange={setState} />
      <p className="row links">
        <a className="link" href={`#/answer/${memory.id}`}>{t.assistant.more}</a>
        {state.available && state.asked_before && (state.allowed
          ? <button className="link" disabled={busy} onClick={() => send(() => consent(memory.id, false))}>{t.assistant.stop}</button>
          : <button className="link" disabled={busy} onClick={() => send(() => consent(memory.id, true))}>{t.assistant.call}</button>)}
      </p>
    </>
  )
}
