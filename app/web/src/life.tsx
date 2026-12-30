import { useCallback, useEffect, useState } from 'react'
import { api, type AboutLine, type Memory } from './api.ts'
import { Form, Problem, useAction } from './parts.tsx'
import { useFresh } from './people.tsx'
import type { Language, Text } from './text.ts'

const day = (language: Language, at: string) => new Intl.DateTimeFormat(language, { dateStyle: 'long' }).format(new Date(at))
const called = (t: Text, m: { title: string }) => m.title || t.memories.untitled

// ---- The line of life

type Placed = { from: number; to: number; story: { id: string; title: string; when: string; from_story: boolean } | null; line: AboutLine | null }
type Undated = { id: string; title: string; recorded_at: string; when: string; version: number }
type Named = { name: string; note: string; stories: { id: string; title: string }[] }
type Life = { born: number | null; placed: Placed[]; undated: Undated[]; people: Named[]; places: Named[] }

/** When did it happen? A year, a decade, or an age: whatever is easier to remember. */
function When({ t, language, story, onSaved }: { t: Text; language: Language; story: Undated; onSaved: () => Promise<void> }) {
  const [when, setWhen] = useState(story.when)
  const { busy, error, run } = useAction(t)
  return (
    <li>
      <span><a className="link" href={`#/memory/${story.id}`}><b>{called(t, story)}</b></a><small>{t.life.recorded} {day(language, story.recorded_at)}</small></span>
      <Form onSubmit={() => run(async () => { await api('PATCH', `/memories/${story.id}`, { version: story.version, when }); await onSaved() })}>
        <span className="row"><input name="when" aria-label={t.life.when} maxLength={60} value={when} placeholder={t.life.whenExample} onChange={(e) => setWhen(e.target.value)} /><button className="quiet" disabled={busy || when.trim() === story.when}>{t.tell.done}</button></span>
        {story.when && when === story.when && <small>{t.life.unclear}</small>}
        <Problem>{error}</Problem>
      </Form>
    </li>
  )
}

const Who = ({ t, title, list }: { t: Text; title: string; list: Named[] }) => list.length > 0 && (
  <section className="block">
    <h2>{title}</h2>
    {list.map((p) => (
      <details key={p.name} className="named">
        <summary>{p.name}{p.note && <small>{p.note}</small>}<span className="asked">{p.stories.length}</span></summary>
        <ul className="list memories">{p.stories.map((m) => <li key={m.id}><a className="go" href={`#/memory/${m.id}`}><span><b>{called(t, m)}</b></span></a></li>)}</ul>
      </details>
    ))}
  </section>
)

export function LifePage({ t, language }: { t: Text; language: Language }) {
  const [life, setLife] = useState<Life | null>(null)
  const { error, run } = useAction(t)
  const load = useCallback(async () => setLife(await api<Life>('GET', '/life')), [])
  useEffect(() => { run(load) }, [load])
  if (!life) return <Problem>{error}</Problem>
  const { born, placed, undated } = life
  const decades = new Map<number, Placed[]>()
  for (const x of placed) { const d = Math.floor(x.from / 10) * 10; decades.set(d, [...(decades.get(d) ?? []), x]) }
  const years = (n: number) => new Intl.NumberFormat(language, { style: 'unit', unit: 'year', unitDisplay: 'long' }).format(n)
  const age = (x: Placed) => (x.story && born !== null && x.from === x.to && x.from > born && !new RegExp(`(?<!\\d)${x.from - born}(?!\\d)`).test(x.story.when) ? `${t.life.age} ${years(x.from - born)}` : '')
  // The year stands beside it already.
  const words = (x: Placed) => [x.story!.when !== String(x.from) && x.story!.when, age(x)].filter(Boolean).join(' · ')
  return (
    <section>
      <h1>{t.life.title}</h1>
      <p className="lead">{t.life.lead}</p>
      {placed.length === 0 && <p className="panel">{t.life.empty}</p>}
      {[...decades].map(([decade, items]) => (
        <section key={decade} className="decade">
          <h2>{decade}{t.life.decade}</h2>
          <ol className="line">
            {items.map((x) => (
              <li key={x.story?.id ?? `${x.line!.kind}${x.from}${x.line!.text}`}>
                <b className="year">{x.from === x.to ? x.from : `${x.from}–${x.to}`}</b>
                {x.story ? <a className="go" href={`#/memory/${x.story.id}`}><span><b>{called(t, x.story)}</b><small>{words(x)}</small></span></a>
                  : <span><small>{t.about.kinds[x.line!.kind]}</small><span className="said">{x.line!.text}</span></span>}
              </li>
            ))}
          </ol>
        </section>
      ))}
      {born === null && <p className="panel">{t.life.noBirth} <a className="link" href="#/about">{t.about.title}</a></p>}
      {undated.length > 0 && (
        <section className="block">
          <h2>{t.life.when}</h2>
          <p>{t.life.undatedLead}</p>
          <ul className="list undated">{undated.map((m) => <When key={`${m.id}${m.version}`} t={t} language={language} story={m} onSaved={load} />)}</ul>
        </section>
      )}
      <Who t={t} title={t.home.names} list={life.people} />
      <Who t={t} title={t.home.places} list={life.places} />
      <p className="links"><a className="link" href="#/memories">{t.memories.back}</a></p>
    </section>
  )
}

// ---- Collections

type Mine = { id: string; title: string; memories: string[]; people: string[] }
type Theirs = { id: string; title: string; owner: { id: string; name: string }; stories: number }
type All = { mine: Mine[]; shared: Theirs[] }
type One = { id: string; title: string; owner: { id: string; name: string } | null; stories: { id: string; title: string; recorded_at: string; when: string; heard: boolean }[]; people: { id: string; name: string; open: boolean }[] }

function NewCollection({ t, taken, memory, onMade }: { t: Text; taken: string[]; memory?: string; onMade: (id: string) => void }) {
  const [title, setTitle] = useState('')
  const { busy, error, run } = useAction(t)
  const make = (name: string) => run(async () => { onMade((await api<One>('POST', '/collections', { title: name, ...(memory ? { memory } : {}) })).id); setTitle('') })
  const ideas = t.collections.ideas.filter((x) => !taken.includes(x))
  return (
    <>
      <p className="row ideas-row">{ideas.map((x) => <button key={x} type="button" className="provider" disabled={busy} onClick={() => make(x)}>{x}</button>)}</p>
      <Form onSubmit={() => make(title)}>
        <label>{t.collections.own}<input name="collection" required maxLength={100} value={title} onChange={(e) => setTitle(e.target.value)} /></label>
        <Problem>{error}</Problem>
        <button className={title.trim() ? 'main' : 'quiet'} disabled={busy || !title.trim()}>{t.collections.create}</button>
      </Form>
    </>
  )
}

export function CollectionsPage({ t }: { t: Text }) {
  const [all] = useFresh<All>('/collections')
  if (!all) return null
  return (
    <section>
      <h1>{t.collections.title}</h1>
      <p className="lead">{t.collections.lead}</p>
      <ul className="list memories">
        {all.mine.map((c) => (
          <li key={c.id}><a className="go" href={`#/collection/${c.id}`}>
            <span><b>{c.title}</b><small>{t.home.stories}: {c.memories.length}{c.people.length > 0 && ` · ${t.collections.hears}: ${c.people.join(', ')}`}</small></span>
          </a></li>
        ))}
      </ul>
      <section className="block">
        <h2>{t.collections.fresh}</h2>
        <NewCollection t={t} taken={all.mine.map((c) => c.title)} onMade={(id) => { location.hash = `#/collection/${id}` }} />
      </section>
      <div className="block"><SharedCollections t={t} /></div>
      <p className="links"><a className="link" href="#/memories">{t.memories.back}</a></p>
    </section>
  )
}

/** Collections that people close to this person have opened to them. */
export function SharedCollections({ t, person }: { t: Text; person?: string }) {
  const [all] = useFresh<All>('/collections')
  const list = all?.shared.filter((c) => !person || c.owner.id === person) ?? []
  return list.length === 0 ? null : (
    <section className="shared">
      <h2>{t.collections.shared}</h2>
      <ul className="list memories">
        {list.map((c) => <li key={c.id}><a className="go" href={`#/collection/${c.id}`}><span>{!person && <b>{c.owner.name}</b>}<span className="said">{c.title}</span><small>{t.home.stories}: {c.stories}</small></span></a></li>)}
      </ul>
    </section>
  )
}

export function CollectionPage({ t, language, id }: { t: Text; language: Language; id: string }) {
  const [one, setOne] = useState<One | null>(null)
  const [every, setEvery] = useState<Memory[] | null>(null)
  const [title, setTitle] = useState('')
  const [leaving, setLeaving] = useState(false)
  const { busy, error, run } = useAction(t)
  const put = (c: One) => { setOne(c); setTitle(c.title) }
  useEffect(() => { run(async () => {
    const c = await api<One>('GET', `/collections/${id}`)
    put(c)
    if (c.owner) return
    const list: Memory[] = []
    for (let cursor: string | null = ''; cursor !== null;) {
      const page: { items: Memory[]; next_cursor: string | null } = await api('GET', `/memories?limit=100${cursor && `&cursor=${cursor}`}`)
      list.push(...page.items)
      cursor = page.next_cursor
    }
    setEvery(list)
  }) }, [id])
  const back = <p className="links"><a className="link" href="#/collections">{t.collections.back}</a></p>
  if (!one) return <section className="card"><Problem>{error}</Problem>{back}</section>
  const flip = (what: 'memories' | 'people', key: string, on: boolean) => run(async () => put(await api<One>(on ? 'PUT' : 'DELETE', `/collections/${id}/${what}/${key}`)))
  const inside = new Set(one.stories.map((m) => m.id))
  return (
    <section className="wide">
      <h1>{one.title}</h1>
      {one.owner && <p>{t.people.tells} <a className="link" href={`#/person/${one.owner.id}`}><b>{one.owner.name}</b></a></p>}
      {one.stories.length === 0 && <p>{one.owner ? t.people.noStories : t.collections.empty}</p>}
      <ul className="list memories">
        {one.stories.map((m) => (
          <li key={m.id}><a className="go" href={`#/memory/${m.id}`}>
            <span><b>{called(t, m)}</b><small>{m.when || day(language, m.recorded_at)}</small>{!m.heard && <span className="new">{t.people.fresh}</span>}</span>
          </a></li>
        ))}
      </ul>
      <Problem>{error}</Problem>
      {!one.owner && (
        <>
          <details className="block" open={one.stories.length === 0 || undefined}>
            <summary>{t.collections.choose}</summary>
            {every?.length === 0 && <p>{t.memories.empty}</p>}
            <ul className="list">
              {every?.map((m) => (
                <li key={m.id}><label className="tick"><input type="checkbox" checked={inside.has(m.id)} disabled={busy} onChange={() => flip('memories', m.id, !inside.has(m.id))} />
                  <span>{called(t, m)}<small>{m.when || day(language, m.recorded_at)}</small></span></label></li>
              ))}
            </ul>
          </details>
          <section className="block">
            <h2>{t.people.whoHears}</h2>
            {one.people.length === 0 ? <p>{t.people.onlyYou} <a className="link" href="#/people">{t.people.invite}</a></p> : <p>{t.collections.hearsLead}</p>}
            <ul className="list">
              {one.people.map((p) => <li key={p.id}><label className="tick"><input type="checkbox" checked={p.open} disabled={busy} onChange={() => flip('people', p.id, !p.open)} /><b>{p.name}</b></label></li>)}
            </ul>
          </section>
          <section className="block">
            <Form onSubmit={() => run(async () => put(await api<One>('PATCH', `/collections/${id}`, { title })))}>
              <label>{t.collections.name}<input name="title" required maxLength={100} value={title} onChange={(e) => setTitle(e.target.value)} /></label>
              <button className="quiet" disabled={busy || !title.trim() || title.trim() === one.title}>{t.profile.save}</button>
            </Form>
          </section>
          <div className="block">
            {leaving ? (
              <div className="panel">
                <p>{t.collections.removeLead}</p>
                <p className="row"><button className="danger" disabled={busy} onClick={() => run(async () => { await api('DELETE', `/collections/${id}`); location.hash = '#/collections' })}>{t.collections.remove}</button><button className="link" onClick={() => setLeaving(false)}>{t.confirm.cancel}</button></p>
              </div>
            ) : <button className="link" onClick={() => setLeaving(true)}>{t.collections.remove}</button>}
          </div>
        </>
      )}
      {one.owner ? <p className="links"><a className="link" href={`#/person/${one.owner.id}`}>{t.people.toPerson} {one.owner.name}</a></p> : back}
    </section>
  )
}

/** On the page of a story: which collections it is in. */
export function InCollections({ t, memory, onChange }: { t: Text; memory: string; onChange: () => void }) {
  const [all, setAll] = useState<All | null>(null)
  const { busy, error, run } = useAction(t)
  const load = useCallback(async () => setAll(await api<All>('GET', '/collections')), [])
  useEffect(() => { load().catch(() => {}) }, [load])
  if (!all) return null
  const mine = all.mine
  const count = mine.filter((c) => c.memories.includes(memory)).length
  const flip = (c: Mine) => run(async () => { await api(c.memories.includes(memory) ? 'DELETE' : 'PUT', `/collections/${c.id}/memories/${memory}`); await load(); onChange() })
  return (
    <details className="collected">
      <summary>{t.collections.title}{count > 0 && `: ${count}`}</summary>
      <ul className="list">
        {mine.map((c) => (
          <li key={c.id}>
            <label className="tick"><input type="checkbox" checked={c.memories.includes(memory)} disabled={busy} onChange={() => flip(c)} /><span>{c.title}{c.people.length > 0 && <small>{t.collections.hears}: {c.people.join(', ')}</small>}</span></label>
            <a className="link" href={`#/collection/${c.id}`}>{t.collections.look}</a>
          </li>
        ))}
      </ul>
      <Problem>{error}</Problem>
      <h3>{t.collections.fresh}</h3>
      <NewCollection t={t} memory={memory} taken={mine.map((c) => c.title)} onMade={() => { run(load) }} />
    </details>
  )
}
