import { useEffect, useState } from 'react'
import { api, ApiFailure, type About, type AboutLine, type Relative, type User } from './api.ts'
import { useAwake } from './awake.ts'
import { LifeView } from './life.tsx'
import { PaperText, usePaper, versionOf } from './papers.tsx'
import { Form, Problem, useAction } from './parts.tsx'
import { recordShort } from './recorder.ts'
import { hashOf } from './stories.ts'
import { clock, Live, reason } from './tell.tsx'
import type { Language, Text } from './text.ts'
import { FamilyTree } from './tree.tsx'
import { DictateButton, Notes, settleDictated } from './notes.tsx'
import { Deck } from './voice.tsx'
import { Confirm, useGuarded } from './ways.tsx'

// ---- About oneself

const KINDS: AboutLine['kind'][] = ['born', 'parents', 'grew', 'lived', 'family', 'studied', 'worked', 'served', 'languages', 'loves', 'travelled', 'proud', 'dream', 'other']

const CHAPTERS: { key: keyof Text['about']['chapters']; tone: string; kinds: AboutLine['kind'][] }[] = [
  { key: 'roots', tone: 'pastel-cream', kinds: ['born', 'parents', 'grew'] },
  { key: 'path', tone: 'pastel-sky', kinds: ['lived', 'studied', 'worked', 'served'] },
  { key: 'family', tone: 'pastel-mint', kinds: ['family'] },
  { key: 'soul', tone: 'pastel-lavender', kinds: ['loves', 'travelled', 'languages', 'proud', 'dream', 'other'] },
]

const GREETING_MAX_MS = 60_000

function initialsOf(name: string) {
  const parts = name.trim().split(/\s+/).filter(Boolean)
  if (!parts.length) return 'V'
  return parts.slice(0, 2).map((p) => p[0]!.toUpperCase()).join('')
}

function Line({ t, line }: { t: Text; line: AboutLine }) {
  return (
    <div className="fact-main">
      <div className="fact-label">{t.about.kinds[line.kind]}{line.when && <span className="fact-when">{line.when}</span>}</div>
      <p className="fact-text">{line.text}</p>
    </div>
  )
}

/** Shared view of "About me" lines shown on a close person's page. */
export const AboutLines = ({ t, items }: { t: Text; items: AboutLine[] }) => (
  <div className="fact-list">
    {items.map((x, i) => <div key={i} className="fact-card"><Line t={t} line={x} /></div>)}
  </div>
)

type Tab = 'profile' | 'life' | 'tree'

/** Unified "About me" hub: visiting card + 4 life chapters + Timeline of life + Family tree, without crowding the top menu. */
export function AboutPage({ t, user, language }: { t: Text; user: User; language: Language }) {
  const [tab, setTab] = useState<Tab>('profile')
  const [about, setAbout] = useState<About | null>(null)
  const [tree, setTree] = useState<Relative[]>([])
  const [greeting, setGreeting] = useState<{ duration_ms: number } | null>(null)
  const [greetingTick, setGreetingTick] = useState(0)
  const [liveGreeting, setLiveGreeting] = useState<Awaited<ReturnType<typeof recordShort>> | null>(null)
  const [greetingProblem, setGreetingProblem] = useState('')
  const [storiesCount, setStoriesCount] = useState<number | null>(null)
  const [open, setOpen] = useState<{ at: number; chapter: string; line: AboutLine } | null>(null)
  const [preview, setPreview] = useState(false)
  const { busy, error, run } = useAction(t)

  useEffect(() => {
    run(async () => {
      const [a, tr, gr, ov] = await Promise.all([
        api<About>('GET', '/me/about'),
        api<{ items: Relative[] }>('GET', '/me/tree').catch(() => ({ items: [] })),
        api<{ greeting: { duration_ms: number } | null }>('GET', '/me/about/greeting/meta').catch(() => ({ greeting: null })),
        api<{ mine?: { stories: number } }>('GET', '/overview').catch(() => ({ mine: undefined })),
      ])
      setAbout(a)
      setTree(tr.items)
      setGreeting(gr.greeting)
      if (ov.mine) setStoriesCount(ov.mine.stories)
    })
  }, [])

  useEffect(() => () => liveGreeting?.stop(), [liveGreeting])
  useAwake(liveGreeting !== null)

  if (!about) return <Problem>{error}</Problem>

  const put = (change: Partial<About>) => run(async () => {
    const items = (change.items ?? about.items).toSorted((a, b) => KINDS.indexOf(a.kind) - KINDS.indexOf(b.kind))
    setAbout(await api<About>('PUT', '/me/about', { shown: change.shown ?? about.shown, items }))
    if (change.items) settleDictated()
    setOpen(null)
  })

  const recordGreeting = () => run(async () => {
    setGreetingProblem('')
    try {
      setLiveGreeting(await recordShort(GREETING_MAX_MS, (s) => {
        setLiveGreeting(null)
        if (s.empty || s.duration_ms < 700) { setGreetingProblem(t.tell.emptyRecording); return }
        void run(async () => {
          const r = await api<{ greeting: { duration_ms: number } }>('POST', `/me/about/greeting?duration_ms=${Math.min(s.duration_ms, GREETING_MAX_MS + 5000)}`, s.sound, { 'Content-Type': s.mime, 'X-Part-SHA256': await hashOf(await s.sound.arrayBuffer()) })
          setGreeting(r.greeting)
          setGreetingTick((n) => n + 1)
        })
      }))
    } catch (e) {
      setGreetingProblem(reason(t, e, 'audio'))
    }
  })

  const removeGreeting = () => run(async () => {
    await api('DELETE', '/me/about/greeting')
    setGreeting(null)
  })

  const { items } = about
  const born = items.find((x) => x.kind === 'born')
  const lived = items.find((x) => x.kind === 'lived')

  const renderEditor = () => open && (
    <div className="editor-box">
      <Form onSubmit={() => put({ items: open.at < items.length ? items.map((x, i) => (i === open.at ? open.line : x)) : [...items, open.line] })}>
        <h3>{t.about.kinds[open.line.kind]}</h3>
        <label>{t.about.text}<textarea name="text" required autoFocus maxLength={500} rows={2} value={open.line.text} placeholder={t.about.examples[open.line.kind]} onChange={(e) => setOpen({ ...open, line: { ...open.line, text: e.target.value } })} /></label>
        <DictateButton t={t} able={user.features.understood} disabled={busy} onText={(words) => setOpen((cur) => (cur ? { ...cur, line: { ...cur.line, text: cur.line.text.trim() ? `${cur.line.text.trim()} ${words}` : words } } : cur))} />
        <label>{t.about.when}<input name="when" maxLength={60} value={open.line.when} placeholder={open.line.kind === 'parents' ? t.about.whenLived : t.about.whenExample} onChange={(e) => setOpen({ ...open, line: { ...open.line, when: e.target.value } })} /></label>
        <Problem>{error}</Problem>
        <p className="row" style={{ marginBottom: 0 }}>
          <button className="main" disabled={busy || !open.line.text.trim()}>{t.profile.save}</button>
          <button type="button" className="link" onClick={() => setOpen(null)}>{t.confirm.cancel}</button>
        </p>
      </Form>
    </div>
  )

  return (
    <section>
      <h1>{tab === 'profile' ? t.about.title : tab === 'life' ? t.life.title : t.tree.title}</h1>
      <p className="lead">{tab === 'profile' ? t.about.lead : tab === 'life' ? t.life.lead : t.tree.lead}</p>

      <Notes t={t} kind="dictate" able={user.features.understood} title={t.notes.left} onText={() => {}} />

      {/* Single hub switcher right on "About me" so the top menu stays uncluttered */}
      <div className="about-tabs" role="tablist" aria-label={t.about.title}>
        <button type="button" role="tab" aria-selected={tab === 'profile'} className={`about-tab${tab === 'profile' ? ' active' : ''}`} onClick={() => setTab('profile')}>
          {t.about.tabs.profile}
        </button>
        <button type="button" role="tab" aria-selected={tab === 'life'} className={`about-tab${tab === 'life' ? ' active' : ''}`} onClick={() => setTab('life')}>
          {t.about.tabs.life}
        </button>
        <button type="button" role="tab" aria-selected={tab === 'tree'} className={`about-tab${tab === 'tree' ? ' active' : ''}`} onClick={() => setTab('tree')}>
          {t.about.tabs.tree}{tree.length > 0 && <span className="tab-count">{tree.length}</span>}
        </button>
      </div>

      {tab === 'life' && <LifeView t={t} language={language} showAboutHint={false} />}
      {tab === 'tree' && <FamilyTree t={t} user={user} />}

      {tab === 'profile' && (
        <div className="page-blocks">
          {preview && (
            <div className="preview-banner pastel">
              <span>{t.about.previewBanner}</span>
              <button type="button" className="quiet" onClick={() => setPreview(false)}>{t.about.previewExit}</button>
            </div>
          )}

          {/* Visiting card header + voice greeting */}
          <section className="page-block pastel pastel-cream">
            <div className="hero-card">
              <div className="avatar-circle" aria-hidden="true">{initialsOf(user.name || user.display_name)}</div>
              <div className="hero-info">
                <p className="hero-name">{user.name || user.display_name}</p>
                <div className="hero-meta">
                  {born?.when && <span className="meta-pill">{born.when}</span>}
                  {(born?.text || lived?.text) && <span className="meta-pill">{(born?.text || lived?.text)!.slice(0, 40)}</span>}
                  {storiesCount !== null && <span className="meta-pill">{t.home.stories}: {storiesCount}</span>}
                </div>
                {!preview && <p className="hint after">{t.about.heroHint}</p>}
              </div>
            </div>

            {(greeting || !preview) && (
              <div className="greeting-box">
                <h3>{t.about.greetingTitle}{greeting ? ` · ${clock(greeting.duration_ms)}` : ''}</h3>
                {!greeting && !liveGreeting && <p className="hint after" style={{ marginBottom: '0.65rem' }}>{t.about.greetingLead}</p>}
                {greeting && !liveGreeting && (
                  <Deck key={greetingTick} t={t} src={`/api/v1/me/about/greeting?v=${greetingTick}`} ms={greeting.duration_ms} />
                )}
                {liveGreeting ? (
                  <div className="panel">
                    <Live t={t} recording={liveGreeting} paused={false} kind="audio" />
                    <div className="big"><button type="button" className="main" onClick={liveGreeting.stop}>{t.about.greetingReady}</button></div>
                  </div>
                ) : !preview && (
                  <p className="row" style={{ marginTop: greeting ? '0.65rem' : 0, marginBottom: 0 }}>
                    <button type="button" className="speak-go" disabled={busy} onClick={recordGreeting}>
                      {greeting ? t.about.greetingRerecord : t.about.greetingRecord}
                    </button>
                    {greeting && <button type="button" className="link" disabled={busy} onClick={removeGreeting}>{t.about.greetingRemove}</button>}
                  </p>
                )}
                <Problem>{greetingProblem}</Problem>
              </div>
            )}
          </section>

          {/* Four warm life chapters */}
          {CHAPTERS.map((ch) => {
            const chapterItems = items.map((line, idx) => ({ line, idx })).filter(({ line }) => ch.kinds.includes(line.kind))
            if (preview && chapterItems.length === 0 && ch.key !== 'family') return null
            if (preview && ch.key === 'family' && chapterItems.length === 0 && tree.length === 0) return null
            const [chTitle, chHint] = t.about.chapters[ch.key]
            return (
              <section key={ch.key} className={`page-block pastel ${ch.tone}`}>
                <div className="chapter-head">
                  <h2>{chTitle}</h2>
                  <span className="hint after">{chHint}</span>
                </div>
                {chapterItems.length > 0 && (
                  <div className="fact-list">
                    {chapterItems.map(({ line, idx }) => (
                      open?.at === idx ? (
                        <div key={idx}>{renderEditor()}</div>
                      ) : (
                        <div key={idx} className="fact-card">
                          <Line t={t} line={line} />
                          {!preview && (
                            <span className="row tight">
                              <button type="button" className="link" onClick={() => setOpen({ at: idx, chapter: ch.key, line })}>{t.assistant.fix}</button>
                              <button type="button" className="link" disabled={busy} onClick={() => put({ items: items.filter((_, n) => n !== idx) })}>{t.assistant.drop}</button>
                            </span>
                          )}
                        </div>
                      )
                    ))}
                  </div>
                )}

                {!preview && open?.at === items.length && open.chapter === ch.key && renderEditor()}

                {!preview && !(open?.at === items.length && open.chapter === ch.key) && (
                  <div className="add-chips">
                    {ch.kinds.map((k) => (
                      <button
                        key={k}
                        type="button"
                        className="chip-add"
                        onClick={() => setOpen({ at: items.length, chapter: ch.key, line: { kind: k, text: '', when: '' } })}
                      >
                        + {t.about.kinds[k]}
                      </button>
                    ))}
                  </div>
                )}

                {ch.key === 'family' && (
                  <div className="tree-preview">
                    <div>
                      <h3>{t.about.treePreviewTitle}{tree.length > 0 ? ` · ${tree.length} ${t.about.treePeople}` : ''}</h3>
                      <p className="hint after">{t.about.treePreviewLead}</p>
                      {tree.length > 0 && (
                        <div className="mini-avatars">
                          {tree.slice(0, 5).map((r) => <span key={r.id} className="mini-tag">{r.name}</span>)}
                          {tree.length > 5 && <span className="mini-tag">+ {tree.length - 5}</span>}
                        </div>
                      )}
                    </div>
                    <button type="button" className="choice-btn voice small-choice" onClick={() => setTab('tree')}>
                      {t.about.treeOpen} »
                    </button>
                  </div>
                )}
              </section>
            )
          })}

          {!open && <Problem>{error}</Problem>}

          {!preview && (
            <section className="page-block pastel pastel-peach">
              <h2>{t.about.visibilityTitle}</h2>
              <label className="tick">
                <input type="checkbox" name="shown" checked={about.shown} disabled={busy} onChange={() => put({ shown: !about.shown })} />
                <span><b>{t.about.shown}</b><small>{about.shown ? t.about.shownYes : t.about.shownNo}</small></span>
              </label>
              <p className="row" style={{ marginTop: '0.85rem', marginBottom: 0 }}>
                <button type="button" className="quiet" onClick={() => setPreview(true)}>{t.about.previewBtn}</button>
              </p>
            </section>
          )}
        </div>
      )}
    </section>
  )
}

// ---- A story given to others

type Donated = { science: boolean; ai_training: boolean }
/** Two separate answers for every story. Both are "no" until the person says otherwise, and nothing depends on them. */
export function Donate({ t, language, memory, hasParticipants = false }: { t: Text; language: Language; memory: string; hasParticipants?: boolean }) {
  const [given, setGiven] = useState<Donated | null>(null)
  const [asked, setAsked] = useState<keyof Donated | null>(null)
  const { busy, error, run } = useAction(t)
  const agreement = usePaper('agreement', language)
  useEffect(() => { api<Donated>('GET', `/memories/${memory}/donations`).then(setGiven, () => {}) }, [memory, hasParticipants])
  if (!given) return null
  // Nobody can give away the voices of others; the server refuses it as well.
  if (hasParticipants) return <section className="story-section donate"><h2>{t.donate.title}</h2><p>{t.donate.others}</p></section>
  // The version is taken from the very text that is on the screen.
  const put = (what: keyof Donated) => run(async () => { setGiven(await api<Donated>('PUT', `/memories/${memory}/donations`, { ...given, [what]: !given[what], version: versionOf(agreement) })); setAsked(null) })
  // Taking a tick off needs no reading.
  const flip = (what: keyof Donated) => (given[what] ? put(what) : setAsked(asked === what ? null : what))
  return (
    <section className="story-section donate">
      <h2>{t.donate.title}</h2>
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
    </section>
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
    <section className="page-block pastel pastel-sky">
      <h2>{t.takeAll.title}</h2>
      <p>{t.takeAll.lead}</p>
      {pending ? <Confirm t={t} user={user} onDone={() => run(pending.work)} onCancel={forget} onLost={() => {}} /> : <p><button className="quiet" disabled={busy} onClick={take}>{t.takeAll.button}</button></p>}
      {begun && <p role="status">{t.takeAll.begun}</p>}
      <Problem>{error}</Problem>
    </section>
  )
}
