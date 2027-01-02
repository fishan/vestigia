import { useEffect, useState } from 'react'
import { api, type Circle, type CirclePerson, type CircleReply, type Close, type User } from './api.ts'
import { Invite, useAssistant } from './assistant.tsx'
import { Warmth } from './memories.tsx'
import { FACES, Form, Problem, useAction } from './parts.tsx'
import { applyDictated, DictateButton, sendSpoken, settleDictated } from './notes.tsx'
import { AskAloud, useFresh } from './people.tsx'
import { SaidBy } from './said.tsx'
import { SpeechChoice } from './speech.tsx'
import { SpaceLeft } from './space.tsx'
import { useStories } from './stories.ts'
import { delayed, Live, useVoice } from './tell.tsx'
import type { Language, Text } from './text.ts'
import { AskVoice } from './voice.tsx'
import { finishAt } from './way.ts'
import { Recorded } from './words.tsx'

/** A family conversation: one subject, and everyone answers with their own voice when it suits them. */
type Row = { id: string; title: string; people: string[]; replies: number; fresh: number; asks: number }
const at = (id: string, part = '') => `#/circle/${id}${part && `/${part}`}`
const moment = (language: Language, when: string) => new Intl.DateTimeFormat(language, { dateStyle: 'long', timeStyle: 'short' }).format(new Date(when))
const namesOf = (people: CirclePerson[]) => people.map((p) => p.name).join(', ')
const Name = ({ t, person }: { t: Text; person: CirclePerson }) => <b>{person.me ? `${person.name} (${t.circle.you})` : person.name}</b>

const Rows = ({ t, rows }: { t: Text; rows: Row[] }) => (
  <ul className="list memories rows">
    {rows.map((c) => (
      <li key={c.id} className="pastel pastel-cream"><a className="go" href={at(c.id)}>
        <span>
          <b>{c.title}</b>
          <small>{[c.people.join(', '), `${t.circle.replies}: ${c.replies}`].filter(Boolean).join(' · ')}</small>
          {c.asks > 0 && <span className="new">{t.circle.asksYou}</span>}
          {c.asks === 0 && c.fresh > 0 && <span className="new">{t.circle.fresh}: {c.fresh}</span>}
        </span>
      </a></li>
    ))}
  </ul>
)

/** On other pages: only for those who have a conversation already (or only fresh/unanswered ones on Home). */
export function Circles({ t, freshOnly = false }: { t: Text; freshOnly?: boolean }) {
  const [all] = useFresh<{ items: Row[] }>('/circles', useStories().arrived)
  const rows = (all?.items ?? []).filter((c) => !freshOnly || c.fresh > 0 || c.asks > 0)
  return !rows.length ? null : (
    <section className="page-block">
      <h2>{t.circle.title}</h2>
      <Rows t={t} rows={rows.slice(0, 5)} />
      <p className="row"><a className="quiet button" href="#/circles">{t.circle.begin}</a></p>
    </section>
  )
}

export function CirclesPage({ t }: { t: Text }) {
  const [all] = useFresh<{ items: Row[] }>('/circles')
  const [close] = useFresh<{ items: Close[] }>('/people')
  const [title, setTitle] = useState('')
  const [people, setPeople] = useState<string[]>([])
  const { busy, error, run } = useAction(t)
  const begin = () => run(async () => { const { id } = await api<Circle>('POST', '/circles', { title, people }); settleDictated((home) => home.replace('circle:new:', `circle:${id}:`)); location.hash = at(id) })
  return (
    <section>
      <h1>{t.circle.title}</h1>
      <p className="lead">{t.circle.lead}</p>
      <div className="page-blocks">
        {Boolean(all?.items.length) && <section className="page-block"><h2>{t.circle.yours}</h2><Rows t={t} rows={all!.items} /></section>}
        <section className="page-block">
          <h2>{t.circle.begin}</h2>
          {close?.items.length === 0 ? <p>{t.circle.nobody} <a className="link" href="#/people">{t.people.invite}</a></p> : close && (
            <Form onSubmit={begin}>
              <div className="topic-parts">
                <div className="topic-part pastel pastel-cream">
                  <label>{t.circle.about}<input name="title" required minLength={2} maxLength={120} value={title} onChange={(e) => setTitle(e.target.value)} /></label>
                  <DictateButton t={t} place="title" home="circle:new:title" compact hasText={Boolean(title.trim())} onText={(w, m) => setTitle((prev) => applyDictated(prev, w, m).slice(0, 120))} />
                  <h3>{t.people.ideasTitle}</h3>
                  <p className="part-chips">{t.circle.ideas.map((x) => <button key={x} type="button" className={`part-chip${title === x ? ' active' : ''}`} aria-pressed={title === x} onClick={() => setTitle(x)}>{x}</button>)}</p>
                </div>
                <div className="topic-part pastel pastel-mint">
                  <h3>{t.circle.whom}</h3>
                  <ul className="list rows">
                    {close.items.map((p) => <li key={p.id}><label className="tick"><input type="checkbox" name={p.id} checked={people.includes(p.id)} onChange={() => setPeople(people.includes(p.id) ? people.filter((x) => x !== p.id) : [...people, p.id])} /><b>{p.name}</b></label></li>)}
                  </ul>
                  <p className="hint after">{t.circle.whomHint}</p>
                </div>
              </div>
              <Problem>{error}</Problem>
              <div className="big"><button className="speak-go" disabled={busy || title.trim().length < 2 || !people.length}>{t.circle.go}</button></div>
            </Form>
          )}
        </section>
      </div>
    </section>
  )
}

/** One voice. The colour belongs to the person, and the name stands above in large letters. */
function Reply({ t, language, circle, reply }: { t: Text; language: Language; circle: string; reply: CircleReply }) {
  const [told, setTold] = useState(reply.heard)
  const [thanks, setThanks] = useState(false)
  const { person, question } = reply
  const heard = () => { if (!told) { setTold(true); api('POST', `/memories/${reply.id}/heard`).catch(() => setTold(false)) } }
  return (
    <article className={`entry circle-reply tint-${person.tint}`}>
      <div className="entry-top">
        <p className="circle-name"><Name t={t} person={person} />{!told && <span className="new">{t.people.fresh}</span>}</p>
        <p className="circle-when">{moment(language, reply.at)}</p>
        {question && (
          <div className="circle-asked">
            <p className="q-who"><b>{question.from.name}</b> {t.people.asks}:</p>
            <p className="q-text">{question.text || t.people.spoken}</p>
            {question.voice && <AskVoice t={t} ask={question.id} ms={question.voice.duration_ms} />}
          </div>
        )}
        {reply.media.map((f, i) => (
          <div key={f.id} className={i ? 'circle-more' : undefined}>
            {!question && f.question && <p className="q-text">{f.question}</p>}
            <Recorded t={t} memory={reply.id} file={f} words={f.words} onKnown={person.me ? undefined : heard} />
          </div>
        ))}
        {person.me ? (
          <>
            {reply.heard_by.length > 0 && <p className="circle-heard">{t.circle.heardBy}: {reply.heard_by.map((p) => `${p.name}${p.sign ? ` ${FACES[p.sign]}` : ''}`).join(', ')}</p>}
            <p className="links"><a className="link" href={`#/memory/${reply.id}`}>{t.circle.toStory}</a></p>
          </>
        ) : thanks ? <Warmth t={t} memory={reply} name={person.name} /> : (
          <div className="entry-actions row">
            <button type="button" className="quiet" onClick={() => setThanks(true)}>{reply.sign ? `${FACES[reply.sign]} ${t.signs[reply.sign]}` : t.circle.thank}</button>
            <a className="quiet button" href={at(circle, `ask:${person.id}`)}>{t.circle.askThis}</a>
          </div>
        )}
      </div>
    </article>
  )
}

export function CirclePage({ t, language, id }: { t: Text; language: Language; id: string }) {
  const { stories, problem, arrived } = useStories()
  const [circle, setCircle] = useFresh<Circle>(`/circles/${id}`, arrived)
  const [missing, setMissing] = useState(false)
  const [dropping, setDropping] = useState<string | null>(null)
  const { busy, error, run } = useAction(t)
  useEffect(() => { api('GET', `/circles/${id}`).catch((e) => setMissing(e?.code === 'not_found')) }, [id])
  const back = <p className="links"><a className="link" href="#/circles">{t.circle.back}</a></p>
  if (missing) return <section className="card"><h1>{t.circle.gone}</h1>{back}</section>
  if (!circle) return null
  const waiting = stories.some((s) => s.circle === id)
  const alone = circle.people.length < 2
  const speak = alone ? null : <div className="big"><a className="speak-go button" href={at(id, 'tell')}>{t.circle.tell}</a><a className="quiet button" href={at(id, 'ask')}>{t.circle.ask}</a></div>
  return (
    <section className="wide">
      <p className="circle-kind">{t.circle.one}</p>
      <h1>{circle.title} <SaidBy t={t} beside={`circle:${id}`} field="title" /></h1>
      <p className="circle-people">{circle.people.map((p) => <span key={p.id} className={`pastel tint-${p.tint}`}>{p.me ? t.circle.meHere : p.name}</span>)}</p>
      {circle.items.length === 0 && <p>{alone ? t.circle.alone : <>{circle.mine ? t.circle.firstMine : <><b>{circle.begun_by.name}</b> {t.circle.invites}</>} {t.circle.rule}</>}</p>}
      <Problem>{error}</Problem>

      {circle.newcomers.map((p) => (
        <section key={p.id} className="panel ask">
          <p><b>{p.name}</b> {t.circle.cameLater}</p>
          <div className="big">
            <button className="main" disabled={busy} onClick={() => run(async () => setCircle(await api<Circle>('PUT', `/circles/${id}/newcomers/${p.id}`, { open: true })))}>{t.circle.openEarlier}</button>
            <button className="link" disabled={busy} onClick={() => run(async () => setCircle(await api<Circle>('PUT', `/circles/${id}/newcomers/${p.id}`, { open: false })))}>{t.circle.keepEarlier}</button>
          </div>
        </section>
      ))}

      {circle.items.length > 3 && speak}
      <div className="circle-feed">
        {circle.items.map((x) => x.kind === 'reply' ? <Reply key={x.id} t={t} language={language} circle={id} reply={x} /> : (
          <article key={x.id} className="entry unanswered">
            <div className="entry-top">
              <p className="q-who">{x.from.me ? t.people.youAsk : <><b>{x.from.name}</b> {t.people.asks} {x.to.me ? <b>{t.circle.youAsked}</b> : `· ${t.people.to}:`}</>}{!x.to.me && <> <b>{x.to.name}</b></>}</p>
              <p className="q-text">{x.text || t.people.spoken}</p>
              {x.voice && <AskVoice t={t} ask={x.id} ms={x.voice.duration_ms} big={x.to.me} />}
              {x.to.me && <div className="big"><a className="speak-go button" href={at(id, x.id)}>{t.circle.answer}</a></div>}
              {(x.from.me || x.to.me) && (dropping === x.id ? (
                <div className="confirm-inline q-drop-row">
                  <p><b>{t.people.dropQuestionConfirm}</b></p>
                  <p className="row">
                    <button type="button" className="danger" disabled={busy} onClick={() => run(async () => { await api('DELETE', `/asks/${x.id}`); setDropping(null); setCircle(await api<Circle>('GET', `/circles/${id}`)) })}>{t.people.dropQuestionYes}</button>
                    <button type="button" className="quiet" onClick={() => setDropping(null)}>{t.confirm.cancel}</button>
                  </p>
                </div>
              ) : (
                <p className="row q-drop-row"><button type="button" className="quiet drop-question-btn" disabled={busy} onClick={() => setDropping(x.id)}>{t.people.dropQuestion}</button></p>
              ))}
            </div>
          </article>
        ))}
        {waiting && <p className="panel" role="status">{problem ? delayed(t, problem) : t.tell.sending}</p>}
      </div>
      {speak}
      <div className="story-sections"><Settings t={t} circle={circle} onChange={setCircle} /></div>
      {back}
    </section>
  )
}

/** Who takes part, the name, and the way out. */
function Settings({ t, circle, onChange }: { t: Text; circle: Circle; onChange: (c: Circle) => void }) {
  const [close, setClose] = useState<Close[]>([])
  const [title, setTitle] = useState(circle.title)
  const [leaving, setLeaving] = useState(false)
  const [out, setOut] = useState<string | null>(null)
  const { busy, error, run } = useAction(t)
  useEffect(() => { if (circle.mine) api<{ items: Close[] }>('GET', '/people').then((r) => setClose(r.items), () => {}) }, [circle.mine])
  const others = close.filter((c) => !circle.people.some((p) => p.id === c.id))
  const me = circle.people.find((p) => p.me)!
  const change = (method: 'PUT' | 'DELETE', person: string) => run(async () => { onChange(await api<Circle>(method, `/circles/${circle.id}/people/${person}`)); setOut(null) })
  return (
    <>
      <section className="story-section">
        <h2>{t.circle.who}</h2>
        <ul className="list">
          {circle.people.map((p) => (
            <li key={p.id}>
              <span><Name t={t} person={p} />{p.id === circle.begun_by.id && <small>{t.circle.began}</small>}</span>
              {circle.mine && !p.me && (out === p.id
                ? <span className="confirm-inline"><b>{t.circle.removeAsk}</b><span className="row"><button className="danger" disabled={busy} onClick={() => change('DELETE', p.id)}>{t.circle.removeYes}</button><button className="quiet" onClick={() => setOut(null)}>{t.confirm.cancel}</button></span></span>
                : <button className="link" onClick={() => setOut(p.id)}>{t.circle.remove}</button>)}
            </li>
          ))}
        </ul>
        {circle.mine && others.length > 0 && <>
          <h3>{t.circle.invite}</h3>
          <p className="part-chips">{others.map((p) => <button key={p.id} type="button" className="part-chip" disabled={busy} onClick={() => change('PUT', p.id)}>+ {p.name}</button>)}</p>
          <p className="hint after">{t.circle.inviteHint}</p>
        </>}
        <Problem>{error}</Problem>
      </section>
      {circle.mine && (
        <section className="story-section">
          <Form onSubmit={() => run(async () => { const next = await api<Circle>('PATCH', `/circles/${circle.id}`, { title }); settleDictated(); onChange(next) })}>
            <label>{t.circle.about}<input name="title" required minLength={2} maxLength={120} value={title} onChange={(e) => setTitle(e.target.value)} /></label>
            <DictateButton t={t} place="title" home={`circle:${circle.id}:title`} compact hasText={Boolean(title.trim())} onText={(w, m) => setTitle((prev) => applyDictated(prev, w, m).slice(0, 120))} />
            <p className="row"><button className="main" disabled={busy || title.trim().length < 2 || title.trim() === circle.title}>{t.profile.save}</button></p>
          </Form>
        </section>
      )}
      <section className="story-section story-danger">
        <h2>{t.circle.leave}</h2>
        <p>{t.circle.leaveLead}</p>
        {leaving ? (
          <div className="confirm-inline"><p className="row">
            <button className="danger" disabled={busy} onClick={() => run(async () => { await api('DELETE', `/circles/${circle.id}/people/${me.id}`); finishAt('#/circles') })}>{t.circle.leaveYes}</button>
            <button className="quiet" onClick={() => setLeaving(false)}>{t.confirm.cancel}</button>
          </p></div>
        ) : <button className="quiet" onClick={() => setLeaving(true)}>{t.circle.leave}</button>}
      </section>
    </>
  )
}

/** `part`: "tell" for a reply, "ask" or "ask:person" for a question, or the id of the question that is being answered. */
export function CirclePart({ t, user, onUser, id, part }: { t: Text; user: User; onUser: (u: User) => void; id: string; part: string }) {
  const [circle, setCircle] = useState<Circle | null>(null)
  const { error, run } = useAction(t)
  // What is on the screen stays as it was when the person came here.
  useEffect(() => { run(async () => setCircle(await api<Circle>('GET', `/circles/${id}`))) }, [id])
  if (!circle) return error ? <section className="card"><h1>{t.circle.gone}</h1><p className="links"><a className="link" href="#/circles">{t.circle.back}</a></p></section> : null
  if (part.startsWith('ask')) return <Ask t={t} circle={circle} first={part.split(':')[1]} />
  return <Speak t={t} user={user} onUser={onUser} circle={circle} question={part === 'tell' ? null : part} />
}

function Ask({ t, circle, first }: { t: Text; circle: Circle; first?: string }) {
  // Only those who hear this person can be asked by them.
  const others = circle.hear
  const [to, setTo] = useState(others.find((p) => p.id === first)?.id ?? (others.length === 1 ? others[0]!.id : ''))
  const [text, setText] = useState('')
  const { busy, error, run } = useAction(t)
  const done = () => finishAt(at(circle.id))
  return (
    <section className="card tell-card">
      <h1>{t.people.askTitle}</h1>
      <p>{t.circle.one}: <b>«{circle.title}»</b></p>
      <div className="page-blocks">
        <section className="page-block pastel pastel-sky">
          <h2>{t.circle.askWhom}</h2>
          <p className="part-chips">{others.map((p) => <button key={p.id} type="button" className={`part-chip${to === p.id ? ' active' : ''}`} aria-pressed={to === p.id} onClick={() => setTo(p.id)}>{p.name}</button>)}</p>
          <p className="hint after" style={{ marginBottom: 0 }}>{t.circle.askHint}</p>
        </section>
        {to && (
          <>
            <section className="page-block pastel pastel-mint">
              <AskAloud key={to} t={t} to={to} path={`/circles/${circle.id}/asks/voice`} onSent={done} />
            </section>
            <section className="page-block pastel pastel-cream">
              <Form onSubmit={() => run(async () => { await sendSpoken('circle', (notes) => api('POST', `/circles/${circle.id}/asks`, { to, text, notes })); done() })}>
                <label>{t.people.orWrite}<textarea name="text" required minLength={3} maxLength={2000} rows={4} value={text} onChange={(e) => setText(e.target.value)} /></label>
                <DictateButton t={t} place="text" home="send:circle:text" hasText={Boolean(text.trim())} onText={(w, m) => setText((prev) => applyDictated(prev, w, m).slice(0, 2000))} />
                <Problem>{error}</Problem>
                <div className="big">
                  <button className={text.trim() ? 'main' : 'quiet'} disabled={busy || text.trim().length < 3}>{t.people.sendQuestion}</button>
                </div>
              </Form>
            </section>
          </>
        )}
      </div>
      <p className="links"><a className="link" href={at(circle.id)}>{t.circle.toCircle}</a></p>
    </section>
  )
}

function Speak({ t, user, onUser, circle, question }: { t: Text; user: User; onUser: (u: User) => void; circle: Circle; question: string | null }) {
  const [finished, setFinished] = useState<string | null>(null)
  const { arrived, problem: sending } = useStories()
  const memory = finished ? arrived[finished] : undefined
  const [helper] = useAssistant(memory?.id)
  const [agreed, setAgreed] = useState(false)
  const { recording, paused, problem, start, stop, pause, ...voice } = useVoice(t, user, 'audio', setFinished)
  const asked = question ? circle.items.find((x) => x.kind === 'question' && x.id === question && x.to.me) : undefined
  const ask = asked?.kind === 'question' ? asked : null
  const back = at(circle.id)
  const e = t.memories.entry
  if (question && !ask) return <section className="card"><h1>{t.people.noQuestion}</h1><p className="links"><a className="link" href={back}>{t.circle.toCircle}</a></p></section>

  const questionCard = ask ? (
    <section className="page-block pastel pastel-coral reply-card">
      <div className="entry-head">
        <span className="entry-tag">{e.askedYou}</span>
        <span className="entry-pill">{ask.voice ? e.askedByVoice : e.writtenAsText}</span>
      </div>
      <p className="q-who"><b>{ask.from.name}</b> {t.people.asks}:</p>
      <p className="reply-question">{ask.text || t.people.spoken}</p>
      {ask.voice && !recording && (
        <>
          {ask.text && <p className="q-voice-hint">{e.transcribedBy}</p>}
          <AskVoice t={t} ask={ask.id} ms={ask.voice.duration_ms} big />
        </>
      )}
    </section>
  ) : null

  if (finished) {
    return (
      <section className="card tell-card">
        <h1>{t.tell.thanks}</h1>
        <div className="page-blocks">
          <section className="page-block pastel pastel-mint">
            <Problem>{problem}</Problem>
            <p role="status" className={memory ? 'good' : ''}>{memory ? (memory.circle ? `${t.circle.hears}: ${namesOf(circle.hear)}.` : t.circle.onlyArchive) : sending ? delayed(t, sending) : t.tell.sending}</p>
            <div className="big"><a className="main button" href={back}>{t.circle.toCircle}</a></div>
          </section>
          {memory && helper?.available && !helper.asked_before && !agreed && (
            <section className="page-block pastel pastel-sky">
              <p>{t.circle.textLead}</p>
              <Invite t={t} memory={memory.id} onAnswer={() => setAgreed(true)} />
            </section>
          )}
        </div>
      </section>
    )
  }

  if (recording) {
    return (
      <section className="card tell-card">
        <div className="page-blocks">
          {questionCard}
          <section className="page-block pastel pastel-mint">
            <p className="hint after" style={{ marginBottom: '0.6rem' }}>{t.circle.hears}: <b>{namesOf(circle.hear)}</b></p>
            <Live t={t} recording={recording} paused={paused} kind="audio" />
            <Problem>{problem || voice.error}</Problem>
            <div className="big">
              <button className="main" disabled={voice.busy} onClick={stop}>{t.tell.finish}</button>
              <button className="quiet" onClick={pause}>{paused ? t.tell.resume : t.tell.pause}</button>
            </div>
          </section>
        </div>
      </section>
    )
  }

  return (
    <section className="card tell-card">
      <h1>{ask ? t.circle.answer : circle.title}</h1>
      <div className="page-blocks">
        {questionCard}
        <section className="page-block pastel pastel-sky tell-lang">
          <p>{t.circle.hears}: <b>{namesOf(circle.hear)}</b></p>
          <SpeechChoice t={t} user={user} onUser={onUser} />
        </section>
        <section className="page-block pastel pastel-mint">
          <div className="reply-notes">
            <p>{t.tell.lead}</p>
            <p className="hint after">{t.circle.yoursNote}</p>
          </div>
          <SpaceLeft t={t} />
          <Problem>{problem || voice.error}</Problem>
          <div className="big">
            <button className="speak-go" disabled={voice.busy} onClick={() => start({ question: ask?.id ?? null, circle: circle.id })}>{t.tell.start}</button>
            <a className="link" href={back}>{t.tell.back}</a>
          </div>
        </section>
      </div>
    </section>
  )
}
