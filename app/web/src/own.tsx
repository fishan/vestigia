import { useEffect, useState } from 'react'
import { api, ApiFailure, type About, type AboutLine, type User } from './api.ts'
import { PaperText, usePaper, versionOf } from './papers.tsx'
import { Form, Problem, useAction } from './parts.tsx'
import type { Language, Text } from './text.ts'
import { Confirm, useGuarded } from './ways.tsx'

// ---- About oneself

const KINDS: AboutLine['kind'][] = ['born', 'parents', 'grew', 'lived', 'family', 'studied', 'worked', 'served', 'languages', 'loves', 'travelled', 'proud', 'dream', 'other']

function Line({ t, line }: { t: Text; line: AboutLine }) {
  return <span><small>{t.about.kinds[line.kind]}{line.when && ` · ${line.when}`}</small><span className="said">{line.text}</span></span>
}
export const AboutLines = ({ t, items }: { t: Text; items: AboutLine[] }) => <ul className="list about-lines">{items.map((x, i) => <li key={i}><Line t={t} line={x} /></li>)}</ul>

/** The page is empty at first. Every line is chosen by the person, and any of them may have a time beside it. */
export function AboutPage({ t }: { t: Text }) {
  const [about, setAbout] = useState<About | null>(null)
  const [open, setOpen] = useState<{ at: number; line: AboutLine } | null>(null)
  const { busy, error, run } = useAction(t)
  useEffect(() => { run(async () => setAbout(await api<About>('GET', '/me/about'))) }, [])
  if (!about) return <Problem>{error}</Problem>
  const put = (change: Partial<About>) => run(async () => {
    const items = (change.items ?? about.items).toSorted((a, b) => KINDS.indexOf(a.kind) - KINDS.indexOf(b.kind))
    setAbout(await api<About>('PUT', '/me/about', { shown: change.shown ?? about.shown, items }))
    setOpen(null)
  })
  const { items } = about
  const editor = open && (
    <Form onSubmit={() => put({ items: open.at < items.length ? items.map((x, i) => (i === open.at ? open.line : x)) : [...items, open.line] })}>
      <h2>{t.about.kinds[open.line.kind]}</h2>
      <label>{t.about.text}<textarea name="text" required autoFocus maxLength={500} rows={2} value={open.line.text} placeholder={t.about.examples[open.line.kind]} onChange={(e) => setOpen({ ...open, line: { ...open.line, text: e.target.value } })} /></label>
      <label>{t.about.when}<input name="when" maxLength={60} value={open.line.when} placeholder={open.line.kind === 'parents' ? t.about.whenLived : t.about.whenExample} onChange={(e) => setOpen({ ...open, line: { ...open.line, when: e.target.value } })} /></label>
      <Problem>{error}</Problem>
      <p className="row"><button className="main" disabled={busy || !open.line.text.trim()}>{t.profile.save}</button><button type="button" className="link" onClick={() => setOpen(null)}>{t.confirm.cancel}</button></p>
    </Form>
  )
  return (
    <section>
      <h1>{t.about.title}</h1>
      <p className="lead">{t.about.lead}</p>
      <ul className="list about-lines">
        {items.map((x, i) => (open?.at === i ? <li key={i}><div className="panel fields">{editor}</div></li> : (
          <li key={i}>
            <Line t={t} line={x} />
            <span className="row tight">
              <button className="link" onClick={() => setOpen({ at: i, line: x })}>{t.assistant.fix}</button>
              <button className="link" disabled={busy} onClick={() => put({ items: items.filter((_, n) => n !== i) })}>{t.assistant.drop}</button>
            </span>
          </li>
        )))}
      </ul>
      {open?.at === items.length ? <div className="panel">{editor}</div> : !open && (
        <label>{t.about.add}
          <select name="kind" value="" onChange={(e) => setOpen({ at: items.length, line: { kind: e.target.value as AboutLine['kind'], text: '', when: '' } })}>
            <option value="" disabled>{t.about.choose}</option>
            {KINDS.map((k) => <option key={k} value={k}>{t.about.kinds[k]}</option>)}
          </select>
        </label>
      )}
      {!open && <Problem>{error}</Problem>}
      {items.length > 0 && (
        <label className="tick panel"><input type="checkbox" name="shown" checked={about.shown} disabled={busy} onChange={() => put({ shown: !about.shown })} />
          <span>{t.about.shown}<small>{about.shown ? t.about.shownYes : t.about.shownNo}</small></span>
        </label>
      )}
    </section>
  )
}

// ---- A story given to others

type Donated = { science: boolean; ai_training: boolean }
/** Two separate answers for every story. Both are "no" until the person says otherwise, and nothing depends on them. */
export function Donate({ t, language, memory }: { t: Text; language: Language; memory: string }) {
  const [given, setGiven] = useState<Donated | null>(null)
  const [asked, setAsked] = useState<keyof Donated | null>(null)
  const { busy, error, run } = useAction(t)
  const agreement = usePaper('agreement', language)
  useEffect(() => { api<Donated>('GET', `/memories/${memory}/donations`).then(setGiven, () => {}) }, [memory])
  if (!given) return null
  // The version is taken from the very text that is on the screen.
  const put = (what: keyof Donated) => run(async () => { setGiven(await api<Donated>('PUT', `/memories/${memory}/donations`, { ...given, [what]: !given[what], version: versionOf(agreement) })); setAsked(null) })
  // Taking a tick off needs no reading.
  const flip = (what: keyof Donated) => (given[what] ? put(what) : setAsked(asked === what ? null : what))
  return (
    <details className="donate" open={given.science || given.ai_training || undefined}>
      <summary>{t.donate.title}</summary>
      <p>{t.donate.lead}</p>
      <ul className="list">
        {(['science', 'ai_training'] as const).map((k) => (
          <li key={k}><label className="tick"><input type="checkbox" name={k} checked={given[k] || asked === k} disabled={busy} onChange={() => flip(k)} /><span>{t.donate[k]}<small>{t.donate.what[k]}</small></span></label></li>
        ))}
      </ul>
      {asked && (
        <div className="panel">
          <h3>{t.donate.terms} «{t.donate[asked]}»</h3>
          <ul>{t.donate.points.map((x) => <li key={x}>{x}</li>)}</ul>
          <div className="paper-text whole" tabIndex={0}><PaperText text={agreement} language={language} below={2} /></div>
          <p className="row"><button className="main" disabled={busy || !agreement} onClick={() => put(asked)}>{t.donate.agree}</button><button className="link" onClick={() => setAsked(null)}>{t.confirm.cancel}</button></p>
        </div>
      )}
      <Problem>{error}</Problem>
      {!asked && <p><a className="link" href="#/agreement">{t.donate.read}</a></p>}
    </details>
  )
}

// ---- Taking everything away

export function TakeAll({ t, user }: { t: Text; user: User }) {
  const [begun, setBegun] = useState(false)
  const { busy, error, run, pending, forget } = useGuarded(t)
  const take = () => run(async () => {
    setBegun(false)
    // Asked beforehand, because the browser would save a refusal as a file.
    const { confirmed_until } = await api<{ confirmed_until: string }>('GET', '/me')
    if (Date.parse(confirmed_until) < Date.now() + 30_000) throw new ApiFailure('confirmation_required')
    const link = document.createElement('a')
    link.href = '/api/v1/me/export'
    link.download = ''
    link.click()
    setBegun(true)
  })
  return (
    <section className="block">
      <h2>{t.takeAll.title}</h2>
      <p>{t.takeAll.lead}</p>
      {pending ? <Confirm t={t} user={user} onDone={() => run(pending.work)} onCancel={forget} onLost={() => {}} /> : <p><button className="quiet" disabled={busy} onClick={take}>{t.takeAll.button}</button></p>}
      {begun && <p role="status">{t.takeAll.begun}</p>}
      <Problem>{error}</Problem>
    </section>
  )
}
