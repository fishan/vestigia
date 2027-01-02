import { useEffect, useRef } from 'react'
import { api, type Also, type Memory } from './api.ts'
import { Help } from './help.tsx'
import { day, nameOf } from './memories.tsx'
import { Problem, useAction } from './parts.tsx'
import { storyIsThere, useStories } from './stories.ts'
import { NameStory } from './tell.tsx'
import type { Language, Text } from './text.ts'
import { replacePage } from './way.ts'

/**
 * A story is a line of small conversations, and one conversation may be in several stories. Here are the ways between them
 * and the beginning of a new one.
 */
type Kind = 'branch' | 'root' | 'common'
const kindOf = (x: Also, first: boolean): Kind => (x.starts ? 'branch' : first ? 'root' : 'common')

/** Under one recording: where else it is, and for the author a way to begin a story from it. */
export function Forks({ t, memory, media, first, own }: { t: Text; memory: Memory; media: Memory['media'][number]; first: boolean; own: boolean }) {
  const { busy, error, run } = useAction(t)
  // The same request after a lost answer does not make a second story.
  const key = useRef(crypto.randomUUID())
  const b = t.branches
  const begin = () => run(async () => {
    const { memory: made } = await api<{ memory: Memory }>('POST', `/memories/${memory.id}/branches`, { client_id: key.current, media: media.id })
    storyIsThere(made)
    location.hash = `#/memory/${made.id}/new`
  })
  const may = own && memory.media.length > 1
  if (!may && !media.also?.length) return null
  return (
    <div className="forks">
      {media.also?.map((x) => <p key={x.id}>{b.under[kindOf(x, first)]} <a href={`#/memory/${x.id}`}>«{nameOf(t, x)}»</a></p>)}
      {may && <button type="button" className="quiet" disabled={busy} onClick={begin}>{b.begin}</button>}
      <Problem>{error}</Problem>
    </div>
  )
}

const relatedTo = (memory: Memory) => {
  const all = new Map<string, Also & { kind: Kind }>()
  memory.media.forEach((f, i) => f.also?.forEach((x) => { const kind = kindOf(x, i === 0); if (!all.has(x.id) || kind !== 'common') all.set(x.id, { ...x, kind }) }))
  return [...all.values()]
}

/** All stories that share a conversation with this one. */
export function Related({ t, language, memory }: { t: Text; language: Language; memory: Memory }) {
  const list = relatedTo(memory)
  return list.length > 0 && (
    <section className="page-block related">
      <h2>{t.branches.title}</h2>
      <ul className="list">
        {list.map((x) => <li key={x.id}><a href={`#/memory/${x.id}`}><b>{nameOf(t, x)}</b><small>{t.branches.kinds[x.kind]} · {day(language, x.recorded_at)}</small></a></li>)}
      </ul>
    </section>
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

/** The first page of a story that has just been begun from a conversation: it is there already, and only its name is missing. */
export function NewBranch({ t, memory }: { t: Text; memory: Memory }) {
  const ready = Boolean(useStories().arrived[memory.id])
  useEffect(() => { if (!ready) storyIsThere(memory) }, [ready, memory.id])
  const people = memory.access?.people ?? 0
  return (
    <section className="card wide">
      <Help t={t} topic="memory" showBack />
      <h1>{t.branches.newTitle}</h1>
      <p className="good" role="status">{t.branches.created}</p>
      <section className="page-block pastel pastel-cream">
        <p>{t.quick.newLead}</p>
        {ready && <NameStory t={t} id={memory.id} title={memory.title} description={memory.description ?? ''} button={t.quick.saveNew} onDone={() => replacePage(`#/memory/${memory.id}`)} />}
      </section>
      {people > 0 && <p>{t.branches.sameEars} {t.people.openTo}: {people}.</p>}
    </section>
  )
}
