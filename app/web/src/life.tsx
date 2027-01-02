import { useCallback, useEffect, useState } from 'react'
import { api, type AboutLine, type Memory, type Relative } from './api.ts'
import { Form, Problem, useAction } from './parts.tsx'
import { useFresh } from './people.tsx'
import { applyDictated, DictateButton, Notes, NotesHeard, settleDictated, SpeakNote } from './notes.tsx'
import { fillStory } from './memories.tsx'
import { SaidBy } from './said.tsx'
import { clock } from './tell.tsx'
import type { Language, Text } from './text.ts'
import { finishAt } from './way.ts'

const day = (language: Language, at: string) => new Intl.DateTimeFormat(language, { dateStyle: 'long' }).format(new Date(at))
const called = (t: Text, m: { title: string }) => m.title || t.memories.untitled

// ---- The line of life

type Placed = {
  from: number
  to: number
  story: { id: string; title: string; when: string; from_story: boolean; duration_ms?: number; people?: string[]; places?: string[] } | null
  line: AboutLine | null
}
type Undated = { id: string; title: string; recorded_at: string; when: string; version: number }
type Named = { name: string; note: string; stories: { id: string; title: string }[] }
type Life = { born: number | null; placed: Placed[]; undated: Undated[]; people: Named[]; places: Named[] }

/** When did it happen? A year, a decade, or an age: whatever is easier to remember. */
function When({ t, language, story, onSaved }: { t: Text; language: Language; story: Undated; onSaved: () => Promise<void> }) {
  const [when, setWhen] = useState(story.when)
  const { busy, error, run } = useAction(t)
  return (
    <li className="pastel pastel-cream">
      <span><a className="link" href={`#/memory/${story.id}`}><b>{called(t, story)}</b></a><small>{t.life.recorded} {day(language, story.recorded_at)}</small></span>
      <Form onSubmit={() => run(async () => { await api('PATCH', `/memories/${story.id}`, { version: story.version, when }); settleDictated(); await onSaved() })}>
        <span className="row"><input name="when" aria-label={t.life.when} maxLength={60} value={when} placeholder={t.life.whenExample} onChange={(e) => setWhen(e.target.value)} /><button className="quiet" disabled={busy || when.trim() === story.when}>{t.tell.done}</button></span>
        <DictateButton t={t} place={`#/about/life|date.${story.id}.when`} home={`memory:${story.id}:when`} accept={(w) => fillStory(story.id, 'when', w ?? when)} compact hasText={Boolean(when.trim())} onText={(w, m) => setWhen((prev) => applyDictated(prev, w, m).slice(0, 60))} />
        {story.when && when === story.when && <small>{t.life.unclear}</small>}
        <Problem>{error}</Problem>
      </Form>
    </li>
  )
}

const normName = (v: string) => v.toLowerCase().replaceAll('ё', 'е').replace(/[^\p{L}\p{N}\s]+/gu, ' ').replace(/\s+/g, ' ').trim()

function findInTree(name: string, tree: Relative[]): Relative | null {
  const words = normName(name).split(' ').filter((w) => w.length >= 3)
  if (!words.length) return null
  for (const r of tree) {
    const rn = normName(r.name)
    if (!rn) continue
    if (rn === normName(name)) return r
    const rWords = rn.split(' ').filter((w) => w.length >= 3)
    const matched = words.some((w) => rWords.some((rw) => rw.startsWith(w.slice(0, Math.max(3, w.length - 1))) || w.startsWith(rw.slice(0, Math.max(3, rw.length - 1)))))
    if (matched) return r
  }
  return null
}

function Cloud({ t, title, hint, tone, list, tree, onShowInTree }: { t: Text; title: string; hint: string; tone: string; list: Named[]; tree?: Relative[]; onShowInTree?: (relId: string) => void }) {
  const [picked, setPicked] = useState<string | null>(null)
  if (!list.length) return null
  const active = list.find((p) => p.name === picked) ?? null
  const activeInTree = active && tree?.length ? findInTree(active.name, tree) : null
  const openTree = (relId: string) => {
    if (onShowInTree) onShowInTree(relId)
    else location.hash = `#/about/tree/${relId}`
  }
  return (
    <section className={`page-block pastel ${tone}`}>
      <h2>{title}</h2>
      <p className="hint after" style={{ marginBottom: '0.7rem' }}>{hint}</p>
      <div className="cloud-tags">
        {list.map((p) => (
          <button key={p.name} type="button" className={`cloud-btn${picked === p.name ? ' active' : ''}`} onClick={() => setPicked(picked === p.name ? null : p.name)}>
            <span>{p.name}</span>
            <span className="cloud-count">{p.stories.length}</span>
          </button>
        ))}
      </div>
      {active && (
        <div className="rel-detail">
          <div className="rel-detail-head">
            <div>
              <h3>{active.name}</h3>
              {active.note && <small>{active.note}</small>}
              <p className="hint after">{t.life.storiesWith}</p>
            </div>
            <button type="button" className="link" onClick={() => setPicked(null)}>{t.life.hide}</button>
          </div>
          {activeInTree && (
            <p className="row" style={{ marginTop: 0, marginBottom: '0.75rem' }}>
              <button type="button" className="choice-btn voice small-choice" onClick={() => openTree(activeInTree.id)}>
                {t.life.showInTree} ({activeInTree.label || t.tree.roles[activeInTree.role]}) »
              </button>
            </p>
          )}
          <ul className="rel-stories-list">
            {active.stories.map((m) => (
              <li key={m.id}><a href={`#/memory/${m.id}`}><span>{called(t, m)}</span><span>»</span></a></li>
            ))}
          </ul>
        </div>
      )}
    </section>
  )
}

// Every decade pairs an outer background with a DIFFERENT inner card tone so cards never blend into their container,
// and all events inside the same decade share one consistent color.
const DECADE_PAIRS: [string, string][] = [
  ['pastel-sky', 'pastel-cream'],
  ['pastel-mint', 'pastel-peach'],
  ['pastel-cream', 'pastel-mint'],
  ['pastel-lavender', 'pastel-sky'],
  ['pastel-peach', 'pastel-lavender'],
]

/** Embeddable Timeline of Life view, used both inside "About me" tabs and on `#/life`. */
export function LifeView({ t, language, showAboutHint = true, onShowInTree }: { t: Text; language: Language; showAboutHint?: boolean; onShowInTree?: (relId: string) => void }) {
  const [life, setLife] = useState<Life | null>(null)
  const [tree, setTree] = useState<Relative[]>([])
  const [era, setEra] = useState<number | 'all'>('all')
  const { error, run } = useAction(t)
  const load = useCallback(async () => {
    const [l, tr] = await Promise.all([
      api<Life>('GET', '/life'),
      api<{ items: Relative[] }>('GET', '/me/tree').catch(() => ({ items: [] })),
    ])
    setLife(l)
    setTree(tr.items)
  }, [])
  useEffect(() => { run(load) }, [load])
  if (!life) return <Problem>{error}</Problem>
  const { born, placed, undated } = life
  const decades = new Map<number, Placed[]>()
  for (const x of placed) { const d = Math.floor(x.from / 10) * 10; decades.set(d, [...(decades.get(d) ?? []), x]) }
  const decadeList = [...decades]
  const years = (n: number) => new Intl.NumberFormat(language, { style: 'unit', unit: 'year', unitDisplay: 'long' }).format(n)
  const age = (x: Placed) => (x.story && born !== null && x.from === x.to && x.from > born && !new RegExp(`(?<!\\d)${x.from - born}(?!\\d)`).test(x.story.when) ? `${t.life.age} ${years(x.from - born)}` : '')
  const words = (x: Placed) => [x.story!.when !== String(x.from) && x.story!.when, age(x)].filter(Boolean).join(' · ')
  const visible = era === 'all' ? decadeList : decadeList.filter(([d]) => d === era)

  return (
    <div className="page-blocks">
      {decadeList.length > 1 && (
        <div className="era-nav" role="navigation" aria-label={t.life.title}>
          <button type="button" className={`era-pill${era === 'all' ? ' active' : ''}`} onClick={() => setEra('all')}>{t.life.allYears}</button>
          {decadeList.map(([d]) => (
            <button key={d} type="button" className={`era-pill${era === d ? ' active' : ''}`} onClick={() => setEra(d)}>{d}{t.life.decade}</button>
          ))}
        </div>
      )}
      {placed.length === 0 && <section className="page-block pastel pastel-sky"><p>{t.life.empty}</p></section>}
      {visible.map(([decade, items], i) => {
        const [outerTone, cardTone] = DECADE_PAIRS[i % DECADE_PAIRS.length]!
        return (
        <section key={decade} className={`page-block pastel ${outerTone} decade`}>
          <div className="decade-head">
            <span className="decade-badge">{decade}{t.life.decade}</span>
          </div>
          <ol className="trunk">
            {items.map((x) => {
              const span = x.from === x.to ? String(x.from) : `${x.from}–${x.to}`
              if (x.story) {
                const sub = words(x)
                const dur = x.story.duration_ms ? clock(x.story.duration_ms) : ''
                return (
                  <li key={x.story.id}>
                    <span className="trunk-node" aria-hidden="true" />
                    <a className={`life-card story-leaf pastel ${cardTone}`} href={`#/memory/${x.story.id}`}>
                      <div className="life-card-top">
                        <span className="life-year">{span}</span>
                        {sub && <span className="life-age-tag">{sub}</span>}
                      </div>
                      <p className="life-title">{called(t, x.story)} <span className="life-go" aria-hidden="true">»</span></p>
                      {dur && <p className="hint after">{t.life.voiceStory} · {dur}</p>}
                      {Boolean(x.story.people?.length || x.story.places?.length) && (
                        <div className="life-tags">
                          {x.story.people?.map((p) => <span key={`p-${p}`} className="life-tag">{p}</span>)}
                          {x.story.places?.map((p) => <span key={`pl-${p}`} className="life-tag">{p}</span>)}
                        </div>
                      )}
                    </a>
                  </li>
                )
              }
              return (
                <li key={`${x.line!.kind}${x.from}${x.line!.text}`}>
                  <span className="trunk-node milestone" aria-hidden="true" />
                  <div className={`life-card milestone-leaf pastel ${cardTone}`}>
                    <div className="life-card-top">
                      <span className="life-year">{span}</span>
                      <span className="life-age-tag">{t.life.milestoneBadge}</span>
                    </div>
                    <p className="life-title">{t.about.kinds[x.line!.kind]}</p>
                    <p className="said" style={{ margin: 0 }}>{x.line!.text}</p>
                  </div>
                </li>
              )
            })}
          </ol>
        </section>
        )
      })}
      {born === null && showAboutHint && <section className="page-block pastel pastel-sky"><p>{t.life.noBirth} <a className="link" href="#/about">{t.about.title}</a></p></section>}
      {undated.length > 0 && (
        <section className="page-block">
          <h2>{t.life.when}</h2>
          <p>{t.life.undatedLead}</p>
          <ul className="list rows undated">{undated.map((m) => <When key={`${m.id}${m.version}`} t={t} language={language} story={m} onSaved={load} />)}</ul>
        </section>
      )}
      <Cloud t={t} title={t.home.names} hint={t.life.peopleHint} tone="pastel-cream" list={life.people} tree={tree} onShowInTree={onShowInTree} />
      <Cloud t={t} title={t.home.places} hint={t.life.placesHint} tone="pastel-sky" list={life.places} />
    </div>
  )
}

export function LifePage({ t, language }: { t: Text; language: Language }) {
  return (
    <section>
      <h1>{t.life.title}</h1>
      <p className="lead">{t.life.lead}</p>
      <LifeView t={t} language={language} />
      <p className="links"><a className="link" href="#/about">{t.about.title}</a> <a className="link" href="#/memories">{t.memories.back}</a></p>
    </section>
  )
}

// ---- Collections

type Mine = { id: string; title: string; memories: string[]; people: string[] }
type Theirs = { id: string; title: string; owner: { id: string; name: string }; stories: number }
type All = { mine: Mine[]; shared: Theirs[] }
type One = { id: string; title: string; description?: string; owner: { id: string; name: string } | null; stories: { id: string; title: string; recorded_at: string; when: string; heard: boolean }[]; people: { id: string; name: string; open: boolean }[] }

function NewCollection({ t, taken, memory, onMade }: { t: Text; taken: string[]; memory?: string; onMade: (id: string) => void }) {
  const [title, setTitle] = useState('')
  const { busy, error, run } = useAction(t)
  const make = (name: string) => run(async () => {
    const { id } = await api<One>('POST', '/collections', { title: name, ...(memory ? { memory } : {}) })
    settleDictated((home) => home.replace('collection:new:', `collection:${id}:`))
    onMade(id)
    setTitle('')
  })
  const ideas = t.collections.ideas.filter((x) => !taken.includes(x))
  return (
    <>
      <p className="row ideas-row">{ideas.map((x) => <button key={x} type="button" className="provider" disabled={busy} onClick={() => make(x)}>{x}</button>)}</p>
      <Form onSubmit={() => make(title)}>
        <label>{t.collections.own}<input name="collection" required maxLength={100} value={title} onChange={(e) => setTitle(e.target.value)} /></label>
        <DictateButton t={t} place="title" home="collection:new:title" compact hasText={Boolean(title.trim())} onText={(w, m) => setTitle((prev) => applyDictated(prev, w, m).slice(0, 100))} />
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
      <div className="page-blocks">
        {all.mine.length > 0 && (
          <section className="page-block pastel pastel-cream">
            <ul className="list memories">
              {all.mine.map((c) => (
                <li key={c.id}><a className="go" href={`#/collection/${c.id}`}>
                  <span><b>{c.title}</b><small>{t.home.stories}: {c.memories.length}{c.people.length > 0 && ` · ${t.collections.hears}: ${c.people.join(', ')}`}</small></span>
                </a></li>
              ))}
            </ul>
          </section>
        )}
        <section className="page-block">
          <h2>{t.collections.fresh}</h2>
          <NewCollection t={t} taken={all.mine.map((c) => c.title)} onMade={(id) => { location.hash = `#/collection/${id}` }} />
        </section>
        <SharedCollections t={t} />
      </div>
      <p className="links"><a className="link" href="#/memories">{t.memories.back}</a></p>
    </section>
  )
}

/** Collections that people close to this person have opened to them. */
export function SharedCollections({ t, person }: { t: Text; person?: string }) {
  const [all] = useFresh<All>('/collections')
  const list = all?.shared.filter((c) => !person || c.owner.id === person) ?? []
  return list.length === 0 ? null : (
    <section className="page-block">
      <h2>{t.collections.shared}</h2>
      <ul className="list memories rows">
        {list.map((c) => <li key={c.id} className="pastel pastel-cream"><a className="go" href={`#/collection/${c.id}`}><span>{!person && <b>{c.owner.name}</b>}<span className="said">{c.title}</span><small>{t.home.stories}: {c.stories}</small></span></a></li>)}
      </ul>
    </section>
  )
}

const DESC_MAX_MS = 2 * 60_000

export function CollectionPage({ t, language, id, able }: { t: Text; language: Language; id: string; able: boolean }) {
  const [one, setOne] = useState<One | null>(null)
  const [every, setEvery] = useState<Memory[] | null>(null)
  const [title, setTitle] = useState('')
  const [description, setDescription] = useState('')
  const [saved, setSaved] = useState(false)
  const [spoken, setSpoken] = useState(0)
  const [leaving, setLeaving] = useState(false)
  const { busy, error, run } = useAction(t)
  const put = (c: One) => { setOne(c); setTitle(c.title); setDescription(c.description ?? '') }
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
  const saveDetails = () => run(async () => {
    put(await api<One>('PATCH', `/collections/${id}`, { title, description }))
    settleDictated()
    setSaved(true)
  })
  const inside = new Set(one.stories.map((m) => m.id))
  const dirty = title.trim() !== one.title || description.trim() !== (one.description ?? '')
  return (
    <section className="wide">
      <h1>{one.title} <SaidBy t={t} beside={`collection:${id}`} field="title" /></h1>
      {one.owner && <p>{t.people.tells} <a className="link" href={`#/person/${one.owner.id}`}><b>{one.owner.name}</b></a></p>}
      {one.description && <p className="story-desc">{one.description}</p>}
      {one.owner && <NotesHeard t={t} of={id} />}
      <Problem>{error}</Problem>

      <div className="page-blocks">
        <section className={one.owner ? 'page-block pastel pastel-mint' : 'page-block pastel pastel-cream'}>
          <h2>{t.collections.inCollection}{one.stories.length > 0 && ` (${one.stories.length})`}</h2>
          {one.stories.length === 0 ? <p>{one.owner ? t.people.noStories : t.collections.empty}</p> : (
            <ul className="list memories">
              {one.stories.map((m) => (
                <li key={m.id}><a className="go" href={`#/memory/${m.id}`}>
                  <span><b>{called(t, m)}</b><small>{m.when || day(language, m.recorded_at)}</small>{!m.heard && <span className="new">{t.people.fresh}</span>}</span>
                </a></li>
              ))}
            </ul>
          )}
        </section>

        {!one.owner && (
          <>
            <section className="page-block">
              <h2>{t.collections.choose}</h2>
              {every?.length === 0 ? <p>{t.memories.empty}</p> : (
                <ul className="list">
                  {every?.map((m) => (
                    <li key={m.id}><label className="tick"><input type="checkbox" checked={inside.has(m.id)} disabled={busy} onChange={() => flip('memories', m.id, !inside.has(m.id))} />
                      <span>{called(t, m)}<small>{m.when || day(language, m.recorded_at)}</small></span></label></li>
                  ))}
                </ul>
              )}
            </section>

            <section className="page-block pastel pastel-mint">
              <h2>{t.people.whoHears}</h2>
              {one.people.length === 0 ? <p>{t.people.onlyYou} <a className="link" href="#/people">{t.people.invite}</a></p> : <p>{t.collections.hearsLead}</p>}
              <ul className="list">
                {one.people.map((p) => <li key={p.id}><label className="tick"><input type="checkbox" checked={p.open} disabled={busy} onChange={() => flip('people', p.id, !p.open)} /><b>{p.name}</b></label></li>)}
              </ul>
            </section>

            <section className="page-block pastel pastel-sky">
              <h2>{t.collections.settingsTitle}</h2>
              <Form onSubmit={saveDetails}>
                <label>{t.collections.name}<input name="title" required maxLength={100} value={title} onChange={(e) => { setTitle(e.target.value); setSaved(false) }} /></label>
                <DictateButton t={t} place="title" home={`collection:${id}:title`} compact hasText={Boolean(title.trim())} onText={(w, m) => { setTitle((prev) => applyDictated(prev, w, m).slice(0, 100)); setSaved(false) }} />
                <label>{t.collections.description}<textarea name="description" maxLength={2000} rows={3} value={description} placeholder={t.collections.descriptionPlaceholder} onChange={(e) => { setDescription(e.target.value); setSaved(false) }} /></label>
                <SpeakNote t={t} kind="collection" of={id} longest={DESC_MAX_MS} hasText={Boolean(description.trim())} able={able} first={t.memories.aboutVoice} onSent={() => setSpoken((n) => n + 1)}
                  before={async () => { if (description.trim() !== (one.description ?? '').trim()) put(await api<One>('PATCH', `/collections/${id}`, { description })) }} />
                <Notes t={t} kind="collection" of={id} able={able} version={spoken} onText={() => run(async () => { const c = await api<One>('GET', `/collections/${id}`); setOne(c); setDescription(c.description ?? '') })}
                  onWrite={() => document.querySelector<HTMLTextAreaElement>('[name=description]')?.focus()} />
                <p className="row"><button className="main" disabled={busy || !title.trim() || !dirty}>{t.profile.save}</button> <span role="status">{saved ? t.profile.saved : ''}</span></p>
              </Form>
            </section>

            <section className="page-block pastel pastel-coral">
              <h2>{t.collections.remove}</h2>
              <p>{t.collections.removeLead}</p>
              {leaving ? (
                <div className="confirm-inline">
                  <p><b>{t.collections.removeConfirm}</b></p>
                  <p className="row">
                    <button type="button" className="danger" disabled={busy} onClick={() => run(async () => { await api('DELETE', `/collections/${id}`); finishAt('#/collections') })}>{t.collections.removeFinal}</button>
                    <button type="button" className="quiet" disabled={busy} onClick={() => setLeaving(false)}>{t.confirm.cancel}</button>
                  </p>
                </div>
              ) : (
                <button type="button" className="quiet" disabled={busy} onClick={() => setLeaving(true)}>{t.collections.remove}</button>
              )}
            </section>
          </>
        )}
      </div>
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
    <div className="section-sub collected">
      <h3>{t.collections.title}{count > 0 && `: ${count}`}</h3>
      {mine.length > 0 && (
        <ul className="list">
          {mine.map((c) => (
            <li key={c.id}>
              <label className="tick"><input type="checkbox" checked={c.memories.includes(memory)} disabled={busy} onChange={() => flip(c)} /><span>{c.title}{c.people.length > 0 && <small>{t.collections.hears}: {c.people.join(', ')}</small>}</span></label>
              <a className="link" href={`#/collection/${c.id}`}>{t.collections.look}</a>
            </li>
          ))}
        </ul>
      )}
      <Problem>{error}</Problem>
      {mine.length > 0 ? (
        <details className="sub-details">
          <summary>{t.collections.fresh}</summary>
          <NewCollection t={t} memory={memory} taken={mine.map((c) => c.title)} onMade={() => { run(load) }} />
        </details>
      ) : (
        <>
          <h4>{t.collections.fresh}</h4>
          <NewCollection t={t} memory={memory} taken={mine.map((c) => c.title)} onMade={() => { run(load) }} />
        </>
      )}
    </div>
  )
}
