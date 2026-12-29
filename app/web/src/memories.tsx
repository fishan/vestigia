import { useCallback, useEffect, useState } from 'react'
import { api, type Memory, type Sign, type User } from './api.ts'
import { AssistantPart } from './assistant.tsx'
import { AskedAbout, AskedYou, Listeners } from './people.tsx'
import { Donate, TakeAll } from './own.tsx'
import { AskVoice, voiceOf } from './voice.tsx'
import { FACES, Form, Problem, useAction } from './parts.tsx'
import { useStories, type Kind } from './stories.ts'
import { clock, delayed } from './tell.tsx'
import type { Language, Text } from './text.ts'

const day = (language: Language, at: string) => new Intl.DateTimeFormat(language, { dateStyle: 'long' }).format(new Date(at))
const nameOf = (t: Text, m: { title: string }) => m.title || t.memories.untitled

const lasting = (m: Memory) => { const ms = m.media.reduce((sum, f) => sum + (f.duration_ms ?? 0), 0); return ms ? ` · ${clock(ms)}` : '' }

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
            <span><b>{nameOf(t, m)}</b><small>{day(language, m.recorded_at)}{lasting(m)}{Boolean(m.access?.people) && ` · ${t.people.openTo}: ${m.access!.people}`}</small></span>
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

function Recordings({ t, memory, onPlay }: { t: Text; memory: Memory; onPlay?: () => void }) {
  return memory.media.map((f, i) => {
    const props = { className: 'player', controls: true, preload: 'metadata', src: voiceOf(memory.id, f.id), onPlay } as const
    return (
      <div key={f.id}>
        {(f.question || i > 0) && <h3>{f.question ?? t.assistant.addition}</h3>}
        {f.question_voice && <AskVoice t={t} ask={f.question_voice} />}
        {f.kind === 'video' ? <video playsInline {...props} /> : <audio {...props} />}
      </div>
    )
  })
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
      <p className="hint after">{t.people.heardHint}</p>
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
  const [saved, setSaved] = useState(false)
  const [shared, setShared] = useState(0)
  const { busy, error, run } = useAction(t)
  const { stories, problem, arrived } = useStories()
  const put = (m: Memory) => { setMemory(m); setTitle(m.title) }
  useEffect(() => { run(async () => put((await api<{ memory: Memory }>('GET', `/memories/${id}`)).memory)) }, [id])
  // An answer has arrived: a name the person is typing at the moment stays as it is.
  const latest = Object.values(arrived).findLast((m) => m.id === id)
  useEffect(() => { if (latest) setMemory(latest) }, [latest])
  const back = <p className="links"><a className="link" href="#/memories">{t.memories.back}</a></p>
  const file = memory?.media[0]
  if (!memory || !file) return <section className="card"><Problem>{error}</Problem>{back}</section>

  if (memory.owner) return <Heard t={t} language={language} memory={memory} owner={memory.owner} />

  const save = (name = title) => run(async () => { put((await api<{ memory: Memory }>('PATCH', `/memories/${id}`, { version: memory.version, title: name })).memory); setSaved(true) })
  const waiting = stories.some((s) => s.memory === id)
  return (
    <section className="card wide">
      <h1>{nameOf(t, memory)}</h1>
      <p>{day(language, memory.recorded_at)}{lasting(memory)}<br />{shared ? `${t.people.openTo}: ${shared}` : t.memories.onlyYou}</p>
      <Recordings t={t} memory={memory} />
      {waiting && <p className="panel" role="status">{problem ? delayed(t, problem) : t.tell.sending}</p>}
      {/* Those who are close come before the assistant. */}
      <AskedYou t={t} video={video} memory={id} changed={latest} />
      <AssistantPart t={t} memory={memory} news={latest} onName={save} />
      <Listeners t={t} memory={memory.id} onChange={setShared} />
      <Donate t={t} memory={memory.id} />
      <p className="big"><a className="quiet button center" href={`#/talk/${memory.id}`}>{t.talk.aboutStory}</a></p>
      <Form onSubmit={() => save()}>
        <label>{t.tell.name}<input name="title" maxLength={200} value={title} placeholder={t.tell.nameExample} onChange={(e) => { setTitle(e.target.value); setSaved(false) }} /></label>
        <Problem>{error}</Problem>
        <p className="row"><button className="main" disabled={busy || title.trim() === memory.title}>{t.profile.save}</button> <span role="status">{saved ? t.profile.saved : ''}</span></p>
      </Form>
      <p className="row">
        {memory.media.map((f, i) => <a key={f.id} className="quiet button" href={`/api/v1/memories/${memory.id}/media/${f.id}?download`} download>{t.memories.download}{i > 0 && ` ${i + 1}`}</a>)}
        <button className="quiet" disabled={busy} onClick={() => run(async () => { await api('DELETE', `/memories/${id}`); onLeave() })}>{t.memories.remove}</button>
      </p>
      <p className="hint after">{t.memories.removeHint}</p>
      {back}
    </section>
  )
}
