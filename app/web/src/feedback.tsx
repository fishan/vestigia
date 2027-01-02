import { useCallback, useEffect, useState } from 'react'
import { api } from './api.ts'
import { BackButton } from './help.tsx'
import { Form, Problem, useAction } from './parts.tsx'
import type { Text } from './text.ts'
import { applyDictated, DictateButton, sendSpoken, useSpokenIn } from './notes.tsx'

type TesterNotice = { id: string; text: string; at: string }
type IdeaItem = { id: string; title: string; description: string; status: 'open' | 'working' | 'done'; votes: number; voted: boolean; at: string }

/** In-app messages sent by the developer to closed-beta testers (no emails). */
export function TesterNotices({ t, active }: { t: Text; active: boolean }) {
  const [items, setItems] = useState<TesterNotice[]>([])
  const { busy, run } = useAction(t)
  useEffect(() => {
    if (!active) { setItems([]); return }
    api<{ items: TesterNotice[] }>('GET', '/tester/notices').then((r) => setItems(r.items), () => {})
  }, [active])
  if (!items.length) return null
  const dismiss = (id: string) => run(async () => {
    await api('POST', `/tester/notices/${id}/dismiss`)
    setItems((cur) => cur.filter((x) => x.id !== id))
  })
  return (
    <>
      {items.map((n) => (
        <section key={n.id} className="page-block pastel pastel-sky tester-notice" role="status">
          <div>
            <small><b>{t.feedback.noticeTitle}</b></small>
            <p>{n.text}</p>
          </div>
          <button type="button" className="quiet" disabled={busy} onClick={() => dismiss(n.id)}>{t.feedback.noticeGotIt}</button>
        </section>
      ))}
    </>
  )
}

/**
 * While Vestigia is being developed, the developer also hears a dictated message. A voice can be recognised, so the person sees this
 * before sending and can send only the text.
 */
export function SendVoice({ t, form, on, onChange }: { t: Text; form: string; on: boolean; onChange: (on: boolean) => void }) {
  return useSpokenIn(form) && <label className="tick"><input type="checkbox" name="voice" checked={on} onChange={(e) => onChange(e.target.checked)} /><span>{t.feedback.withVoice}<small>{t.feedback.withVoiceHint}</small></span></label>
}

/** Feedback page: the message goes without the name of its author. */
export function FeedbackPage({ t, able, from }: { t: Text; able: boolean; from?: string }) {
  const [kind, setKind] = useState<'bug' | 'idea'>('bug')
  const [text, setText] = useState('')
  const [sent, setSent] = useState(false)
  const [voice, setVoice] = useState(true)
  const { busy, error, run } = useAction(t)
  const f = t.feedback

  const send = () => run(async () => {
    const device = window.matchMedia('(max-width: 48rem)').matches ? 'phone' : 'desktop'
    await sendSpoken('feedback', (notes) => api('POST', '/feedback', { kind, text: text.trim(), place: from || 'home', device, notes }), voice)
    setVoice(true)
    setText('')
    setSent(true)
  })

  if (sent) {
    return (
      <section className="card">
        <h1>{f.sentTitle}</h1>
        <p className="good" role="status">{f.sentLead}</p>
        <div className="big">
          <a className="main button" href="#/ideas">{f.toIdeas}</a>
          <button type="button" className="quiet" onClick={() => setSent(false)}>{f.more}</button>
        </div>
        <p className="links"><a className="link" href="#/">{t.home.first}</a></p>
      </section>
    )
  }

  return (
    <section className="card wide">
      <h1>{f.title}</h1>
      <p className="lead">{f.lead}</p>
      <div className="page-blocks">
        <section className="page-block pastel pastel-mint">
          <p style={{ margin: 0 }}>{f.anonymous}</p>
        </section>

        <section className="page-block pastel pastel-cream">
          <Form onSubmit={send}>
            <p className="sub-kicker" style={{ marginTop: 0 }}>{f.kindLabel}</p>
            <div className="role-grid" role="group" aria-label={f.kindLabel}>
              <button type="button" className={`role-btn${kind === 'bug' ? ' picked' : ''}`} aria-pressed={kind === 'bug'} onClick={() => setKind('bug')}>{f.bug}</button>
              <button type="button" className={`role-btn${kind === 'idea' ? ' picked' : ''}`} aria-pressed={kind === 'idea'} onClick={() => setKind('idea')}>{f.idea}</button>
            </div>
            <label>{f.textLabel}
              <textarea name="feedback" required minLength={5} maxLength={2000} rows={4} value={text} placeholder={f.textPlaceholder} onChange={(e) => setText(e.target.value)} />
            </label>
            <p className="hint after">{f.tips}</p>
            <DictateButton t={t} place="#/feedback|message" home="send:feedback:text" able={able} hasText={Boolean(text.trim())} disabled={busy} onText={(words, mode) => setText((cur) => applyDictated(cur, words, mode))} />
            <p className="hint after" style={{ marginBottom: '1rem' }}>{f.dictateHint}</p>
            <SendVoice t={t} form="feedback" on={voice} onChange={setVoice} />
            <Problem>{error}</Problem>
            <div className="big">
              <button className="main" disabled={busy || text.trim().length < 5}>{f.send}</button>
            </div>
          </Form>
        </section>
      </div>
      <p className="row links">
        <a className="link" href="#/tester">{f.howTo}</a>
        <a className="link" href="#/ideas">{f.toIdeas}</a>
        <a className="link" href="#/">{t.home.first}</a>
      </p>
    </section>
  )
}

/** Everything a tester needs to know, in one place: how to write a message that can be understood, and what becomes of it. */
export function TesterPage({ t }: { t: Text }) {
  const f = t.feedback
  const x = f.tester
  return (
    <section className="card wide tester-page">
      <div className="help"><div className="help-bar"><BackButton t={t} /></div></div>
      <h1>{x.title}</h1>
      <p className="lead">{x.lead}</p>
      <div className="page-blocks">
        <section className="page-block pastel pastel-cream">
          <h2>{x.how}</h2>
          <ol className="tester-steps">{x.steps.map(([name, words]) => <li key={name}><b>{name}.</b> {words}</li>)}</ol>
        </section>
        <section className="page-block pastel pastel-mint">
          <h2>{x.example}</h2>
          <b>{x.unclear}:</b>
          <p className="said">{x.unclearText}</p>
          <b>{x.clear}:</b>
          <p className="said">{x.clearText}</p>
        </section>
        <section className="page-block pastel pastel-coral">
          <h2>{x.first}</h2>
          <ul>{x.important.map((words) => <li key={words}>{words}</li>)}</ul>
          <p>{x.small}</p>
        </section>
        <section className="page-block pastel pastel-sky">
          <h2>{x.sees}</h2>
          <p>{f.anonymous}</p>
          <p>{x.noReply}</p>
        </section>
        <section className="page-block pastel pastel-lavender">
          <h2>{x.next}</h2>
          <p>{x.nextLead}</p>
          <p className="row"><a className="quiet button" href="#/ideas">{f.ideasBtn}</a></p>
        </section>
      </div>
      <div className="big later"><a className="main button" href="#/feedback/tester">{f.reportBtn}</a></div>
    </section>
  )
}

/** Curated improvement proposals page where testers vote with "I need this". */
export function IdeasPage({ t }: { t: Text }) {
  const [items, setItems] = useState<IdeaItem[] | null>(null)
  const { busy, error, run } = useAction(t)
  const f = t.feedback

  const load = useCallback(() => run(async () => setItems((await api<{ items: IdeaItem[] }>('GET', '/ideas')).items)), [])
  useEffect(() => { load() }, [load])

  const toggleVote = (id: string) => run(async () => {
    const r = await api<{ idea: IdeaItem }>('POST', `/ideas/${id}/vote`)
    setItems((cur) => cur?.map((x) => (x.id === id ? r.idea : x)) ?? null)
  })

  return (
    <section className="card wide">
      <h1>{f.ideasTitle}</h1>
      <p className="lead">{f.ideasLead}</p>
      <Problem>{error}</Problem>
      <div className="page-blocks">
        {items?.length === 0 && (
          <section className="page-block pastel pastel-sky">
            <p style={{ margin: 0 }}>{f.ideasEmpty}</p>
          </section>
        )}
        {items?.map((item) => (
          <section key={item.id} className={`page-block pastel ${item.status === 'done' ? 'pastel-mint' : item.status === 'working' ? 'pastel-cream' : 'pastel-sky'} idea-card`}>
            <div className="idea-head">
              <h2>{item.title}</h2>
              <span className={`idea-status st-${item.status}`}>{f.statuses[item.status]}</span>
            </div>
            {item.description && <p style={{ margin: 0 }}>{item.description}</p>}
            <p className="row" style={{ marginTop: '0.35rem', marginBottom: 0 }}>
              <button type="button" className="quiet vote-btn" aria-pressed={item.voted} disabled={busy} onClick={() => toggleVote(item.id)}>
                <span>{item.voted ? f.voted : f.vote}</span>
                <span className="vote-count">{item.votes}</span>
              </button>
            </p>
          </section>
        ))}
      </div>
      <p className="row links">
        <a className="quiet button" href="#/feedback/ideas">{f.reportBtn}</a>
        <a className="link" href="#/tester">{f.howTo}</a>
        <a className="link" href="#/">{t.home.first}</a>
      </p>
    </section>
  )
}
