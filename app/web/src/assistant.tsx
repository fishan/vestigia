import { useCallback, useEffect, useState } from 'react'
import { api, type Assistant, type Fact, type Memory } from './api.ts'
import { Form, Problem, useAction } from './parts.tsx'
import { applyDictated, DictateButton, settleDictated, useSought } from './notes.tsx'
import { SaidBy } from './said.tsx'
import type { Text } from './text.ts'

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
export function AssistantFacts({ t, state, memory, onChange }: { t: Text; state: Assistant; memory: string; onChange: (s: Assistant) => void }) {
  const [draft, setDraft] = useState<Draft[] | null>(null)
  const [open, setOpen] = useState('')
  const { busy, error, run } = useAction(t)
  const known: Draft[] = state.facts.map(({ id, kind, value, note }) => ({ id, key: id, kind, value, note }))
  const facts = draft ?? known
  const fresh = state.facts.some((f) => !f.confirmed_by_author)
  const beside = `memory:${memory}`
  const edit = (key: string, change: Partial<Draft>) => setDraft(facts.map((f) => (f.key === key ? { ...f, ...change } : f)))
  const add = (kind: Draft['kind']) => { const key = crypto.randomUUID(); setDraft([...facts, { key, kind, value: '', note: '' }]); setOpen(key) }
  useSought('fact', ([id, kind]) => { if (id === 'new') add(kind as Draft['kind']); else if (facts.some((f) => f.key === id)) setOpen(id!) })
  const save = () => run(async () => {
    const next = await api<Assistant>('POST', `/memories/${memory}/confirm`, { facts: facts.filter((f) => f.value.trim()).map(({ id, kind, value, note }) => ({ ...(id ? { id } : {}), kind, value, note })) })
    // What was added now has got its id, and the voice needs it.
    const idOf = (key: string) => { const mine = facts.find((f) => f.key === key); return next.facts.find((f) => f.kind === mine?.kind && f.value === mine.value.trim() && f.note === mine.note.trim() && !known.some((k) => k.id === f.id))?.id ?? key }
    settleDictated((home) => home.replace(/:fact\.new-([\w-]+)\./, (_, key: string) => `:fact.${idOf(key)}.`), (home) => home.includes(':fact.'))
    onChange(next)
    setDraft(null)
    setOpen('')
  })
  if (!facts.length && !draft) return null
  return (
    <div className="section-sub facts">
      <h3>{fresh ? t.assistant.rightTitle : t.assistant.known}</h3>
      {fresh && <p>{t.assistant.rightLead}</p>}
      <Form onSubmit={save}>
        {KINDS.map((kind) => {
          const some = facts.filter((f) => f.kind === kind)
          if (!some.length && !draft) return null
          return (
            <div key={kind}>
              <h4>{t.assistant.kinds[kind]}</h4>
              <ul className="list">
                {some.map((f) => (
                  <li key={f.key}>
                    {open === f.key ? (
                      <div className="fields">
                        <label>{t.assistant.fields[kind]}<input maxLength={120} autoFocus value={f.value} onChange={(e) => edit(f.key, { value: e.target.value })} /></label>
                        <DictateButton t={t} place={`fact.${f.id ?? `new.${kind}`}.value`} home={`${beside}:fact.${f.id ?? `new-${f.key}`}.value`} stays compact hasText={Boolean(f.value.trim())} onText={(w, m) => edit(f.key, { value: applyDictated(f.value, w, m).slice(0, 120) })} />
                        {kind === 'person' && (
                          <>
                            <label>{t.assistant.relation}<input maxLength={80} value={f.note} placeholder={t.assistant.relationExample} onChange={(e) => edit(f.key, { note: e.target.value })} /></label>
                            <DictateButton t={t} place={`fact.${f.id ?? `new.${kind}`}.relation`} home={`${beside}:fact.${f.id ?? `new-${f.key}`}.relation`} stays compact hasText={Boolean(f.note.trim())} onText={(w, m) => edit(f.key, { note: applyDictated(f.note, w, m).slice(0, 80) })} />
                          </>
                        )}
                      </div>
                    ) : <span><b>{f.value}{f.id && <> <SaidBy t={t} beside={beside} field={`fact.${f.id}.value`} /></>}</b>{f.note && <small>{f.note}{f.id && <> <SaidBy t={t} beside={beside} field={`fact.${f.id}.relation`} /></>}</small>}</span>}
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
    </div>
  )
}

/** On the story page: keeps transcription and the "Continue" block, without pushing AI questions or "thinking" onto the story. */
export function AssistantPart({ t, memory, state, setState, onName }: { t: Text; memory: Memory; state: Assistant | null; setState: (s: Assistant) => void; onName: (title: string) => void }) {
  const { busy, error, run } = useAction(t)
  const send = useCallback((work: () => Promise<Assistant>) => run(async () => setState(await work())), [run, setState])
  return (
    <>
      {state?.available && !state.asked_before && (
        <div className="entry-wrap"><Invite t={t} memory={memory.id} onAnswer={setState} /></div>
      )}
      {state?.state === 'listening' && (
        <div className="entry-wrap">
          <p className="panel" role="status">{t.assistant.listening}<span className="dots" aria-hidden="true"><i /><i /><i /></span></p>
        </div>
      )}
      {state?.state === 'failed' && (
        <div className="entry-wrap">
          <div className="panel"><p>{t.assistant.failed}</p><button type="button" className="provider" disabled={busy} onClick={() => send(() => consent(memory.id, true))}>{t.assistant.retry}</button></div>
        </div>
      )}
      <Problem>{error}</Problem>
      {state && !memory.title && state.title && (
        <div className="entry-wrap">
          <div className="panel"><p>{t.assistant.name}</p><button type="button" className="provider" onClick={() => onName(state.title)}>{state.title}</button></div>
        </div>
      )}

      <div className="entry-wrap">
        <section className="page-block">
          <h2>{t.memories.continueTitle}</h2>
          <div className="sub-grid">
            <div className="sub-card pastel pastel-cream">
              <h3>{t.assistant.more}</h3>
              <p>{t.memories.addMoreLead}</p>
              <div className="sub-actions">
                <a className="choice-btn voice" href={`#/answer/${memory.id}`}>{t.assistant.more}</a>
              </div>
            </div>
            <div className="sub-card pastel pastel-sky">
              <h3>{t.talk.aboutStory}</h3>
              <p>{t.memories.talkMoreLead}</p>
              <div className="sub-actions">
                <a className="choice-btn talk" href={`#/talk/${memory.id}`}>{t.memories.talkGo}</a>
              </div>
            </div>
          </div>
          {state?.available && state.asked_before && (
            <p className="links">
              {state.allowed
                ? <button type="button" className="link" disabled={busy} onClick={() => send(() => consent(memory.id, false))}>{t.assistant.stop}</button>
                : <button type="button" className="link" disabled={busy} onClick={() => send(() => consent(memory.id, true))}>{t.assistant.call}</button>}
            </p>
          )}
        </section>
      </div>
    </>
  )
}
