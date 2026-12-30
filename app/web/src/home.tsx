import { useEffect, useState } from 'react'
import { api, type AskState, type Close, type Methods, type User } from './api.ts'
import { Circles } from './circle.tsx'
import { Choice, OnTheWay } from './memories.tsx'
import { InstallOffer } from './install.tsx'
import { Keeping } from './legacy.tsx'
import { KnockOffer, NewsList, type Knocking, type NewsItem } from './news.tsx'
import { AskedYou, FriendRequests, useFresh } from './people.tsx'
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

/** The first page: dashboard of counts, unanswered questions, unheard answers, quick recording, and close people. */
export function Home({ t, user, language, news, onSeen, knocking }: { t: Text; user: User; language: Language; news: NewsItem[]; onSeen: (ids: string[]) => void; knocking: Knocking }) {
  const [all] = useFresh<Overview>('/overview', useStories().arrived)
  const [people] = useFresh<{ items: Close[] }>('/people')
  const [asks] = useFresh<AskState>('/asks')
  const [ways, setWays] = useState<number | null>(null)
  useEffect(() => { api<Methods>('GET', '/auth/methods').then((m) => setWays((m.email ? 1 : 0) + (m.card.state === 'saved' ? 1 : 0) + m.providers.filter((p) => p.linked).length), () => {}) }, [user.version])
  const lasting = (ms: number) => { const m = Math.round(ms / 60_000); return m < 1 ? t.home.lessThanMinute : m < 60 ? `${m} ${t.home.min}` : `${Math.floor(m / 60)} ${t.home.hour}${m % 60 ? ` ${m % 60} ${t.home.min}` : ''}` }
  const day = (at: string) => new Intl.DateTimeFormat(language, { dateStyle: 'long' }).format(new Date(at))
  const mine = all?.mine
  const unheardAnswers = asks?.from_me.filter((a) => a.answer && !a.answer.heard) ?? []
  const closeCount = mine?.close_people ?? people?.items.length ?? 0
  const qTotal = mine?.questions_total ?? 0
  const qAnswered = mine?.questions_answered ?? 0
  const qWaiting = mine?.questions_waiting ?? asks?.to_me.length ?? 0
  const document = (name: string) => `${CODE}/blob/main/docs/${language}/${name}.md`
  const out = { target: '_blank', rel: 'noreferrer' } as const
  return (
    <>
      <h1>{t.home.hello}, {user.display_name}!</h1>
      <p className="lead">{t.home.lead}</p>
      <div className="page-blocks">
        <KnockOffer t={t} knocking={knocking} />
        <OnTheWay t={t} />
        <NewsList t={t} items={news} onSeen={onSeen} />
        <FriendRequests t={t} />
        <Keeping t={t} />

        {/* Dashboard at the very top */}
        <section className="page-block pastel pastel-cream">
          <h2>{t.home.yourArchive}</h2>
          {mine && (
            <>
              <div className="tiles dash-tiles">
                <Tile what={t.home.stories} how={mine.stories} to="#/memories" />
                <Tile what={t.home.voice} how={lasting(mine.voice_ms)} />
                <Tile what={t.home.closeCount} how={closeCount} to="#/people" />
                <Tile what={t.home.questionsTotal} how={qTotal} to="#/people" />
                <Tile what={t.home.questionsAnswered} how={qAnswered} to="#/people" tone={qAnswered > 0 ? 'tile-mint' : undefined} />
                <Tile what={t.home.questionsWaiting} how={qWaiting} to="#/people" tone={qWaiting > 0 ? 'tile-coral' : undefined} />
                {mine.people > 0 && <Tile what={t.home.names} how={mine.people} to="#/life" />}
                {mine.places > 0 && <Tile what={t.home.places} how={mine.places} to="#/life" />}
                {mine.years && <Tile what={t.home.years} how={mine.years[0] === mine.years[1] ? mine.years[0] : `${mine.years[0]}–${mine.years[1]}`} to="#/life" />}
              </div>
              {mine.stories === 0 ? <p>{t.memories.empty}</p> : (
                <>
                  <ul className="list memories">
                    {mine.latest.map((m) => <li key={m.id}><a className="go" href={`#/memory/${m.id}`}><span><b>{m.title || t.memories.untitled}</b><small>{day(m.recorded_at)}</small></span></a></li>)}
                  </ul>
                  <p className="row"><a className="quiet button" href="#/memories">{t.home.allStories}</a><a className="quiet button" href="#/life">{t.life.title}</a><a className="quiet button" href="#/collections">{t.collections.title}</a></p>
                </>
              )}
            </>
          )}
          {ways === 1 && <p className="panel">{t.home.oneWay} <a className="link" href="#/settings">{t.home.addWay}</a></p>}
        </section>

        <Circles t={t} />

        {/* Unanswered questions waiting for your voice */}
        <AskedYou t={t} video={user.features.video} />

        {/* Your own questions that were answered and not listened to yet */}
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

        <Choice t={t} video={user.features.video} />
        {all?.talk && (
          <section className="page-block pastel pastel-sky">
            <p>{t.home.goOn}{all.talk.title && ` «${all.talk.title}»`}:</p>
            <p className="question">{all.talk.question}</p>
            <p className="row"><a className="main button" href={`#/talk/${all.talk.memory}`}>{t.home.goOnButton}</a></p>
          </section>
        )}
        {/* One request at a time. */}
        {knocking.state !== 'ask' && <InstallOffer t={t} />}

        <section className="page-block pastel pastel-mint">
          <h2>{t.people.title}</h2>
          {people?.items.length === 0 && <p>{t.people.nobody}</p>}
          <p className="row chips">
            {people?.items.slice(0, 8).map((p) => <a key={p.id} className="quiet button" href={`#/person/${p.id}`}>{p.name}{p.fresh > 0 && <span className="new">{t.people.fresh}</span>}</a>)}
            <a className="link" href="#/people">{people?.items.length ? t.home.allPeople : t.people.invite}</a>
          </p>
        </section>

        <section className="page-block pastel pastel-sky about-project">
          <h2>{t.home.project}</h2>
          <p>{t.home.projectLead}</p>
          {all?.project.totals ? (
            <div className="tiles">
              <Tile what={t.home.together} how={all.project.totals.people} />
              <Tile what={t.home.storiesKept} how={all.project.totals.stories} />
              <Tile what={t.home.voicesKept} how={lasting(all.project.totals.voice_ms)} />
            </div>
          ) : all?.project.invited && <p>{t.home.trial}</p>}
          <div className="ways">
            <div><h3>{t.home.newTitle}</h3><ul>{t.home.newHere.map((x) => <li key={x}>{x}</li>)}</ul></div>
            <div><h3>{t.home.nextTitle}</h3><ul>{t.home.next.map((x) => <li key={x}>{x}</li>)}</ul></div>
          </div>
          <p>{t.home.decide}</p>
          <p className="row">
            <a className="link" href={document('OPEN_QUESTIONS')} {...out}>{t.home.questions}</a>
            <a className="link" href={document('ROADMAP')} {...out}>{t.home.plan}</a>
            <a className="link" href={document('CONSTITUTION')} {...out}>{t.home.constitution}</a>
            <a className="link" href={CODE} {...out}>{t.home.code}</a>
            <a className="link" href="https://vestigia.men/" {...out}>{t.home.site}</a>
            <a className="link" href={`https://vestigia.men/${language === 'en' ? '' : `${language}/`}money/`} {...out}>{t.home.money}</a>
            <a className="link" href="mailto:vestigia.men@gmail.com">{t.home.write}</a>
          </p>
        </section>
      </div>
    </>
  )
}
