import { useCallback, useEffect, useState } from 'react'
import { api, type Assistant, type Memory, type Sign, type User } from './api.ts'
import { AssistantPart, useAssistant } from './assistant.tsx'
import { AskedAbout, AskedYou, Listeners } from './people.tsx'
import { InCollections } from './life.tsx'
import { Donate, TakeAll } from './own.tsx'
import { AskVoice, originalOf } from './voice.tsx'
import { FACES, Form, Problem, useAction } from './parts.tsx'
import { useStories, type Kind } from './stories.ts'
import { clock, delayed } from './tell.tsx'
import type { Language, Text } from './text.ts'
import { Recorded } from './words.tsx'

/** Two other ways to look at the same stories. */
export const OtherViews = ({ t }: { t: Text }) => <p className="row views"><a className="quiet button" href="#/life">{t.life.title}</a><a className="quiet button" href="#/collections">{t.collections.title}</a><a className="quiet button" href="#/legacy">{t.legacy.title}</a></p>

const day = (language: Language, at: string) => new Intl.DateTimeFormat(language, { dateStyle: 'long' }).format(new Date(at))
const nameOf = (t: Text, m: { title: string }) => m.title || t.memories.untitled

const lasting = (m: Memory) => { const ms = m.media.reduce((sum, f) => sum + (f.duration_ms ?? 0), 0); return ms ? ` · ${clock(ms)}` : '' }

const weight = (language: Language, bytes: number) => bytes < 1e6 ? new Intl.NumberFormat(language, { style: 'unit', unit: 'kilobyte', maximumFractionDigits: 0 }).format(Math.max(1, bytes / 1e3)) : new Intl.NumberFormat(language, { style: 'unit', unit: 'megabyte', maximumFractionDigits: 1 }).format(bytes / 1e6)

const Icon = ({ kind }: { kind: Kind }) => (
  <svg className="icon" viewBox="0 0 24 24" aria-hidden="true" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
    {kind === 'video' ? <path d="M3 7h12v10H3zM15 11l6-3v8l-6-3" /> : <path d="M9 5a3 3 0 0 1 6 0v6a3 3 0 0 1-6 0zM5 11a7 7 0 0 0 14 0M12 18v3" />}
  </svg>
)
const Talk = () => <svg className="icon" viewBox="0 0 24 24" aria-hidden="true" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><path d="M4 5h16v11h-9l-5 4v-4H4zM8 9.5h8M8 12.5h5" /></svg>
export function Choice({ t, video }: { t: Text; video: boolean }) {
  return (
    <div className="choice">
      <a href="#/tell/audio"><Icon kind="audio" />{t.memories.byVoice}</a>
      {video && <a href="#/tell/video"><Icon kind="video" />{t.memories.onVideo}</a>}
      <a className={video ? 'talk whole' : 'talk'} href="#/talk"><Talk />{t.talk.title}</a>
    </div>
  )
}

/** Stories that are still on this device, for example because there was no connection. */
export function OnTheWay({ t }: { t: Text }) {
  const { stories, problem } = useStories()
  return stories.length > 0 && <div className="panel notice"><p><b>{t.memories.onTheWay}: {stories.length}.</b> {problem ? delayed(t, problem) : t.tell.sending}</p></div>
}

export function Memories({ t, language, user }: { t: Text; language: Language; user: User }) {
  const [items, setItems] = useState<Memory[] | null>(null)
  const [cursor, setCursor] = useState<string | null>(null)
  const [deleted, setDeleted] = useState<Memory[]>([])
  const { stories, arrived } = useStories()
  const { busy, error, run } = useAction(t)
  type Page = { items: Memory[]; next_cursor: string | null }
  const load = useCallback(async () => {
    const [page, gone] = await Promise.all([api<Page>('GET', '/memories'), api<Page>('GET', '/memories?deleted=true')])
    setItems(page.items)
    setCursor(page.next_cursor)
    setDeleted(gone.items)
  }, [])
  useEffect(() => { run(load) }, [load, arrived])
  const more = () => run(async () => {
    const page = await api<Page>('GET', `/memories?cursor=${cursor}`)
    setItems([...(items ?? []), ...page.items])
    setCursor(page.next_cursor)
  })
  return (
    <section>
      <h2>{t.memories.title}</h2>
      <OnTheWay t={t} />
      <Problem>{error}</Problem>
      {items?.length === 0 && !stories.length && <p>{t.memories.empty}</p>}
      <ul className="list memories">
        {items?.map((m) => (
          <li key={m.id}><a href={`#/memory/${m.id}`}>
            <Icon kind={m.media[0]?.kind ?? 'audio'} />
            <span><b>{nameOf(t, m)}</b><small>{m.when && `${m.when} · `}{day(language, m.recorded_at)}{lasting(m)}{Boolean(m.access?.people) && ` · ${t.people.openTo}: ${m.access!.people}`}</small></span>
            {m.access && m.access.signs.length > 0 && <span className="face" role="img" aria-label={[...new Set(m.access.signs)].map((x) => t.signs[x]).join(', ')}>{m.access.signs.map((x) => FACES[x]).join(' ')}</span>}
          </a></li>
        ))}
      </ul>
      {cursor && <button className="quiet" disabled={busy} onClick={more}>{t.log.more}</button>}
      {deleted.length > 0 && (
        <details>
          <summary>{t.memories.deleted}: {deleted.length}</summary>
          <ul className="list">
            {deleted.map((m) => (
              <li key={m.id}>
                <span><b>{nameOf(t, m)}</b><small>{t.memories.erased} {day(language, m.erased_after!)}</small></span>
                <button className="quiet" disabled={busy} onClick={() => run(async () => { await api('POST', `/memories/${m.id}/restore`); await load() })}>{t.memories.restore}</button>
              </li>
            ))}
          </ul>
        </details>
      )}
      {Boolean(items?.length) && <TakeAll t={t} user={user} />}
    </section>
  )
}

/** The author has the texts from the assistant, together with the right to correct them. */
function Recordings({ t, memory, onPlay, own }: { t: Text; memory: Memory; onPlay?: () => void; own?: { state: Assistant | null; onChange: (s: Assistant) => void } }) {
  const textOf = (media: string) => own?.state?.transcript.find((x) => x.media_id === media)
  return memory.media.map((f, i) => (
    <div key={f.id} className="recorded">
      {(f.question || i > 0) && <h3>{f.question ?? t.assistant.addition}</h3>}
      {f.question_voice && <AskVoice t={t} ask={f.question_voice} />}
      <Recorded t={t} memory={memory.id} file={f} words={own ? textOf(f.id) : f.words} onPlay={onPlay} fix={own && textOf(f.id) && { version: textOf(f.id)!.version, onChange: own.onChange }} />
    </div>
  ))
}

/** Thanks without a word to type. Pressing the same one again takes it back. */
function Warmth({ t, memory, name }: { t: Text; memory: Memory; name: string }) {
  const [sign, setSign] = useState(memory.sign ?? null)
  const { busy, error, run } = useAction(t)
  const give = (next: Sign | null) => run(async () => setSign((await api<{ sign: Sign | null }>('PUT', `/memories/${memory.id}/sign`, { sign: next })).sign))
  return (
    <section className="warmth">
      <h2>{t.signs.title}</h2>
      <div className="faces">
        {(Object.keys(FACES) as Sign[]).map((k) => (
          <button key={k} className="quiet" aria-pressed={sign === k} disabled={busy} onClick={() => give(sign === k ? null : k)}><span className="face" aria-hidden="true">{FACES[k]}</span>{t.signs[k]}</button>
        ))}
      </div>
      <p role="status" className="hint after">{sign ? `${t.signs.given} ${name}.` : t.signs.hint}</p>
      <Problem>{error}</Problem>
    </section>
  )
}

/** A story that someone close has opened to this person. */
function Heard({ t, language, memory, owner }: { t: Text; language: Language; memory: Memory; owner: { id: string; name: string } }) {
  const [told, setTold] = useState(Boolean(memory.heard))
  const heard = () => { if (!told) { setTold(true); api('POST', `/memories/${memory.id}/heard`).catch(() => setTold(false)) } }
  return (
    <section className="card wide">
      <h1>{nameOf(t, memory)}</h1>
      <p>{t.people.tells} <a className="link" href={`#/person/${owner.id}`}><b>{owner.name}</b></a><br />{day(language, memory.recorded_at)}{lasting(memory)}</p>
      <Recordings t={t} memory={memory} onPlay={heard} />
      <div className="having-read">
        <p className="hint after" role="status">{told ? t.people.toldHint : t.people.heardHint}</p>
        {!told && memory.media.some((f) => f.words?.segments.length) && <button className="quiet" onClick={heard}>{t.people.haveRead}</button>}
      </div>
      <Warmth t={t} memory={memory} name={owner.name} />
      <p className="big later"><a className="main button" href={`#/ask/${owner.id}/${memory.id}`}>{t.people.askAbout}</a></p>
      <AskedAbout t={t} memory={memory.id} />
      <p className="links"><a className="link" href="#/memories">{t.memories.back}</a></p>
    </section>
  )
}

export function MemoryPage({ t, language, id, video, onLeave }: { t: Text; language: Language; id: string; video: boolean; onLeave: () => void }) {
  const [memory, setMemory] = useState<Memory | null>(null)
  const [title, setTitle] = useState('')
  const [when, setWhen] = useState('')
  const [gathered, setGathered] = useState(0)
  const [saved, setSaved] = useState(false)
  const [shared, setShared] = useState(0)
  const { busy, error, run } = useAction(t)
  const { stories, problem, arrived } = useStories()
  // An answer has arrived: a name the person is typing at the moment stays as it is.
  const latest = Object.values(arrived).findLast((m) => m.id === id)
  const [helper, setHelper] = useAssistant(memory && !memory.owner ? id : undefined, latest)
  const put = (m: Memory) => { setMemory(m); setTitle(m.title); setWhen(m.when ?? '') }
  useEffect(() => { run(async () => put((await api<{ memory: Memory }>('GET', `/memories/${id}`)).memory)) }, [id])
  useEffect(() => { if (latest) setMemory(latest) }, [latest])
  const back = <p className="links"><a className="link" href="#/memories">{t.memories.back}</a></p>
  const file = memory?.media[0]
  if (!memory || !file) return <section className="card"><Problem>{error}</Problem>{back}</section>

  if (memory.owner) return <Heard t={t} language={language} memory={memory} owner={memory.owner} />

  const save = (name = title) => run(async () => { put((await api<{ memory: Memory }>('PATCH', `/memories/${id}`, { version: memory.version, title: name, when })).memory); setSaved(true) })
  const waiting = stories.some((s) => s.memory === id)
  return (
    <section className="card wide">
      <h1>{nameOf(t, memory)}</h1>
      <p>{memory.when && <><b>{memory.when}</b><br /></>}{memory.when && `${t.life.recorded} `}{day(language, memory.recorded_at)}{lasting(memory)}<br />{shared ? `${t.people.openTo}: ${shared}` : t.memories.onlyYou}</p>
      <Recordings t={t} memory={memory} own={{ state: helper, onChange: setHelper }} />
      {waiting && <p className="panel" role="status">{problem ? delayed(t, problem) : t.tell.sending}</p>}
      {/* Those who are close come before the assistant. */}
      <AskedYou t={t} video={video} memory={id} changed={latest} />
      <AssistantPart t={t} memory={memory} state={helper} setState={setHelper} onName={save} />
      <Listeners key={gathered} t={t} memory={memory.id} onChange={setShared} />
      <InCollections t={t} memory={memory.id} onChange={() => setGathered((n) => n + 1)} />
      <Donate t={t} language={language} memory={memory.id} />
      <p className="big"><a className="quiet button center" href={`#/talk/${memory.id}`}>{t.talk.aboutStory}</a></p>
      <Form onSubmit={() => save()}>
        <label>{t.tell.name}<input name="title" maxLength={200} value={title} placeholder={t.tell.nameExample} onChange={(e) => { setTitle(e.target.value); setSaved(false) }} /></label>
        <label>{t.life.when}<input name="when" maxLength={60} value={when} placeholder={t.life.whenExample} onChange={(e) => { setWhen(e.target.value); setSaved(false) }} /></label>
        <Problem>{error}</Problem>
        <p className="row"><button className="main" disabled={busy || (title.trim() === memory.title && when.trim() === (memory.when ?? ''))}>{t.profile.save}</button> <span role="status">{saved ? t.profile.saved : ''}</span></p>
      </Form>
      <section className="block">
        <h2>{t.memories.downloads}</h2>
        <p>{t.memories.downloadsLead}</p>
        <ul className="list">
          {memory.media.map((f, i) => (
            <li key={f.id}>
              <span><b>{memory.media.length > 1 && `${i + 1}. `}{f.question ?? (i ? t.assistant.addition : t.memories.itself)}</b><small>{f.duration_ms ? `${clock(f.duration_ms)} · ` : ''}{weight(language, f.size)}</small></span>
              <a className="quiet button" href={originalOf(memory.id, f.id)} download>{t.memories.download}</a>
            </li>
          ))}
        </ul>
      </section>
      <section className="block">
        <h2>{t.memories.removeTitle}</h2>
        <p>{t.memories.removeHint}</p>
        <p><button className="quiet" disabled={busy} onClick={() => run(async () => { await api('DELETE', `/memories/${id}`); onLeave() })}>{t.memories.remove}</button></p>
      </section>
      {back}
    </section>
  )
}
