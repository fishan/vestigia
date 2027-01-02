import { useEffect, useState } from 'react'
import { api, type AskState, type Close, type Methods, type User } from './api.ts'
import { Circles } from './circle.tsx'
import { OnTheWay } from './memories.tsx'
import { InstallOffer } from './install.tsx'
import { Keeping } from './legacy.tsx'
import { KnockOffer, NewsList, type Knocking, type NewsItem } from './news.tsx'
import { SendVoice } from './feedback.tsx'
import { applyDictated, DictateButton, sendSpoken } from './notes.tsx'
import { AskedYou, FriendRequests, useFresh } from './people.tsx'
import { Form, Problem, useAction, voiceTime } from './parts.tsx'
import { QuickRecord } from './quick.tsx'
import { useStories } from './stories.ts'
import type { Language, Text } from './text.ts'

type Overview = {
  mine: {
    stories: number
    voice_ms: number
    people: number
    places: number
    years: [number, number] | null
    close_people?: number
    questions_total?: number
    questions_answered?: number
    questions_waiting?: number
    latest: { id: string; title: string; recorded_at: string }[]
  }
  talk: { memory: string; title: string; question: string } | null
  project: { invited: boolean; totals: { people: number; stories: number; voice_ms: number } | null }
}
const CODE = 'https://github.com/fishan/vestigia'

const Tile = ({ what, how, to, tone }: { what: string; how: string | number; to?: string; tone?: string }) => {
  const cls = tone ? `tile ${tone}` : 'tile'
  const inside = <><b>{how}</b><span>{what}</span></>
  return to ? <a className={cls} href={to}>{inside}</a> : <div className={cls}>{inside}</div>
}

/** Archive statistics (stories, voice time, questions, people, places, years) shown on the Memories page. */
export function ArchiveStats({ t }: { t: Text }) {
  const [all] = useFresh<Overview>('/overview', useStories().arrived)
  const [people] = useFresh<{ items: Close[] }>('/people')
  const [asks] = useFresh<AskState>('/asks')
  const mine = all?.mine
  if (!mine) return null
  const closeCount = mine.close_people ?? people?.items.length ?? 0
  const qTotal = mine.questions_total ?? 0
  const qAnswered = mine.questions_answered ?? 0
  const qWaiting = mine.questions_waiting ?? asks?.to_me.length ?? 0
  return (
    <section className="page-block">
      <h2>{t.home.yourArchive}</h2>
      <div className="tiles dash-tiles">
        <Tile what={t.home.stories} how={mine.stories} to="#/stories" />
        <Tile what={t.home.voice} how={voiceTime(t, mine.voice_ms)} />
        <Tile what={t.home.closeCount} how={closeCount} to="#/people" />
        <Tile what={t.home.questionsTotal} how={qTotal} to="#/people" />
        <Tile what={t.home.questionsAnswered} how={qAnswered} to="#/people" tone={qAnswered > 0 ? 'tile-mint' : undefined} />
        <Tile what={t.home.questionsWaiting} how={qWaiting} to="#/people" tone={qWaiting > 0 ? 'tile-coral' : undefined} />
        {mine.people > 0 && <Tile what={t.home.names} how={mine.people} to="#/life" />}
        {mine.places > 0 && <Tile what={t.home.places} how={mine.places} to="#/life" />}
        {mine.years && <Tile what={t.home.years} how={mine.years[0] === mine.years[1] ? mine.years[0] : `${mine.years[0]}–${mine.years[1]}`} to="#/life" />}
      </div>
    </section>
  )
}

/** Separate feedback block on Home so anyone can write or dictate a message directly to the developer. */
function WriteToUs({ t, able }: { t: Text; able: boolean }) {
  const [text, setText] = useState('')
  const [sent, setSent] = useState(false)
  const [voice, setVoice] = useState(true)
  const { busy, error, run } = useAction(t)
  const send = () => run(async () => {
    const device = window.matchMedia('(max-width: 48rem)').matches ? 'phone' : 'desktop'
    await sendSpoken('contact', (notes) => api('POST', '/contact', { text: text.trim(), device, notes }), voice)
    setVoice(true)
    setText('')
    setSent(true)
  })
  return (
    <section className="page-block pastel pastel-mint write-us">
      <h2>{t.home.write}</h2>
      {sent ? (
        <>
          <p className="good" role="status">{t.home.writeSent}</p>
          <p className="row" style={{ marginBottom: 0 }}>
            <button type="button" className="quiet" onClick={() => setSent(false)}>{t.home.writeMore}</button>
          </p>
        </>
      ) : (
        <>
          <p>{t.home.writeLead}</p>
          <Form onSubmit={send}>
            <label>
              {t.home.writeLabel}
              <textarea name="contact" required minLength={5} maxLength={2000} rows={3} value={text} placeholder={t.home.writePlaceholder} onChange={(e) => setText(e.target.value)} />
            </label>
            <DictateButton t={t} place="#/|message" home="send:contact:text" able={able} hasText={Boolean(text.trim())} disabled={busy} onText={(w, m) => setText((prev) => applyDictated(prev, w, m).slice(0, 2000))} />
            <SendVoice t={t} form="contact" on={voice} onChange={setVoice} />
            <Problem>{error}</Problem>
            <div className="big">
              <button type="submit" className="main" disabled={busy || text.trim().length < 5}>{t.home.writeSend}</button>
            </div>
          </Form>
          <p className="hint after" style={{ marginTop: '0.85rem', marginBottom: 0 }}>
            {t.home.writeMailHint} <a className="link" href="mailto:vestigia.men@gmail.com">vestigia.men@gmail.com</a>
          </p>
        </>
      )}
    </section>
  )
}

/** The first page: instant recording plus everything new or waiting so nothing important is missed. */
export function Home({ t, user, language, news, onSeen, knocking }: { t: Text; user: User; language: Language; news: NewsItem[]; onSeen: (ids: string[]) => void; knocking: Knocking }) {
  const [all] = useFresh<Overview>('/overview', useStories().arrived)
  const [asks] = useFresh<AskState>('/asks')
  const [ways, setWays] = useState<number | null>(null)
  useEffect(() => { api<Methods>('GET', '/auth/methods').then((m) => setWays((m.email ? 1 : 0) + (m.card.state === 'saved' ? 1 : 0) + m.providers.filter((p) => p.linked).length), () => {}) }, [user.version])
  const lasting = (ms: number) => voiceTime(t, ms)
  const unheardAnswers = asks?.from_me.filter((a) => a.answer && !a.answer.heard) ?? []
  const document = (name: string) => `${CODE}/blob/main/docs/${language}/${name}.md`
  const out = { target: '_blank', rel: 'noreferrer' } as const
  return (
    <>
      <h1>{t.home.hello}, {user.display_name}!</h1>
      <p className="lead">{t.home.lead}</p>
      <div className="page-blocks">
        <OnTheWay t={t} />
        <NewsList t={t} items={news} onSeen={onSeen} />

        {/* 1. Quick start: one green button to begin recording immediately */}
        <QuickRecord t={t} user={user} language={language} />

        {/* 2. Continue active conversation with the assistant */}
        {all?.talk && (
          <section className="page-block pastel pastel-sky">
            <h2>{t.home.goOn}{all.talk.title && ` «${all.talk.title}»`}</h2>
            <p className="question">{all.talk.question}</p>
            <p className="row"><a className="main button" href={`#/talk/${all.talk.memory}`}>{t.home.goOnButton}</a></p>
          </section>
        )}

        {/* 3. Unanswered questions waiting for your voice */}
        <AskedYou t={t} video={user.features.video} />

        {/* 4. Answers to your questions that you have not listened to yet */}
        {unheardAnswers.length > 0 && (
          <section className="page-block pastel pastel-mint">
            <h2>{t.home.unheardAnswers}</h2>
            <ul className="list memories q-cards">
              {unheardAnswers.map((a) => (
                <li key={a.id} className="ask-row q-card pastel pastel-paper">
                  <a className="go" href={`#/question/${a.id}`}>
                    <span>
                      <b>{a.person.name}</b>
                      <span className="said">{a.text || t.people.spoken}</span>
                      <small>{t.people.story} «{a.answer!.title || t.memories.untitled}»</small>
                      <span className="new">{t.home.unheardNote}</span>
                    </span>
                  </a>
                </li>
              ))}
            </ul>
          </section>
        )}

        {/* 5. New voices or questions in shared memories */}
        <Circles t={t} freshOnly />

        {/* 6. Incoming friend requests and archive keeper requests */}
        <FriendRequests t={t} />
        <Keeping t={t} />

        {ways === 1 && <p className="panel">{t.home.oneWay} <a className="link" href="#/settings">{t.home.addWay}</a></p>}

        {/* One request at a time. */}
        <KnockOffer t={t} knocking={knocking} />
        {knocking.state !== 'ask' && <InstallOffer t={t} />}

        <section className="page-block about-project">
          <h2>{t.home.project}</h2>
          <div className="project-stack">
            <div className="sub-card pastel pastel-cream project-mission">
              <p className="project-lead">{t.home.projectLead}</p>
              {all?.project.totals ? (
                <div className="tiles project-tiles">
                  <Tile what={t.home.together} how={all.project.totals.people} />
                  <Tile what={t.home.storiesKept} how={all.project.totals.stories} />
                  <Tile what={t.home.voicesKept} how={lasting(all.project.totals.voice_ms)} />
                </div>
              ) : all?.project.invited && <p className="project-trial">{t.home.trial}</p>}
            </div>

            <div className="sub-grid project-roadmap">
              <div className="sub-card pastel pastel-mint">
                <h3>{t.home.newTitle}</h3>
                <ul className="project-list">{t.home.newHere.map((x) => <li key={x}>{x}</li>)}</ul>
              </div>
              <div className="sub-card pastel pastel-lavender">
                <h3>{t.home.nextTitle}</h3>
                <ul className="project-list">{t.home.next.map((x) => <li key={x}>{x}</li>)}</ul>
                <p className="project-decide">{t.home.decide}</p>
              </div>
            </div>

            <div className="project-links-wrap">
              <h3>{t.home.linksTitle}</h3>
              <div className="sub-grid project-links-grid">
                <a className="sub-card link-card pastel pastel-cream" href={`https://vestigia.men/${language === 'en' ? '' : `${language}/`}`} {...out}>
                  <h4><span>{t.home.site}</span><span className="project-go" aria-hidden="true">»</span></h4>
                  <p>{t.home.siteDesc}</p>
                </a>
                <a className="sub-card link-card pastel pastel-mint" href={`https://vestigia.men/${language === 'en' ? '' : `${language}/`}money/`} {...out}>
                  <h4><span>{t.home.money}</span><span className="project-go" aria-hidden="true">»</span></h4>
                  <p>{t.home.moneyDesc}</p>
                </a>
                <a className="sub-card link-card pastel pastel-sky" href={document('ROADMAP')} {...out}>
                  <h4><span>{t.home.plan}</span><span className="project-go" aria-hidden="true">»</span></h4>
                  <p>{t.home.planDesc}</p>
                </a>
                <a className="sub-card link-card pastel pastel-lavender" href={document('CONSTITUTION')} {...out}>
                  <h4><span>{t.home.constitution}</span><span className="project-go" aria-hidden="true">»</span></h4>
                  <p>{t.home.constitutionDesc}</p>
                </a>
                <a className="sub-card link-card pastel pastel-peach" href={document('OPEN_QUESTIONS')} {...out}>
                  <h4><span>{t.home.questions}</span><span className="project-go" aria-hidden="true">»</span></h4>
                  <p>{t.home.questionsDesc}</p>
                </a>
                <a className="sub-card link-card pastel pastel-cream" href={CODE} {...out}>
                  <h4><span>{t.home.code}</span><span className="project-go" aria-hidden="true">»</span></h4>
                  <p>{t.home.codeDesc}</p>
                </a>
              </div>
            </div>
          </div>
        </section>

        <WriteToUs t={t} able={user.features.understood} />
      </div>
    </>
  )
}
