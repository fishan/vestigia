import { useEffect, useState } from 'react'
import { api, type Close, type Methods, type User } from './api.ts'
import { Choice, OnTheWay } from './memories.tsx'
import { InstallOffer } from './install.tsx'
import { Keeping } from './legacy.tsx'
import { KnockOffer, NewsList, type Knocking, type NewsItem } from './news.tsx'
import { AskedYou, FriendRequests, useFresh } from './people.tsx'
import { useStories } from './stories.ts'
import type { Language, Text } from './text.ts'

type Overview = {
  mine: { stories: number; voice_ms: number; people: number; places: number; years: [number, number] | null; latest: { id: string; title: string; recorded_at: string }[] }
  talk: { memory: string; title: string; question: string } | null
  project: { invited: boolean; totals: { people: number; stories: number; voice_ms: number } | null }
}
const CODE = 'https://github.com/fishan/vestigia'

const Tile = ({ what, how, to }: { what: string; how: string | number; to?: string }) => {
  const inside = <><b>{how}</b><span>{what}</span></>
  return to ? <a className="tile" href={to}>{inside}</a> : <div className="tile">{inside}</div>
}

/** The first page: what waits for the person today, their archive, the people close to them, and the project itself. */
export function Home({ t, user, language, news, onSeen, knocking }: { t: Text; user: User; language: Language; news: NewsItem[]; onSeen: (ids: string[]) => void; knocking: Knocking }) {
  const [all] = useFresh<Overview>('/overview', useStories().arrived)
  const [people] = useFresh<{ items: Close[] }>('/people')
  const [ways, setWays] = useState<number | null>(null)
  useEffect(() => { api<Methods>('GET', '/auth/methods').then((m) => setWays((m.email ? 1 : 0) + (m.card.state === 'saved' ? 1 : 0) + m.providers.filter((p) => p.linked).length), () => {}) }, [user.version])
  const lasting = (ms: number) => { const m = Math.round(ms / 60_000); return m < 1 ? t.home.lessThanMinute : m < 60 ? `${m} ${t.home.min}` : `${Math.floor(m / 60)} ${t.home.hour}${m % 60 ? ` ${m % 60} ${t.home.min}` : ''}` }
  const day = (at: string) => new Intl.DateTimeFormat(language, { dateStyle: 'long' }).format(new Date(at))
  const mine = all?.mine
  const document = (name: string) => `${CODE}/blob/main/docs/${language}/${name}.md`
  const out = { target: '_blank', rel: 'noreferrer' } as const
  return (
    <>
      <h1>{t.home.hello}, {user.display_name}!</h1>
      <p className="lead">{t.home.lead}</p>
      <OnTheWay t={t} />
      <NewsList t={t} items={news} onSeen={onSeen} />
      {user.features.checks && <p className="panel"><a className="link" href="#/checks">{t.farewell.checks}</a></p>}
      <FriendRequests t={t} />
      <Keeping t={t} />
      <AskedYou t={t} video={user.features.video} />
      <Choice t={t} video={user.features.video} />
      {all?.talk && (
        <section className="panel notice">
          <p>{t.home.goOn}{all.talk.title && ` «${all.talk.title}»`}:</p>
          <p className="question">{all.talk.question}</p>
          <p className="row"><a className="main button" href={`#/talk/${all.talk.memory}`}>{t.home.goOnButton}</a></p>
        </section>
      )}
      <KnockOffer t={t} knocking={knocking} />
      {/* One request at a time. */}
      {knocking.state !== 'ask' && <InstallOffer t={t} />}

      <section className="block">
        <h2>{t.home.yourArchive}</h2>
        {mine && (mine.stories === 0 ? <p>{t.memories.empty}</p> : (
          <>
            <div className="tiles">
              <Tile what={t.home.stories} how={mine.stories} to="#/memories" />
              <Tile what={t.home.voice} how={lasting(mine.voice_ms)} />
              {mine.people > 0 && <Tile what={t.home.names} how={mine.people} to="#/life" />}
              {mine.places > 0 && <Tile what={t.home.places} how={mine.places} to="#/life" />}
              {mine.years && <Tile what={t.home.years} how={mine.years[0] === mine.years[1] ? mine.years[0] : `${mine.years[0]}–${mine.years[1]}`} to="#/life" />}
            </div>
            <ul className="list memories">
              {mine.latest.map((m) => <li key={m.id}><a className="go" href={`#/memory/${m.id}`}><span><b>{m.title || t.memories.untitled}</b><small>{day(m.recorded_at)}</small></span></a></li>)}
            </ul>
            <p className="row"><a className="quiet button" href="#/memories">{t.home.allStories}</a><a className="quiet button" href="#/life">{t.life.title}</a><a className="quiet button" href="#/collections">{t.collections.title}</a></p>
          </>
        ))}
        {ways === 1 && <p className="panel">{t.home.oneWay} <a className="link" href="#/settings">{t.home.addWay}</a></p>}
      </section>

      <section className="block">
        <h2>{t.people.title}</h2>
        {people?.items.length === 0 && <p>{t.people.nobody}</p>}
        <p className="row chips">
          {people?.items.slice(0, 8).map((p) => <a key={p.id} className="quiet button" href={`#/person/${p.id}`}>{p.name}{p.fresh > 0 && <span className="new">{t.people.fresh}</span>}</a>)}
          <a className="link" href="#/people">{people?.items.length ? t.home.allPeople : t.people.invite}</a>
        </p>
      </section>

      <section className="block about">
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
    </>
  )
}
