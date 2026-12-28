import { useCallback, useEffect, useState } from 'react'
import { api, type Memory } from './api.ts'
import { Form, Problem, useAction } from './parts.tsx'
import { useStories, type Kind } from './stories.ts'
import { clock, delayed } from './tell.tsx'
import type { Language, Text } from './text.ts'

const day = (language: Language, at: string) => new Intl.DateTimeFormat(language, { dateStyle: 'long' }).format(new Date(at))
const nameOf = (t: Text, m: { title: string }) => m.title || t.memories.untitled

const Icon = ({ kind }: { kind: Kind }) => (
  <svg className="icon" viewBox="0 0 24 24" aria-hidden="true" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
    {kind === 'video' ? <path d="M3 7h12v10H3zM15 11l6-3v8l-6-3" /> : <path d="M9 5a3 3 0 0 1 6 0v6a3 3 0 0 1-6 0zM5 11a7 7 0 0 0 14 0M12 18v3" />}
  </svg>
)
export function Choice({ t }: { t: Text }) {
  return (
    <div className="choice">
      <a href="#/tell/audio"><Icon kind="audio" />{t.memories.byVoice}</a>
      <a href="#/tell/video"><Icon kind="video" />{t.memories.onVideo}</a>
    </div>
  )
}

export function Memories({ t, language }: { t: Text; language: Language }) {
  const [items, setItems] = useState<Memory[] | null>(null)
  const [cursor, setCursor] = useState<string | null>(null)
  const [deleted, setDeleted] = useState<Memory[]>([])
  const { stories, problem, arrived } = useStories()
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
      {stories.length > 0 && (
        <div className="panel notice">
          <p><b>{t.memories.onTheWay}: {stories.length}.</b> {problem ? delayed(t, problem) : t.tell.sending}</p>
        </div>
      )}
      <Problem>{error}</Problem>
      {items?.length === 0 && !stories.length && <p>{t.memories.empty}</p>}
      <ul className="list memories">
        {items?.map((m) => (
          <li key={m.id}><a href={`#/memory/${m.id}`}>
            <Icon kind={m.media[0]?.kind ?? 'audio'} />
            <span><b>{nameOf(t, m)}</b><small>{day(language, m.recorded_at)}{m.media[0]?.duration_ms ? ` · ${clock(m.media[0].duration_ms)}` : ''}</small></span>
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
    </section>
  )
}

export function MemoryPage({ t, language, id, onLeave }: { t: Text; language: Language; id: string; onLeave: () => void }) {
  const [memory, setMemory] = useState<Memory | null>(null)
  const [title, setTitle] = useState('')
  const [saved, setSaved] = useState(false)
  const { busy, error, run } = useAction(t)
  const put = (m: Memory) => { setMemory(m); setTitle(m.title) }
  useEffect(() => { run(async () => put((await api<{ memory: Memory }>('GET', `/memories/${id}`)).memory)) }, [id])
  const back = <p className="links"><a className="link" href="#/">{t.memories.back}</a></p>
  const file = memory?.media[0]
  if (!memory || !file) return <section className="card"><Problem>{error}</Problem>{back}</section>

  const source = `/api/v1/memories/${memory.id}/media/${file.id}`
  const save = () => run(async () => { put((await api<{ memory: Memory }>('PATCH', `/memories/${id}`, { version: memory.version, title })).memory); setSaved(true) })
  return (
    <section className="card wide">
      <h1>{nameOf(t, memory)}</h1>
      <p>{day(language, memory.recorded_at)}{file.duration_ms ? ` · ${clock(file.duration_ms)}` : ''}<br />{t.memories.onlyYou}</p>
      {file.kind === 'video' ? <video className="player" controls playsInline preload="metadata" src={source} /> : <audio className="player" controls preload="metadata" src={source} />}
      <Form onSubmit={save}>
        <label>{t.tell.name}<input name="title" maxLength={200} value={title} placeholder={t.tell.nameExample} onChange={(e) => { setTitle(e.target.value); setSaved(false) }} /></label>
        <Problem>{error}</Problem>
        <p className="row"><button className="main" disabled={busy || title.trim() === memory.title}>{t.profile.save}</button> <span role="status">{saved ? t.profile.saved : ''}</span></p>
      </Form>
      <p className="row">
        <a className="quiet button" href={`${source}?download`} download>{t.memories.download}</a>
        <button className="quiet" disabled={busy} onClick={() => run(async () => { await api('DELETE', `/memories/${id}`); onLeave() })}>{t.memories.remove}</button>
      </p>
      <p className="hint after">{t.memories.removeHint}</p>
      {back}
    </section>
  )
}
