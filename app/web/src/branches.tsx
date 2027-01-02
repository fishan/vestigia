import { useEffect, useRef, useState, type ReactNode } from 'react'
import { api, type Also, type Linked, type Memory, type User } from './api.ts'
import { Help } from './help.tsx'
import { day, nameOf } from './memories.tsx'
import { applyDictated, DictateButton } from './notes.tsx'
import { Problem, useAction } from './parts.tsx'
import { placeStory, storyIsThere } from './stories.ts'
import { Live, NameStory, useVoice } from './tell.tsx'
import { search, type Item } from './shelf.tsx'
import type { Language, Text } from './text.ts'
import { replacePage } from './way.ts'
import { Confirm, useGuarded } from './ways.tsx'

/**
 * A story is a line of small conversations, and one conversation may be in several stories. Here are the ways between them
 * and the beginning of a new one.
 */
type Kind = 'branch' | 'root' | 'common'
const kindOf = (x: Also, first: boolean): Kind => (x.starts ? 'branch' : first ? 'root' : 'common')

/** A recording that is in another story too stands in a frame of its own, with the name of that story over it. */
export function AsStory({ t, media, first, children }: { t: Text; media: Memory['media'][number]; first: boolean; children: ReactNode }) {
  const also = media.also ?? []
  if (!also.length) return children
  return (
    <div className="as-story">
      {also.map((x) => { const kind = kindOf(x, first); return (
        <div key={x.id} className="as-story-name">
          <p className="entry-tag">{t.branches.under[kind]}</p>
          <h3><a href={`#/memory/${x.id}`}>{nameOf(t, x)}</a></h3>
          {kind !== 'root' && x.description && <p>{x.description}</p>}
        </div>
      ) })}
      {children}
    </div>
  )
}

/** Beside the button with the words, for everyone: the way to the other story. If there are several, their names lead there. */
export const OpenOther = ({ t, media }: { t: Text; media: Memory['media'][number] }) =>
  media.also?.length === 1 && <a className="quiet button" href={`#/memory/${media.also[0]!.id}`}>{t.branches.open}</a>

/** For the author: a recording that only shares its place with another story may leave this one. It stays there. */
export function TakeOut({ t, memory, media, onChange }: { t: Text; memory: Memory; media: Memory['media'][number]; onChange: (m: Memory) => void }) {
  const [asking, setAsking] = useState(false)
  const { busy, error, run } = useAction(t)
  const b = t.branches
  if (!media.also?.length || media.id === memory.media[0]?.id || media.also.some((x) => x.starts)) return null
  return asking ? (
    <div className="confirm-inline">
      <p><b>{b.outConfirm} {media.also.map((x) => `«${nameOf(t, x)}»`).join(', ')}.</b></p>
      <p className="row">
        <button type="button" className="main" disabled={busy} onClick={() => run(async () => onChange((await api<{ memory: Memory }>('DELETE', `/memories/${memory.id}/media/${media.id}`, {})).memory))}>{b.outYes}</button>
        <button type="button" className="quiet" disabled={busy} onClick={() => setAsking(false)}>{t.confirm.cancel}</button>
      </p>
      <Problem>{error}</Problem>
    </div>
  ) : <button type="button" className="quiet" onClick={() => setAsking(true)}>{b.out}</button>
}

/**
 * For the author, beside the button with the words. It only opens a page: a story is made by what the person does there.
 * The first recording is the beginning of this very story, and one that already begins another needs no second.
 */
export const BeginBranch = ({ t, memory, media }: { t: Text; memory: Memory; media: Memory['media'][number] }) =>
  media.id !== memory.media[0]?.id && !media.also?.some((x) => x.starts) && <a className="quiet button" href={`#/memory/${memory.id}/${media.id}`}>{t.branches.make}</a>

/** Under all recordings of a story: another one, told from the beginning and linked with this. */
export const TellAnother = ({ t, memory }: { t: Text; memory: Memory }) => (
  <section className="page-block tell-another">
    <p>{t.branches.anotherLead}</p>
    <div className="big"><a className="speak-go button" href={`#/tell/audio/${memory.id}`}>{t.branches.another}</a></div>
  </section>
)

/** A question about a story may be answered in it, or with a story of its own that begins with the answer. Any other answer is a new story anyway. */
export const AnswerWays = ({ t, ask }: { t: Text; ask: { id: string; about: { id: string } | null } }) => (
  <div className={ask.about ? 'side-by-side entry-actions' : 'big entry-actions'}>
    <a className="speak-go button" href={`#/reply/${ask.id}`}>{t.assistant.answer}</a>
    {ask.about && <a className="speak-go button" href={`#/reply/${ask.id}/new`}>{t.branches.answerNew}</a>}
  </div>
)

const relatedTo = (memory: Memory) => {
  const all = new Map<string, Also & { kind: Kind }>()
  memory.media.forEach((f, i) => f.also?.forEach((x) => { const kind = kindOf(x, i === 0); if (!all.has(x.id) || kind !== 'common') all.set(x.id, { ...x, kind }) }))
  return [...all.values()]
}

/** All stories that share a conversation with this one, and those the author has linked with it. Only the author gets `onChange`. */
export function Related({ t, language, memory, onChange }: { t: Text; language: Language; memory: Memory; onChange?: (linked: Linked[]) => void }) {
  const b = t.branches
  const shared = relatedTo(memory)
  const linked = (memory.linked ?? []).filter((x) => !shared.some((y) => y.id === x.id))
  const [choosing, setChoosing] = useState(false)
  const [done, setDone] = useState('')
  const { busy, error, run } = useAction(t)
  const change = (method: 'PUT' | 'DELETE', other: Pick<Linked, 'id' | 'title'>) => run(async () => {
    setDone('')
    onChange!((await api<{ memory: Memory }>(method, `/memories/${memory.id}/links/${other.id}`, {})).memory.linked ?? [])
    setChoosing(false)
    setDone(`${method === 'PUT' ? b.linkedNow : b.unlinkedNow} «${nameOf(t, other)}».`)
  })
  if (!onChange && !shared.length && !linked.length) return null
  return (
    <section className="page-block related">
      <h2>{b.title}</h2>
      {onChange && !shared.length && !linked.length && <p>{b.linkLead}</p>}
      <ul className="list">
        {shared.map((x) => <li key={x.id}><a href={`#/memory/${x.id}`}><b>{nameOf(t, x)}</b><small>{b.kinds[x.kind]} · {day(language, x.recorded_at)}</small></a></li>)}
        {linked.map((x) => (
          <li key={x.id}>
            <a href={`#/memory/${x.id}`}><b>{nameOf(t, x)}</b><small>{b.kinds.linked} · {day(language, x.recorded_at)}</small></a>
            {onChange && <button type="button" className="quiet small-btn" disabled={busy} onClick={() => change('DELETE', x)}>{b.unlink}</button>}
          </li>
        ))}
      </ul>
      {done && <p className="good" role="status">{done}</p>}
      <Problem>{error}</Problem>
      {onChange && (choosing
        ? <PickStory t={t} language={language} title={b.pick} button={b.linkThis} without={[memory.id, ...shared.map((x) => x.id), ...linked.map((x) => x.id)]} busy={busy} onPick={(x) => change('PUT', x)} onClose={() => setChoosing(false)} />
        : <p className="row"><button type="button" className="quiet" onClick={() => { setDone(''); setChoosing(true) }}>{b.link}</button></p>)}
    </section>
  )
}

/** The author's own stories to choose from. The search looks through everything that was said in them too. */
function PickStory({ t, language, title, button, without, busy, onPick, onClose }: { t: Text; language: Language; title: string; button: string; without: string[]; busy: boolean; onPick: (x: Item) => void; onClose: () => void }) {
  const b = t.branches
  const [look, setLook] = useState('')
  const [found, setFound] = useState<{ items: Item[]; next: number | null; look: string } | null>(null)
  const { busy: looking, error, run } = useAction(t)
  const latest = useRef(0)
  const text = look.trim()
  useEffect(() => {
    // Only the answer to the last question is shown.
    const mine = ++latest.current
    const timer = setTimeout(() => run(async () => {
      const r = await search({ text, limit: 50 })
      if (latest.current === mine) setFound({ ...r, look: text })
    }), found ? 350 : 0)
    return () => clearTimeout(timer)
  }, [text])
  const more = () => run(async () => {
    const mine = latest.current
    const r = await search({ text: found!.look, limit: 50, skip: found!.next })
    if (latest.current === mine) setFound((cur) => ({ ...r, look: cur!.look, items: [...cur!.items, ...r.items.filter((x) => !cur!.items.some((y) => y.id === x.id))] }))
  })
  const list = found?.items.filter((x) => !without.includes(x.id)) ?? []
  const none = found && !list.length && found.next === null
  return (
    <div className="topic-part pastel pastel-sky pick-story">
      <h3>{title}</h3>
      {!(none && !found.look) && <>
        <label>{t.quick.findStory}<input type="search" maxLength={100} value={look} placeholder={t.shelf.example} onChange={(e) => setLook(e.target.value)} /></label>
        <DictateButton t={t} place="link.search" compact hasText={Boolean(text)} onText={(w, m) => setLook((cur) => applyDictated(cur, w, m).slice(0, 100))} />
      </>}
      <Problem>{error}</Problem>
      {none && <p role="status">{found.look ? t.shelf.nothing : b.noOthers}</p>}
      <ul className="list memories rows quick-pick-list">
        {list.map((x) => (
          <li key={x.id} className="story-row pastel pastel-cream">
            <span className="quick-pick-info"><b>{nameOf(t, x)}</b><small>{day(language, x.recorded_at)}</small>{x.found && <small>«{x.found}»</small>}</span>
            <button type="button" className="quiet small-btn" disabled={busy} onClick={() => onPick(x)}>{button}</button>
          </li>
        ))}
      </ul>
      {found && found.next !== null && <p className="row"><button type="button" className="quiet" disabled={looking} onClick={more}>{t.log.more}</button></p>}
      <p className="links"><button type="button" className="link" onClick={onClose}>{t.confirm.cancel}</button></p>
    </div>
  )
}

/** After the last word of a story: what has grown out of it. */
export function GoOnListening({ t, memory }: { t: Text; memory: Memory }) {
  const list = relatedTo(memory).filter((x) => x.kind === 'branch')
  return list.length > 0 && <div className="forks"><p>{t.branches.goOn}</p>{list.map((x) => <a key={x.id} className="quiet button" href={`#/memory/${x.id}`}>{nameOf(t, x)}</a>)}</div>
}

/** What is said before a story is deleted: a conversation that is in another story stays there. */
export function StaysIn({ t, memory }: { t: Text; memory: Memory }) {
  const list = relatedTo(memory)
  return list.length > 0 && <p>{t.branches.stays} {list.map((x) => `«${nameOf(t, x)}»`).join(', ')}.</p>
}

/** The other choice: the recording takes its place at the end of a story that is already there. Who will hear it is said before, not after. */
function IntoReady({ t, user, language, memory, media }: { t: Text; user: User; language: Language; memory: Memory; media: Memory['media'][number] }) {
  const b = t.branches
  const [step, setStep] = useState<'idle' | 'pick' | Item>('idle')
  const { busy, error, run, pending, forget } = useGuarded(t)
  // Who will hear and read it there is asked from the server at this moment.
  const [seen, setSeen] = useState<{ people: string[]; agents: string[]; links: number; withdrawn: boolean } | null>(null)
  const at = (to: string) => `/memories/${memory.id}/media/${media.id}/stories/${to}`
  const choose = (x: Item) => run(async () => { setSeen(await api('GET', at(x.id))); setStep(x) })
  return (
    <section className="page-block into-ready">
      <h2>{b.readyTitle}</h2>
      {step === 'idle' ? <><p>{b.readyLead}</p><p className="row"><button type="button" className="quiet" onClick={() => setStep('pick')}>{b.readyPick}</button></p></>
        : step === 'pick' ? <PickStory t={t} language={language} title={b.readyWhich} button={b.readyThis} without={[memory.id, ...(media.also ?? []).map((x) => x.id)]} busy={busy} onPick={choose} onClose={() => setStep('idle')} />
        : (
          <div className="confirm-inline">
            <p><b>{b.readyConfirm} «{nameOf(t, step)}».</b></p>
            {Boolean(seen?.people.length) && <p>{media.question ? b.readyHeardAsked : b.readyHeard} <b>{seen!.people.join(', ')}</b>.</p>}
            {Boolean(seen?.agents.length) && <p>{b.readyRead} <b>{seen!.agents.join(', ')}</b>.</p>}
            {Boolean(seen?.links) && <p>{b.readyLinks}</p>}
            {seen?.withdrawn && <p>{b.readyWithdrawn}</p>}
            <p className="row">
              <button type="button" className="main" disabled={busy} onClick={() => run(async () => { await api('PUT', at(step.id), {}); replacePage(`#/memory/${step.id}`) })}>{b.readyYes}</button>
              <button type="button" className="quiet" disabled={busy} onClick={() => setStep('pick')}>{t.confirm.cancel}</button>
            </p>
            {pending && <Confirm t={t} user={user} onDone={() => run(pending.work)} onCancel={forget} onLost={() => {}} />}
          </div>
        )}
      <Problem>{error}</Problem>
    </section>
  )
}

/**
 * The beginning of a story that grows out of a conversation. Whoever has come here by chance goes back and leaves nothing behind:
 * the story is made by the first thing the person does for it, a recording or a word of its name.
 */
export function NewBranch({ t, user, language, memory, media }: { t: Text; user: User; language: Language; memory: Memory; media: Memory['media'][number] }) {
  const b = t.branches
  // The same request after a lost answer does not make a second story.
  const key = useRef(crypto.randomUUID())
  const making = useRef<Promise<Memory> | null>(null)
  const make = () => making.current ??= api<{ memory: Memory }>('POST', `/memories/${memory.id}/branches`, { client_id: key.current, media: media.id })
    .then((r) => { storyIsThere(r.memory, key.current); return r.memory }, (e) => { making.current = null; throw e })
  const naming = useRef<(() => Promise<unknown>) | null>(null)
  const [said, setSaid] = useState<string | null>(null)
  const { busy, error, run } = useAction(t)
  const open = async () => replacePage(`#/memory/${(await make()).id}`)
  const place = (id: string) => run(async () => {
    setSaid(id)
    await placeStory(id, { memory: (await make()).id })
    await naming.current?.()
    await open()
  })
  // Until it has its place, the recording waits on this device and is offered on the first page too.
  const { recording, paused, problem, start, stop, pause, ...voice } = useVoice(t, user, 'audio', place)
  return (
    <section className="card wide">
      <Help t={t} topic="memory" showBack />
      <h1>{b.newTitle}</h1>
      <p>{b.newLead} <b>«{nameOf(t, memory)}»</b>.</p>
      {media.question && <p className="question">{media.question}</p>}
      <p>{b.newHow}</p>
      <section className="page-block pastel pastel-mint begin-branch">
        <h2>{recording ? t.quick.recordingTitle : b.tell}</h2>
        {recording ? (
          <>
            <Live t={t} recording={recording} paused={paused} kind="audio" />
            <div className="big">
              <button type="button" className="main" disabled={voice.busy} onClick={stop}>{t.quick.stop}</button>
              <button type="button" className="quiet" onClick={pause}>{paused ? t.tell.resume : t.tell.pause}</button>
            </div>
          </>
        ) : said ? (
          <><p role="status">{t.tell.sending}</p>{error && <div className="big"><button type="button" className="main" disabled={busy} onClick={() => place(said)}>{t.quick.saveNew}</button></div>}</>
        ) : (
          <><p>{b.tellLead}</p><div className="big"><button type="button" className="speak-go" disabled={voice.busy} onClick={() => start({ question: null, hold: true })}>{t.quick.start}</button></div></>
        )}
        <Problem>{problem || voice.error || error}</Problem>
      </section>
      {/* What has been typed stays here while the person speaks. */}
      <section className="page-block pastel pastel-cream" style={recording || said ? { display: 'none' } : undefined}>
        <NameStory t={t} id={key.current} first={make} save={naming} button={t.quick.saveNew} onDone={() => { void open() }} />
      </section>
      {Boolean(memory.access?.people) && <p>{b.sameEars}</p>}
      {!recording && !said && <IntoReady t={t} user={user} language={language} memory={memory} media={media} />}
    </section>
  )
}
