import { useCallback, useEffect, useRef, useState } from 'react'
import { api, type Memory, type Sign, type User } from './api.ts'
import { InCollections } from './life.tsx'
import { day, Icon, nameOf, OnTheWay, Talk, weight } from './memories.tsx'
import { TakeAll } from './own.tsx'
import { applyDictated, DictateButton } from './notes.tsx'
import { FACES, Problem, useAction, voiceTime } from './parts.tsx'
import { Listeners } from './people.tsx'
import { useStories } from './stories.ts'
import { clock } from './tell.tsx'
import type { Language, Text } from './text.ts'
import { EVERYTHING, looked, sameTheme, Themes, type Look } from './themes.tsx'

export type Item = {
  id: string; title: string; description: string; when: string; recorded_at: string; circle: string | null
  kind: 'audio' | 'video'; recordings: number; duration_ms: number; size: number; participants: string[]
  questions: { waiting: number; close: number; assistant: number }
  people: { id: string; name: string; heard: boolean; sign: Sign | null }[]
  themes: string[]
  collections: { id: string; title: string }[]
  found: string
}
const KINDS = ['all', 'waiting', 'open', 'closed', 'together', 'loose', 'unthemed'] as const
const SORTS = ['new', 'old', 'long'] as const
type Found = { total: number; voice_ms: number; counts: Record<Look['show'], number>; themes: { name: string; count: number }[]; next: number | null; items: Item[] }

export const search = (body: object) => api<Found>('POST', '/memories/search', body)

/** What was looked for stands out in the words that were found. */
function Marked({ text, look }: { text: string; look: string }) {
  const plain = (x: string) => x.toLowerCase().replaceAll('ё', 'е')
  const words = plain(look).split(/\s+/).filter(Boolean).map((w) => w.replace(/[.*+?^${}()|[\]\\]/g, '\\$&'))
  if (!words.length) return <>{text}</>
  const parts: { text: string; hit: boolean }[] = []
  let from = 0
  for (const m of plain(text).matchAll(new RegExp(words.join('|'), 'g'))) {
    parts.push({ text: text.slice(from, m.index), hit: false }, { text: text.slice(m.index, m.index + m[0].length), hit: true })
    from = m.index + m[0].length
  }
  parts.push({ text: text.slice(from), hit: false })
  return <>{parts.map((p, i) => (p.hit ? <mark key={i}>{p.text}</mark> : p.text))}</>
}

function Card({ t, user, language, item, look, theme, onTheme, onChanged }: { t: Text; user: User; language: Language; item: Item; look: string; theme: string; onTheme: (name: string) => void; onChanged: (id: string) => void }) {
  const [managing, setManaging] = useState(false)
  const open = useRef(item.people.length)
  const s = t.shelf
  const q = item.questions
  return (
    <li className="shelf-item pastel pastel-cream">
      <h2><a href={`#/memory/${item.id}`}><Icon kind={item.kind} /><span><Marked text={nameOf(t, item)} look={look} /></span></a></h2>
      <p className="shelf-when">{item.when && <><b><Marked text={item.when} look={look} /></b> · {t.life.recorded} </>}{day(language, item.recorded_at)}{item.circle && <> · <a className="link" href={`#/circle/${item.circle}`}>{t.circle.one}</a></>}</p>
      {item.description && <p className="shelf-about"><Marked text={item.description} look={look} /></p>}
      {item.found && <p className="shelf-found">«<Marked text={item.found} look={look} />»</p>}
      {item.themes.length > 0 && <p className="part-chips theme-links"><b>{t.themes.title}:</b>{item.themes.map((x) => <button key={x} type="button" className={`part-chip${sameTheme(x, theme) ? ' active' : ''}`} aria-pressed={sameTheme(x, theme)} onClick={() => onTheme(x)}><Marked text={x} look={look} /></button>)}</p>}
      <dl className="shelf-facts">
        <div><dt>{s.lasts}</dt><dd>{item.duration_ms ? clock(item.duration_ms) : '…'}<small>{s.recordings}: {item.recordings} · {weight(language, item.size)}</small></dd></div>
        <div className={q.waiting ? 'waits' : undefined}><dt>{s.questions}</dt><dd>{q.waiting + q.close + q.assistant}<small>{[q.waiting && <b key="w">{s.wait}: {q.waiting}</b>, q.close && `${s.fromClose}: ${q.close}`, q.assistant && `${s.fromHelper}: ${q.assistant}`].filter(Boolean).flatMap((x, i) => (i ? [' · ', x] : [x]))}</small></dd></div>
        <div><dt>{s.openTo}</dt><dd>{item.people.length || s.onlyYou}<small>{item.people.map((p) => <span key={p.id} className="shelf-person">{p.name}{p.sign ? ` ${FACES[p.sign]}` : ''} · {p.heard ? t.people.heard : t.people.notHeard}</span>)}</small></dd></div>
        <div><dt>{t.collections.title}</dt><dd>{item.collections.length || s.none}<small>{item.collections.map((c) => <a key={c.id} className="link" href={`#/collection/${c.id}`}>{c.title}</a>)}</small></dd></div>
      </dl>
      {item.participants.length > 0 && <p className="shelf-with"><b>{t.memories.participantsHeader}:</b> {item.participants.join(', ')}</p>}
      <p className="shelf-actions">
        <a className="main button" href={`#/memory/${item.id}`}>{q.waiting ? s.answer : s.look}</a>
        <a className="speak-go button" href={`#/answer/${item.id}`}><Icon kind="audio" />{s.add}</a>
        <a className="quiet button" href={`#/talk/${item.id}`}><Talk />{t.memories.continueTalk}</a>
        <button className="quiet" aria-expanded={managing} onClick={() => setManaging(!managing)}>{managing ? s.done : s.manage}</button>
      </p>
      {managing && (
        <div className="shelf-manage">
          <Listeners t={t} user={user} memory={item.id} onChange={(n) => { if (n !== open.current) { open.current = n; onChanged(item.id) } }} />
          <section className="story-section"><Themes t={t} memory={item.id} onChange={() => onChanged(item.id)} /></section>
          <section className="story-section"><InCollections t={t} memory={item.id} onChange={() => onChanged(item.id)} /></section>
        </div>
      )}
    </li>
  )
}

function Deleted({ t, language, onBack }: { t: Text; language: Language; onBack: () => void }) {
  const [gone, setGone] = useState<Memory[]>([])
  const { busy, error, run } = useAction(t)
  const load = useCallback(async () => setGone((await api<{ items: Memory[] }>('GET', '/memories?deleted=true&limit=100')).items), [])
  useEffect(() => { run(load) }, [load])
  return gone.length === 0 ? <Problem>{error}</Problem> : (
    <section className="page-block">
      <details className="shelf-gone">
        <summary>{t.memories.deleted}: {gone.length}</summary>
        <ul className="list">
          {gone.map((m) => (
            <li key={m.id}>
              <span><b>{nameOf(t, m)}</b><small>{t.memories.erased} {day(language, m.erased_after!)}</small></span>
              <button className="quiet" disabled={busy} onClick={() => run(async () => { await api('POST', `/memories/${m.id}/restore`); await load(); onBack() })}>{t.memories.restore}</button>
            </li>
          ))}
        </ul>
        <Problem>{error}</Problem>
      </details>
    </section>
  )
}

/** "My memories": a serious page for the author, where every story has its place, its numbers, and its people. */
export function ShelfPage({ t, language, user }: { t: Text; language: Language; user: User }) {
  const [look, setLook] = useState(looked.last)
  const [found, setFound] = useState<Found | null>(null)
  const [totalVoice, setTotalVoice] = useState<number | null>(null)
  const [version, setVersion] = useState(0)
  const { arrived } = useStories()
  const { busy, error, run } = useAction(t)
  const latest = useRef(0)
  const s = t.shelf
  useEffect(() => {
    looked.last = look
    // Only the answer to the last question is shown, however long the earlier ones take.
    const mine = ++latest.current
    const timer = setTimeout(() => run(async () => {
      const r = await search(look)
      if (latest.current === mine) {
        setFound(r)
        if (!look.text.trim() && look.show === 'all' && !look.theme) setTotalVoice(r.voice_ms)
      }
    }), found ? 350 : 0)
    return () => clearTimeout(timer)
  }, [look, version, arrived])
  const more = () => run(async () => {
    const mine = latest.current
    const r = await search({ ...look, skip: found!.next })
    if (latest.current === mine) setFound((cur) => ({ ...r, items: [...cur!.items, ...r.items.filter((x) => !cur!.items.some((y) => y.id === x.id))] }))
  })
  // While a story is being looked after, it stays where it is, even if it no longer suits the choice above.
  const again = (id: string) => run(async () => {
    const [fresh] = (await search({ only: id })).items
    if (fresh) setFound((cur) => cur && { ...cur, items: cur.items.map((x) => (x.id === id ? { ...fresh, found: x.found } : x)) })
  })
  const nothing = found?.total === 0 && !look.text && look.show === 'all' && !look.theme
  const filtered = Boolean(look.text.trim()) || look.show !== 'all' || Boolean(look.theme)
  const flip = (theme: string) => setLook({ ...look, theme: sameTheme(theme, look.theme) ? '' : theme })
  const themes = found && (look.theme && !found.themes.some((x) => sameTheme(x.name, look.theme)) ? [{ name: look.theme, count: 0 }, ...found.themes] : found.themes)
  return (
    <>
      <h1>{t.memories.title}</h1>
      <div className="page-blocks">
        {found && (
          <div className="tiles shelf-stats">
            <button type="button" className="tile" onClick={() => setLook({ ...EVERYTHING, sort: look.sort })}>
              <b>{found.counts.all}</b><span>{t.home.stories}</span>
            </button>
            <div className="tile">
              <b>{voiceTime(t, totalVoice ?? found.voice_ms)}</b><span>{t.home.voice}</span>
            </div>
            <button type="button" className="tile tile-mint" onClick={() => setLook({ ...look, show: look.show === 'open' ? 'all' : 'open' })}>
              <b>{found.counts.open}</b><span>{s.kinds.open}</span>
            </button>
            <button type="button" className={found.counts.waiting > 0 ? 'tile tile-coral' : 'tile'} onClick={() => setLook({ ...look, show: look.show === 'waiting' ? 'all' : 'waiting' })}>
              <b>{found.counts.waiting}</b><span>{t.home.questionsWaiting}</span>
            </button>
          </div>
        )}
        <section className="page-block shelf-search">
          <label>{s.search}<input type="search" name="search" maxLength={100} value={look.text} placeholder={s.example} onChange={(e) => setLook({ ...look, text: e.target.value })} /></label>
          <DictateButton t={t} place="#/stories|search" compact hasText={Boolean(look.text.trim())} onText={(w, m) => setLook((cur) => ({ ...cur, text: applyDictated(cur.text, w, m).slice(0, 100) }))} />
          <p className="hint after">{s.hint}</p>
          <div className="part-chips" role="group" aria-label={s.filter}>
            {KINDS.filter((k) => k === 'all' || k === look.show || found?.counts[k]).map((k) => (
              <button key={k} className={`part-chip${look.show === k ? ' active' : ''}`} aria-pressed={look.show === k} onClick={() => setLook({ ...look, show: k })}>{s.kinds[k]}{found && `: ${found.counts[k]}`}</button>
            ))}
          </div>
          {Boolean(themes?.length) && (
            <div className="topic-part pastel pastel-mint shelf-themes">
              <h2>{t.themes.title}</h2>
              <div className="part-chips" role="group" aria-label={t.themes.title}>
                {themes!.map((x) => { const on = sameTheme(x.name, look.theme); return <button key={x.name} className={`part-chip${on ? ' active' : ''}`} aria-pressed={on} onClick={() => flip(x.name)}>{x.name}: {x.count}</button> })}
                {look.theme && <button className="part-chip" onClick={() => setLook({ ...look, theme: '' })}>{t.themes.every}</button>}
              </div>
            </div>
          )}
          <div className="shelf-bar">
            <label className="shelf-sort">{s.sort}<select name="sort" value={look.sort} onChange={(e) => setLook({ ...look, sort: e.target.value as Look['sort'] })}>{SORTS.map((k) => <option key={k} value={k}>{s.sorts[k]}</option>)}</select></label>
            {filtered && found && <p className="shelf-found-count" role="status">{found.total === 0 ? s.nothing : <>{t.home.stories}: <b>{found.total}</b></>}</p>}
          </div>
        </section>
        <OnTheWay t={t} />
        <Problem>{error}</Problem>
        {found && (
          <section>
            {nothing && <p className="shelf-sum" role="status">{t.memories.empty}</p>}
            {nothing && <p className="row"><a className="speak-go button" href="#/tell/audio">{t.memories.byVoice}</a></p>}
            {found.total === 0 && !nothing && <p className="row"><button className="quiet" onClick={() => setLook({ ...EVERYTHING, sort: look.sort })}>{s.reset}</button></p>}
            <ul className="shelf">{found.items.map((x) => <Card key={x.id} t={t} user={user} language={language} item={x} look={look.text} theme={look.theme} onTheme={flip} onChanged={again} />)}</ul>
            {found.next !== null && <p className="row"><button className="quiet" disabled={busy} onClick={more}>{t.log.more}</button></p>}
          </section>
        )}
        <Deleted t={t} language={language} onBack={() => setVersion((n) => n + 1)} />
        {Boolean(found?.items.length) && <TakeAll t={t} user={user} />}
      </div>
      <p className="links"><a className="link" href="#/memories">{t.home.archive}</a></p>
    </>
  )
}
