import { useEffect, useState } from 'react'
import { api, type AskState } from './api.ts'
import { applyDictated, DictateButton } from './notes.tsx'
import { Problem, useAction } from './parts.tsx'
import { useFresh } from './people.tsx'
import type { Language, Text } from './text.ts'
import { AskVoice } from './voice.tsx'

type Tab = 'to-me' | 'from-me'
type Filter = 'all' | 'waiting' | 'answered' | 'fresh'

/** Dedicated archive page for all incoming and outgoing questions, with tabs, search, filters, and new-event badges. */
export function QuestionsPage({ t, language, video, initial }: { t: Text; language: Language; video: boolean; initial?: string }) {
  const [asks, setAsks] = useFresh<AskState>('/asks')
  const [tab, setTab] = useState<Tab>(initial === 'from-me' ? 'from-me' : 'to-me')
  const [filter, setFilter] = useState<Filter>('all')
  const [who, setWho] = useState('')
  const [query, setQuery] = useState('')
  const [dropping, setDropping] = useState<string | null>(null)
  const { busy, error, run } = useAction(t)
  const qp = t.questionsPage

  useEffect(() => {
    if (initial === 'from-me' || initial === 'to-me') setTab(initial)
  }, [initial])

  const switchTab = (next: Tab) => {
    setTab(next)
    setFilter('all')
    setWho('')
    setDropping(null)
  }

  const day = (at: string) => new Intl.DateTimeFormat(language, { dateStyle: 'long' }).format(new Date(at))
  const drop = (id: string) => run(async () => {
    setAsks(await api<AskState>('DELETE', `/asks/${id}`))
    setDropping(null)
  })

  const toMeWaiting = asks?.to_me ?? []
  const toMeAnswered = asks?.answered_to_me ?? []
  const fromMe = asks?.from_me ?? []
  const fromMeFresh = fromMe.filter((a) => a.answer && a.answer.heard === false)
  const fromMeWaiting = fromMe.filter((a) => !a.answer)
  const fromMeAnswered = fromMe.filter((a) => Boolean(a.answer))

  const totalCount = toMeWaiting.length + toMeAnswered.length + fromMe.length
  const totalWaiting = toMeWaiting.length + fromMeWaiting.length
  const totalAnswered = toMeAnswered.length + fromMeAnswered.length

  const needle = query.trim().toLowerCase()
  const matches = (item: { text: string; person: { id: string; name: string }; about?: { title: string } | null; answer?: { title: string } | null }) => {
    if (who && item.person.id !== who) return false
    if (!needle) return true
    return (
      item.text.toLowerCase().includes(needle) ||
      item.person.name.toLowerCase().includes(needle) ||
      (item.about?.title ?? '').toLowerCase().includes(needle) ||
      (item.answer?.title ?? '').toLowerCase().includes(needle)
    )
  }

  // Distinct close people in the active tab for quick filter chips.
  const tabPeopleMap = new Map<string, string>()
  if (tab === 'to-me') {
    for (const q of [...toMeWaiting, ...toMeAnswered]) if (q.person.name) tabPeopleMap.set(q.person.id, q.person.name)
  } else {
    for (const q of fromMe) if (q.person.name) tabPeopleMap.set(q.person.id, q.person.name)
  }
  const tabPeople = [...tabPeopleMap.entries()]

  const shownToMeWaiting = filter === 'answered' ? [] : toMeWaiting.filter(matches)
  const shownToMeAnswered = filter === 'waiting' ? [] : toMeAnswered.filter(matches)
  const shownFromMe = fromMe.filter((a) => {
    if (filter === 'fresh' && !(a.answer && a.answer.heard === false)) return false
    if (filter === 'waiting' && a.answer) return false
    if (filter === 'answered' && !a.answer) return false
    return matches(a)
  })
  // Put new unheard answers first, then waiting, then already heard.
  const orderedFromMe = [...shownFromMe].sort((a, b) => {
    const rank = (x: typeof a) => (x.answer && x.answer.heard === false ? 0 : !x.answer ? 1 : 2)
    return rank(a) - rank(b)
  })

  const hasFilter = filter !== 'all' || Boolean(who) || Boolean(needle)
  const tabTotal = tab === 'to-me' ? toMeWaiting.length + toMeAnswered.length : fromMe.length
  const tabShown = tab === 'to-me' ? shownToMeWaiting.length + shownToMeAnswered.length : orderedFromMe.length

  return (
    <section>
      <h1>{qp.title}</h1>
      <p className="lead">{qp.lead}</p>

      <div className="page-blocks">
        {asks && (
          <div className="tiles shelf-stats three">
            <div className="tile"><b>{totalCount}</b><span>{t.home.questionsTotal}</span></div>
            <div className={totalWaiting > 0 ? 'tile tile-coral' : 'tile'}><b>{totalWaiting}</b><span>{t.home.questionsWaiting}</span></div>
            <div className={totalAnswered > 0 ? 'tile tile-mint' : 'tile'}><b>{totalAnswered}</b><span>{t.home.questionsAnswered}</span></div>
          </div>
        )}

        <div className="about-tabs" role="tablist" aria-label={qp.title} style={{ margin: 0 }}>
          <button type="button" role="tab" aria-selected={tab === 'to-me'} className={`about-tab${tab === 'to-me' ? ' active' : ''}`} onClick={() => switchTab('to-me')}>
            <span>{qp.tabToMe}</span>
            {toMeWaiting.length > 0 && <span className="q-badge q-badge-new">{toMeWaiting.length}</span>}
          </button>
          <button type="button" role="tab" aria-selected={tab === 'from-me'} className={`about-tab${tab === 'from-me' ? ' active' : ''}`} onClick={() => switchTab('from-me')}>
            <span>{qp.tabFromMe}</span>
            {fromMeFresh.length > 0 && <span className="q-badge q-badge-answer">{fromMeFresh.length}</span>}
          </button>
        </div>

        <section className="page-block">
          <label>
            {qp.search}
            <input type="search" maxLength={100} value={query} placeholder={qp.searchPlaceholder} onChange={(e) => setQuery(e.target.value)} />
          </label>
          <DictateButton t={t} place="#/questions|search" compact hasText={Boolean(query.trim())} onText={(w, m) => setQuery((prev) => applyDictated(prev, w, m).slice(0, 100))} />

          <div className="part-chips" role="group" aria-label={qp.filterAll}>
            <button type="button" className={`part-chip${filter === 'all' ? ' active' : ''}`} aria-pressed={filter === 'all'} onClick={() => setFilter('all')}>{qp.filterAll}: {tabTotal}</button>
            {tab === 'from-me' && fromMeFresh.length > 0 && (
              <button type="button" className={`part-chip${filter === 'fresh' ? ' active' : ''}`} aria-pressed={filter === 'fresh'} onClick={() => setFilter('fresh')}>{qp.filterFresh}: {fromMeFresh.length}</button>
            )}
            <button type="button" className={`part-chip${filter === 'waiting' ? ' active' : ''}`} aria-pressed={filter === 'waiting'} onClick={() => setFilter('waiting')}>
              {qp.filterWaiting}: {tab === 'to-me' ? toMeWaiting.length : fromMeWaiting.length}
            </button>
            <button type="button" className={`part-chip${filter === 'answered' ? ' active' : ''}`} aria-pressed={filter === 'answered'} onClick={() => setFilter('answered')}>
              {qp.filterAnswered}: {tab === 'to-me' ? toMeAnswered.length : fromMeAnswered.length}
            </button>
          </div>

          {tabPeople.length > 1 && (
            <div className="part-chips" style={{ marginTop: '0.7rem' }} role="group" aria-label={qp.allPeople}>
              <button type="button" className={`part-chip${!who ? ' active' : ''}`} aria-pressed={!who} onClick={() => setWho('')}>{qp.allPeople}</button>
              {tabPeople.map(([pid, pname]) => (
                <button key={pid} type="button" className={`part-chip${who === pid ? ' active' : ''}`} aria-pressed={who === pid} onClick={() => setWho(who === pid ? '' : pid)}>{pname}</button>
              ))}
            </div>
          )}
        </section>

        <Problem>{error}</Problem>

        {asks && tabTotal === 0 && (
          <section className="page-block pastel pastel-sky">
            <p style={{ margin: 0 }}>{tab === 'to-me' ? qp.emptyToMe : qp.emptyFromMe}</p>
          </section>
        )}

        {asks && tabTotal > 0 && tabShown === 0 && (
          <section className="page-block">
            <p>{qp.emptyFilter}</p>
            {hasFilter && <button type="button" className="quiet" onClick={() => { setFilter('all'); setWho(''); setQuery('') }}>{qp.resetFilter}</button>}
          </section>
        )}

        {tab === 'to-me' && shownToMeWaiting.length > 0 && (
          <section className="page-block">
            <h2>{t.people.waitingFromYou} ({shownToMeWaiting.length})</h2>
            <div className="q-stack">
              {shownToMeWaiting.map((q) => (
                <article key={q.id} className="q-box pastel pastel-coral">
                  <div className="q-head-row">
                    <p className="q-who">
                      {q.own ? t.chat.ownQuestion : (
                        <><b>{q.person.name}</b>{q.ai && ` (${t.ai.ai})`} {t.people.asks}{q.about && <> {t.people.about} <a className="link" href={`#/memory/${q.about.id}`}>«{q.about.title || t.memories.untitled}»</a></>}:</>
                      )}
                    </p>
                    <span className="q-badge q-badge-new">{t.people.newQuestion}</span>
                  </div>
                  <p className="question">{q.text || t.people.spoken}</p>
                  <small style={{ marginBottom: '0.6rem' }}>{day(q.at)}</small>
                  {q.voice && <AskVoice t={t} ask={q.id} ms={q.voice.duration_ms} big />}
                  <div className="big"><a className="speak-go button" href={`#/reply/${q.id}`}>{t.assistant.answer}</a></div>
                  {dropping === q.id ? (
                    <div className="confirm-inline q-drop-row">
                      <p><b>{t.people.dropQuestionConfirm}</b></p>
                      <p className="row">
                        <button type="button" className="danger" disabled={busy} onClick={() => drop(q.id)}>{t.people.dropQuestionYes}</button>
                        <button type="button" className="quiet" onClick={() => setDropping(null)}>{t.confirm.cancel}</button>
                      </p>
                    </div>
                  ) : (
                    <p className="row q-drop-row">
                      {video && <a className="quiet button drop-question-btn" href={`#/reply/${q.id}/video`}>{t.people.onVideo}</a>}
                      <button type="button" className="quiet drop-question-btn" disabled={busy} onClick={() => setDropping(q.id)}>{t.people.dropQuestion}</button>
                    </p>
                  )}
                </article>
              ))}
            </div>
          </section>
        )}

        {tab === 'to-me' && shownToMeAnswered.length > 0 && (
          <section className="page-block">
            <h2>{t.people.youAnswered} ({shownToMeAnswered.length})</h2>
            <ul className="list memories q-cards">
              {shownToMeAnswered.map((a) => (
                <li key={a.id} className="ask-row q-card pastel pastel-mint">
                  <a className="go" href={`#/question/${a.id}`}>
                    <span>
                      {a.person.name && <b>{a.person.name}</b>}
                      <span className="said">{a.text || t.people.spoken}</span>
                      <small>{day(a.at)}{a.answer && <> · {t.people.story} «{a.answer.title || t.memories.untitled}»</>}</small>
                      <span className="q-badge q-badge-done">{t.people.youAnswered}</span>
                    </span>
                  </a>
                  {a.voice && <AskVoice t={t} ask={a.id} ms={a.voice.duration_ms} />}
                </li>
              ))}
            </ul>
          </section>
        )}

        {tab === 'from-me' && orderedFromMe.length > 0 && (
          <section className="page-block">
            <h2>{t.people.questionsFromMe} ({orderedFromMe.length})</h2>
            <ul className="list memories q-cards">
              {orderedFromMe.map((a) => {
                const story = a.answer ?? a.about
                const isNewAnswer = Boolean(a.answer && a.answer.heard === false)
                return (
                  <li key={a.id} className={a.answer ? 'ask-row q-card pastel pastel-mint' : 'ask-row q-card pastel pastel-coral'}>
                    <a className="go" href={`#/question/${a.id}`}>
                      <span>
                        <b>{a.person.name}</b>
                        <span className="said">{a.text || t.people.spoken}</span>
                        <small>{day(a.at)}{story && <> · {t.people.story} «{story.title || t.memories.untitled}»</>}</small>
                        <span className={isNewAnswer ? 'q-badge q-badge-answer' : a.answer ? 'q-badge q-badge-done' : 'asked'}>
                          {isNewAnswer ? t.people.newAnswer : a.answer ? t.people.answered : t.people.waiting}
                        </span>
                      </span>
                    </a>
                    {a.voice && <AskVoice t={t} ask={a.id} ms={a.voice.duration_ms} />}
                    {!a.answer && (dropping === a.id ? (
                      <div className="confirm-inline" style={{ width: '100%' }}>
                        <p><b>{t.people.dropQuestionConfirm}</b></p>
                        <p className="row">
                          <button type="button" className="danger" disabled={busy} onClick={() => drop(a.id)}>{t.people.dropQuestionYes}</button>
                          <button type="button" className="quiet" onClick={() => setDropping(null)}>{t.confirm.cancel}</button>
                        </p>
                      </div>
                    ) : (
                      <button type="button" className="quiet drop-question-btn" onClick={() => setDropping(a.id)}>{t.people.dropQuestion}</button>
                    ))}
                  </li>
                )
              })}
            </ul>
          </section>
        )}
      </div>

      <p className="links"><a className="link" href="#/people">{t.people.backToAll}</a></p>
    </section>
  )
}
