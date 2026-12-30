import { useCallback, useEffect, useState } from 'react'
import { api, ApiFailure, type AskOne, type AskState, type Close, type Listener, type Memory, type Person, type PersonPage as Between, type User } from './api.ts'
import { Qr } from './card.tsx'
import { useAwake } from './awake.ts'
import { copyText, FACES, Form, Problem, shareText, useAction } from './parts.tsx'
import { Keeping } from './legacy.tsx'
import { SharedCollections } from './life.tsx'
import { AboutLines } from './own.tsx'
import { recordShort, type Spoken } from './recorder.ts'
import { hashOf } from './stories.ts'
import { Live, reason, Tell } from './tell.tsx'
import type { Language, Text } from './text.ts'
import { AskVoice, Deck } from './voice.tsx'
import { Recorded } from './words.tsx'

// ---- An invitation that has just been opened

const KEPT = 'vestigia-invite'
/** The secret stays after `#`, so it reaches neither a server log nor Google. It waits here while the person signs in. */
export function takeInviteFromAddress() {
  const found = location.hash.match(/#invite=([\w-]{20,100})$/)?.[1]
  if (found) {
    localStorage.setItem(KEPT, found)
    history.replaceState(null, '', location.pathname + location.search)
  }
}

// ---- The card "Be friends with me" that has just been scanned

const KEPT_CARD = 'vestigia-friend'
export function takeFriendFromAddress() {
  const found = location.hash.match(/#friend=([\w-]{20,100})$/)?.[1]
  if (found) {
    localStorage.setItem(KEPT_CARD, found)
    history.replaceState(null, '', location.pathname + location.search)
  }
}
type Friend = { token: string; name: string; state: 'new' | 'own' | 'close' | 'asked' | 'old' }
export function useFriend(user: string | undefined) {
  const [friend, setFriend] = useState<Friend | null>(null)
  useEffect(() => {
    const token = localStorage.getItem(KEPT_CARD)
    if (!token) return
    let current = true
    api<Omit<Friend, 'token'>>('POST', '/friends/look', { token }).then(
      (r) => { if (current) setFriend({ token, ...r }) },
      (e) => { if (current && e instanceof ApiFailure && e.code === 'friend_card_old') setFriend({ token, name: '', state: 'old' }) },
    )
    return () => { current = false }
  }, [user])
  return [friend, () => { localStorage.removeItem(KEPT_CARD); setFriend(null) }] as const
}

export const FriendBanner = ({ t, friend }: { t: Text; friend: Friend }) =>
  <p className={friend.state === 'old' ? 'problem' : 'good'} role="status">{friend.state === 'old' ? t.errors.friend_card_old : `${friend.name}: ${t.friends.signInFirst}`}</p>

export function FriendScreen({ t, friend, onDone }: { t: Text; friend: Friend; onDone: () => void }) {
  const { busy, error, run } = useAction(t)
  const [state, setState] = useState(friend.state)
  const ask = () => run(async () => setState((await api<{ state: 'asked' | 'close' }>('POST', '/friends/ask', { token: friend.token })).state))
  return (
    <section className="card">
      {state === 'new' ? (
        <>
          <h1>{t.friends.askTitle} {friend.name}?</h1>
          <p>{t.friends.askLead}</p>
          <div className="big">
            <button className="main" disabled={busy} onClick={ask}>{t.friends.ask}</button>
            <button className="link" onClick={onDone}>{t.friends.refuse}</button>
          </div>
          <Problem>{error}</Problem>
        </>
      ) : (
        <>
          <h1>{state === 'old' ? t.people.title : state === 'own' ? t.friends.card : friend.name}</h1>
          <p>{state === 'asked' ? t.friends.asked : state === 'own' ? t.friends.own : state === 'close' ? t.friends.close : t.errors.friend_card_old}</p>
          <button className="main" onClick={onDone}>{t.tell.done}</button>
        </>
      )}
    </section>
  )
}

/** Somebody was shown the card and asks to be friends. */
export function FriendRequests({ t, onAccept }: { t: Text; onAccept?: () => void }) {
  type Requests = { items: Person[] }
  const [requests, setRequests] = useFresh<Requests>('/friends/requests')
  const { busy, error, run } = useAction(t)
  const answer = (person: string, yes: boolean) => run(async () => { setRequests(await api<Requests>(yes ? 'POST' : 'DELETE', `/friends/requests/${person}`)); if (yes) onAccept?.() })
  return (
    <>
      {requests?.items.map((p) => (
        <section key={p.id} className="panel ask notice">
          <p><b>{p.name}</b> {t.friends.wants}</p>
          <p>{t.people.careful}</p>
          <div className="big">
            <button className="main" disabled={busy} onClick={() => answer(p.id, true)}>{t.people.accept}</button>
            <button className="link" disabled={busy} onClick={() => answer(p.id, false)}>{t.friends.refuse}</button>
          </div>
        </section>
      ))}
      <Problem>{error}</Problem>
    </>
  )
}

function FriendCard({ t, name }: { t: Text; name: string }) {
  const [link, setLink] = useState('')
  const { busy, error, run } = useAction(t)
  const [renewing, setRenewing] = useState(false)
  const show = (renew: boolean) => run(async () => { setLink((await api<{ link: string }>(renew ? 'POST' : 'GET', '/friend-card')).link); setRenewing(false) })
  return (
    <section className="friend-card">
      <h2 className="later">{t.friends.card}</h2>
      <p>{t.friends.cardLead}</p>
      {link ? (
        <>
          <div className="paper">
            <div>
              <b className="mark">Vestigia</b>
              <p className="kind">{t.friends.card}</p>
              <p className="owner">{name}</p>
              <p>{location.host}</p>
            </div>
            <Qr text={link} />
          </div>
          <p className="row links">
            <button className="quiet" onClick={() => print()}>{t.card.print}</button>
            {!renewing && <button className="link" onClick={() => setRenewing(true)}>{t.friends.renew}</button>}
          </p>
          {renewing && (
            <div className="panel notice">
              <p>{t.friends.renewLead}</p>
              <p className="row"><button className="main" disabled={busy} onClick={() => show(true)}>{t.friends.renewFinal}</button><button className="link" onClick={() => setRenewing(false)}>{t.confirm.cancel}</button></p>
            </div>
          )}
        </>
      ) : <button className="quiet" disabled={busy} onClick={() => show(false)}>{t.friends.show}</button>}
      <Problem>{error}</Problem>
    </section>
  )
}

const forgetInvite = () => localStorage.removeItem(KEPT)
/** A new account may need it. */
export const keptInvite = () => localStorage.getItem(KEPT)

/** Who invites. The answer is null until it is known and if there is no invitation. */
export function useInvite(user: string | undefined) {
  const [invite, setInvite] = useState<{ token: string; name: string; state: 'new' | 'own' | 'close' | 'used' | 'open' } | null>(null)
  useEffect(() => {
    const token = localStorage.getItem(KEPT)
    if (!token) return
    let current = true
    api<{ name: string; state: 'new' | 'own' | 'close' | 'open' | 'entered' }>('POST', '/invites/look', { token }).then(
      (r) => {
        if (!current) return
        // The first person of all has come in; there is nobody to be introduced to yet.
        if (r.state === 'entered') { forgetInvite(); setInvite(null) } else setInvite({ token, ...r, state: r.state })
      },
      (e) => { if (current && e instanceof ApiFailure && e.code === 'invite_used') setInvite({ token, name: '', state: 'used' }) },
    )
    return () => { current = false }
  }, [user])
  return [invite, () => { forgetInvite(); setInvite(null) }] as const
}
type Invited = NonNullable<ReturnType<typeof useInvite>[0]>

export const InviteBanner = ({ t, invite }: { t: Text; invite: Invited }) =>
  <p className={invite.state === 'used' ? 'problem' : 'good'} role="status">{invite.state === 'used' ? t.errors.invite_used : invite.state === 'open' ? t.people.first : `${invite.name} ${t.people.invitesYou} ${t.people.signInFirst}`}</p>

export function InviteScreen({ t, invite, onDone }: { t: Text; invite: Invited; onDone: () => void }) {
  const { busy, error, run } = useAction(t)
  const accept = () => run(async () => { await api('POST', '/invites/accept', { token: invite.token }); onDone(); location.hash = '#/people' })
  return (
    <section className="card">
      {invite.state === 'new' ? (
        <>
          <h1>{invite.name} {t.people.invitesYou}</h1>
          <p>{t.people.acceptLead}</p>
          <p className="problem">{t.people.careful}</p>
          <div className="big">
            <button className="main" disabled={busy} onClick={accept}>{t.people.accept}</button>
            <button className="link" onClick={onDone}>{t.people.refuse}</button>
          </div>
          <Problem>{error}</Problem>
        </>
      ) : (
        <>
          <h1>{t.people.title}</h1>
          <p>{invite.state === 'own' ? t.people.ownInvite : invite.state === 'close' ? `${t.people.alreadyClose} ${invite.name}.` : t.errors.invite_used}</p>
          <button className="main" onClick={onDone}>{t.tell.done}</button>
        </>
      )}
    </section>
  )
}

// ---- What others want to hear, and what they have opened

/** Looks again from time to time and whenever the person comes back to the page. */
/** Looks again from time to time, and at once when `changed` changes. */
export function useFresh<T>(path: string, changed?: unknown) {
  const [data, setData] = useState<T | null>(null)
  useEffect(() => {
    let current = true
    const look = () => { if (document.visibilityState === 'visible') api<T>('GET', path).then((d) => { if (current) setData(d) }, () => {}) }
    look()
    const timer = setInterval(look, 30_000)
    document.addEventListener('visibilitychange', look)
    return () => { current = false; clearInterval(timer); document.removeEventListener('visibilitychange', look) }
  }, [path, changed])
  return [data, setData] as const
}

/** `memory`: only what was asked about this story. */
export function AskedYou({ t, video, all = false, person, memory, changed }: { t: Text; video: boolean; all?: boolean; person?: string; memory?: string; changed?: unknown }) {
  const [asks, setAsks] = useFresh<AskState>('/asks', changed)
  const { busy, error, run } = useAction(t)
  // The question that has waited longest comes first.
  const questions = asks?.to_me.filter((q) => (!person || q.person.id === person) && (!memory || q.about?.id === memory)).toReversed() ?? []
  return (
    <>
      {questions.slice(0, all || memory ? undefined : 2).map((q) => (
        <section key={q.id} className="panel ask notice">
          <p>{q.own ? t.chat.ownQuestion : <><b>{q.person.name}</b>{q.ai && ` (${t.ai.ai})`} {t.people.asks}{q.about && !memory && <> {t.people.about} <a className="link" href={`#/memory/${q.about.id}`}>«{q.about.title || t.memories.untitled}»</a></>}:</>}</p>
          <p className="question">{q.text || t.people.spoken}</p>
          {q.voice && <p><AskVoice t={t} ask={q.id} ms={q.voice.duration_ms} big /></p>}
          <div className="big"><a className="main button" href={`#/reply/${q.id}`}>{t.assistant.answer}</a></div>
          <p className="row links">
            {video && <a className="link" href={`#/reply/${q.id}/video`}>{t.people.onVideo}</a>}
            <button className="link" disabled={busy} onClick={() => run(async () => setAsks(await api<AskState>('DELETE', `/asks/${q.id}`)))}>{t.people.dropQuestion}</button>
          </p>
        </section>
      ))}
      {!all && !memory && questions.length > 2 && <p className="notice"><a className="link" href="#/people">{t.people.moreQuestions}: {questions.length - 2}</a></p>}
      <Problem>{error}</Problem>
    </>
  )
}

export function SharedWithMe({ t, language }: { t: Text; language: Language }) {
  const [data] = useFresh<{ items: Memory[] }>('/memories?shared=true&limit=100')
  if (!data?.items.length) return null
  return (
    <section className="shared">
      <h2>{t.people.shared}</h2>
      <ul className="list memories">
        {data.items.map((m) => (
          <li key={m.id}><a className="go" href={`#/memory/${m.id}`}>
            <span><b>{m.owner!.name}</b><span className="said">{m.title || t.memories.untitled}</span><small>{new Intl.DateTimeFormat(language, { dateStyle: 'long' }).format(new Date(m.recorded_at))}</small>
              {!m.heard && <span className="new">{t.people.fresh}</span>}</span>
          </a></li>
        ))}
      </ul>
    </section>
  )
}

// ---- The list of people

function NewInvite({ t }: { t: Text }) {
  const [link, setLink] = useState('')
  const [copied, setCopied] = useState(false)
  const { busy, error, run } = useAction(t)
  const make = () => run(async () => { setCopied(false); setLink((await api<{ link: string }>('POST', '/invites')).link) })
  const copy = () => run(async () => { setCopied(false); await copyText(link); setCopied(true) })
  const send = () => run(() => shareText({ text: t.people.inviteText, url: link }))
  // A computer also has a window for sending, but the messenger is often not in it. There copying comes first.
  const phone = matchMedia('(pointer: coarse)').matches && 'share' in navigator
  return link ? (
    <section className="panel">
      <h2>{t.people.inviteTitle}</h2>
      <div className="invite">
        <Qr text={link} />
        <p>{t.people.inviteLead}</p>
      </div>
      <div className="big">
        {phone && <button className="main" disabled={busy} onClick={send}>{t.people.send}</button>}
        <button className={phone ? 'quiet pale' : 'main'} disabled={busy} onClick={copy}>{t.people.copy}</button>
      </div>
      <div role="status">{copied && <p className="after-list">{t.people.copied}</p>}</div>
      <Problem>{error}</Problem>
      <p className="by-hand">{t.people.byHand}</p>
      <p className="address">{link}</p>
      <p className="row links"><button className="link" disabled={busy} onClick={make}>{t.people.oneMore}</button></p>
    </section>
  ) : (
    <div className="big invite-first">
      <button className="main" disabled={busy} onClick={make}>{t.people.invite}</button>
      <Problem>{error}</Problem>
    </div>
  )
}

type Mine = AskState['from_me']
/** Every question leads to its own page, answered or not. */
function Questions({ t, asks, named = false, here, onDrop }: { t: Text; asks: Mine; named?: boolean; here?: string; onDrop?: (id: string) => void }) {
  return (
    <ul className="list memories">
      {asks.map((a) => {
        const story = a.answer ?? a.about
        return (
          <li key={a.id} className="ask-row">
            <a className="go" href={`#/question/${a.id}`}><span>{named && <b>{a.person.name}</b>}<span className="said">{a.text || t.people.spoken}</span>{story && story.id !== here && <small>{t.people.story} «{story.title || t.memories.untitled}»</small>}
              <span className={a.answer ? 'new' : 'asked'}>{a.answer ? t.people.answered : t.people.waiting}</span></span></a>
            {a.voice && <AskVoice t={t} ask={a.id} ms={a.voice.duration_ms} />}
            {!a.answer && onDrop && <button className="link" onClick={() => onDrop(a.id)}>{t.assistant.drop}</button>}
          </li>
        )
      })}
    </ul>
  )
}

/** Under a story of someone close: what this person has already asked about it. */
export function AskedAbout({ t, memory }: { t: Text; memory: string }) {
  const [asks] = useFresh<AskState>('/asks')
  const mine = asks?.from_me.filter((a) => a.about?.id === memory || a.answer?.id === memory) ?? []
  return mine.length === 0 ? null : (
    <section className="later">
      <h2>{t.people.myQuestions}</h2>
      <Questions t={t} asks={mine} here={memory} />
    </section>
  )
}

export function People({ t, user }: { t: Text; user: User }) {
  const [people, setPeople] = useFresh<{ items: Close[] }>('/people')
  const [asks, setAsks] = useFresh<AskState>('/asks')
  const { error, run } = useAction(t)
  const between = (p: Close) => [[t.people.toYou, p.stories], [t.people.toThem, p.open], [t.people.theyAsk, p.asks], [t.people.noAnswer, p.waiting]].filter(([, n]) => n).map(([what, n]) => `${what}: ${n}`).join(' · ')
  return (
    <section>
      <h1>{t.people.title}</h1>
      <p className="lead">{t.people.lead}</p>
      <FriendRequests t={t} onAccept={() => run(async () => setPeople(await api('GET', '/people')))} />
      <Keeping t={t} all />
      {people?.items.length === 0 && <p>{t.people.nobody}</p>}
      <ul className="list memories">
        {people?.items.map((p) => (
          <li key={p.id}><a className="go" href={`#/person/${p.id}`}>
            <span><b className="name">{p.name}</b><small>{between(p) || t.people.nothingYet}</small></span>
            {p.fresh > 0 && <span className="new">{t.people.fresh}</span>}
          </a></li>
        ))}
      </ul>
      <AskedYou t={t} video={user.features.video} all />
      <Problem>{error}</Problem>
      {asks && asks.from_me.length > 0 && (
        <section className="later">
          <h2>{t.people.myQuestions}</h2>
          <Questions t={t} asks={asks.from_me} named onDrop={(id) => run(async () => setAsks(await api<AskState>('DELETE', `/asks/${id}`)))} />
        </section>
      )}
      <div className="later" />
      <NewInvite t={t} />
      <FriendCard t={t} name={user.display_name} />
    </section>
  )
}

const FEW = 6
/** Everything between the two people in one place. */
export function PersonPage({ t, language, id, video }: { t: Text; language: Language; id: string; video: boolean }) {
  const [data, setData] = useState<Between | null | undefined>(undefined)
  const [leaving, setLeaving] = useState(false)
  const [every, setEvery] = useState(false)
  const { busy, error, run } = useAction(t)
  const load = useCallback(async () => setData(await api<Between>('GET', `/people/${id}`)), [id])
  useEffect(() => {
    load().catch(() => setData(null))
    const look = () => { if (document.visibilityState === 'visible') load().catch(() => {}) }
    document.addEventListener('visibilitychange', look)
    return () => document.removeEventListener('visibilitychange', look)
  }, [load])
  if (data === undefined) return null
  const back = <p className="links"><a className="link" href="#/people">{t.people.backToAll}</a></p>
  if (!data) return <section className="card"><Problem>{t.people.notClose}</Problem>{back}</section>
  const { person, about, stories, mine, from_me, answered } = data
  const day = (at: string) => new Intl.DateTimeFormat(language, { dateStyle: 'long' }).format(new Date(at))
  // The stories already open come first; the order does not change while the person is choosing.
  const shown = every ? mine : mine.filter((m, i) => m.open || i < FEW)
  const flip = (m: Between['mine'][number]) => run(async () => { await allow(m.id, id, !m.open); setData({ ...data, mine: mine.map((x) => (x.id === m.id ? { ...x, open: !m.open, heard_at: null, sign: null } : x)), answered: answered.map((a) => (a.answer.id === m.id ? { ...a, open: !m.open } : a)) }) })
  return (
    <section>
      <h1>{person.name}</h1>
      <div className="big first"><a className="main button" href={`#/ask/${id}`}>{t.people.ask}</a></div>
      <Problem>{error}</Problem>
      <AskedYou t={t} video={video} all person={id} />
      {about.length > 0 && <section className="later"><h2>{t.about.title}</h2><AboutLines t={t} items={about} /></section>}

      <div className="later" />
      <SharedCollections t={t} person={id} />
      <h2>{t.people.shared}</h2>
      {stories.length === 0 ? <p>{t.people.noStories}</p> : (
        <ul className="list memories">
          {stories.map((m) => (
            <li key={m.id}><a className="go" href={`#/memory/${m.id}`}>
              <span><span className="said">{m.title || t.memories.untitled}</span><small>{day(m.recorded_at)}</small>{!m.heard && <span className="new">{t.people.fresh}</span>}</span>
              {m.heard && m.sign && <span className="face" role="img" aria-label={t.signs[m.sign]}>{FACES[m.sign]}</span>}
            </a></li>
          ))}
        </ul>
      )}

      {from_me.length > 0 && (
        <>
          <h2 className="later">{t.people.myQuestions}</h2>
          <Questions t={t} asks={from_me} onDrop={(ask) => run(async () => { await api('DELETE', `/asks/${ask}`); await load() })} />
        </>
      )}
      {answered.length > 0 && (
        <>
          <h2 className="later">{t.people.yourAnswers}</h2>
          <ul className="list memories">
            {answered.map((a) => (
              <li key={a.id}><a className="go" href={`#/question/${a.id}`}>
                <span><span className="said">{a.text || t.people.spoken}</span><small>{t.people.story} «{a.answer.title || t.memories.untitled}»</small>
                  <span className={a.open ? 'new' : 'asked'}>{a.open ? t.people.isOpen : t.people.isClosed}</span></span>
              </a></li>
            ))}
          </ul>
        </>
      )}

      <h2 className="later">{t.people.mayHear}</h2>
      {mine.length === 0 ? <p>{t.memories.empty}</p> : <p>{t.people.mayHearLead} {t.people.textToo}</p>}
      <ul className="list">
        {shown.map((m) => (
          <li key={m.id} className="pick">
            <label className="tick"><input type="checkbox" checked={m.open} disabled={busy} onChange={() => flip(m)} />
              <span>{m.title || t.memories.untitled}<small>{day(m.recorded_at)}{m.open && ` · ${m.sign ? t.signs[m.sign] : m.heard_at ? t.people.heard : t.people.notHeard}`}</small></span>
              {m.sign && <span className="face" aria-hidden="true">{FACES[m.sign]}</span>}
            </label>
            <a className="link" href={`#/memory/${m.id}`}>{t.people.look}</a>
          </li>
        ))}
      </ul>
      {shown.length < mine.length && <button className="quiet" onClick={() => setEvery(true)}>{t.people.allMine}: {mine.length}</button>}

      <div className="later">
        {leaving ? (
          <div className="panel">
            <p>{t.people.partLead}</p>
            <p className="row"><button className="danger" disabled={busy} onClick={() => run(async () => { await api('DELETE', `/people/${id}`); location.hash = '#/people' })}>{t.people.partFinal}</button><button className="link" onClick={() => setLeaving(false)}>{t.confirm.cancel}</button></p>
          </div>
        ) : <button className="link" onClick={() => setLeaving(true)}>{t.people.partFinal}</button>}
      </div>
      {back}
    </section>
  )
}

/** One question on its own: who asked, about what, and the answer, if there is one to hear. */
export function QuestionPage({ t, language, id }: { t: Text; language: Language; id: string }) {
  const [ask] = useFresh<AskOne>(`/asks/${id}`)
  const [gone, setGone] = useState(false)
  const { busy, error, run } = useAction(t)
  useEffect(() => { api('GET', `/asks/${id}`).catch((e) => setGone(e instanceof ApiFailure && e.code === 'not_found')) }, [id])
  const back = (href: string, label: string) => <p className="links"><a className="link" href={href}>{label}</a></p>
  if (gone) return <section className="card"><Problem>{t.people.questionGone}</Problem>{back('#/people', t.people.backToAll)}</section>
  if (!ask) return null
  const { person, answer, recording, mine } = ask
  const home = ask.own || ask.ai ? '#/people' : `#/person/${person.id}`
  const tale = answer ?? ask.about
  return (
    <section className="card wide">
      <p>{ask.own ? t.chat.ownQuestion : mine ? <>{t.people.youAsk} <b>{person.name}</b></> : <><b>{person.name}</b>{ask.ai && ` (${t.ai.ai})`} {t.people.asks}</>}<br />{new Intl.DateTimeFormat(language, { dateStyle: 'long' }).format(new Date(ask.at))}</p>
      <h1 className="question">{ask.text || t.people.spoken}</h1>
      {ask.voice && <p><AskVoice t={t} ask={ask.id} ms={ask.voice.duration_ms} big /></p>}
      <section className="block">
        <h2>{ask.answered ? t.people.theAnswer : t.people.waiting}</h2>
        {recording && <Recorded t={t} memory={answer!.id} file={recording} words={recording.words} onKnown={() => { if (mine) api('POST', `/memories/${answer!.id}/heard`).catch(() => {}) }} />}
        {!ask.answered && (mine ? <p>{t.people.waitingLead}</p> : <div className="big"><a className="main button" href={`#/reply/${ask.id}`}>{t.assistant.answer}</a></div>)}
        {tale && <p>{answer ? t.people.answerIn : t.people.questionAbout} <a className="link" href={`#/memory/${tale.id}`}>«{tale.title || t.memories.untitled}»</a></p>}
      </section>
      <Problem>{error}</Problem>
      <p className="row links">
        {mine && <a className="quiet button" href={`#/ask/${person.id}${tale ? `/${tale.id}` : ''}`}>{t.people.askMore}</a>}
        {!ask.answered && <button className="link" disabled={busy} onClick={() => run(async () => { await api('DELETE', `/asks/${ask.id}`); location.hash = home })}>{t.people.dropQuestion}</button>}
      </p>
      {back(home, ask.own || ask.ai ? t.people.backToAll : `${t.people.toPerson} ${person.name}`)}
    </section>
  )
}

export function AskPage({ t, person, about, onDone }: { t: Text; person: string; about?: string; onDone: () => void }) {
  const [to, setTo] = useState<Person | null | undefined>(undefined)
  const [text, setText] = useState('')
  const [sent, setSent] = useState(false)
  const { busy, error, run } = useAction(t)
  useEffect(() => { api<{ items: Person[] }>('GET', '/people').then((r) => setTo(r.items.find((p) => p.id === person) ?? null), () => setTo(null)) }, [person])
  if (to === undefined) return null
  if (!to) return <section className="card"><Problem>{t.people.notClose}</Problem><a className="link" href="#/people">{t.people.title}</a></section>
  const send = () => run(async () => { await api('POST', '/asks', { to: person, text, about: about ?? null }); setText(''); setSent(true) })
  return (
    <section className="card">
      <h1>{sent ? t.people.sent : t.people.askTitle}</h1>
      <p>{sent ? t.people.sentLead : <>{t.people.to}: <b>{to.name}</b></>}</p>
      {sent ? <div className="big"><button className="main" onClick={onDone}>{t.tell.done}</button><button className="link" onClick={() => setSent(false)}>{t.people.askMore}</button></div> : (
        <>
        <AskAloud t={t} to={person} about={about} onSent={() => setSent(true)} />
        <Form onSubmit={send}>
          <label>{t.people.orWrite}<textarea name="text" required minLength={3} maxLength={300} rows={3} value={text} onChange={(e) => setText(e.target.value)} /></label>
          <Problem>{error}</Problem>
          <button className={text.trim() ? 'main' : 'quiet'} disabled={busy || text.trim().length < 3}>{t.people.sendQuestion}</button>
          {!about && (
            <div className="ideas">
              <h3>{t.people.ideasTitle}</h3>
              {t.people.ideas.map((i) => <button key={i} type="button" className="provider" onClick={() => setText(i)}>{i}</button>)}
            </div>
          )}
        </Form>
        </>
      )}
    </section>
  )
}

const LONGEST_MS = 2 * 60_000
/** A question with the voice of the one who asks. It can be heard before it is sent. */
function AskAloud({ t, to, about, onSent }: { t: Text; to: string; about?: string; onSent: () => void }) {
  const [live, setLive] = useState<Awaited<ReturnType<typeof recordShort>> | null>(null)
  const [spoken, setSpoken] = useState<(Spoken & { url: string }) | null>(null)
  const [problem, setProblem] = useState('')
  const { busy, error, run } = useAction(t)
  useEffect(() => () => live?.stop(), [live])
  useAwake(live !== null)
  useEffect(() => () => { if (spoken) URL.revokeObjectURL(spoken.url) }, [spoken])
  const start = () => run(async () => {
    setProblem('')
    setSpoken(null)
    try {
      setLive(await recordShort(LONGEST_MS, (s) => { setLive(null); if (s.duration_ms > 700) setSpoken({ ...s, url: URL.createObjectURL(s.sound) }) }))
    } catch (e) {
      setProblem(reason(t, e, 'audio'))
    }
  })
  const send = () => run(async () => {
    const { sound, mime, duration_ms } = spoken!
    const query = new URLSearchParams({ to, duration_ms: String(Math.min(duration_ms, LONGEST_MS + 5000)), ...(about ? { about } : {}) })
    await api('POST', `/asks/voice?${query}`, sound, { 'Content-Type': mime, 'X-Part-SHA256': await hashOf(await sound.arrayBuffer()) })
    onSent()
  })
  return (
    <div className="aloud">
      {live ? (
        <div className="panel">
          <Live t={t} recording={live} paused={false} kind="audio" />
          <div className="big"><button className="main" onClick={live.stop}>{t.people.questionReady}</button></div>
        </div>
      ) : spoken ? (
        <div className="panel">
          <Deck t={t} src={spoken.url} ms={spoken.duration_ms} />
          <div className="big">
            <button className="main" disabled={busy} onClick={send}>{t.people.sendQuestion}</button>
            <button className="link" disabled={busy} onClick={start}>{t.people.askAgain}</button>
          </div>
        </div>
      ) : (
        <>
          <div className="big"><button className="record" disabled={busy} onClick={start}>{t.people.askAloud}</button></div>
          <p className="hint under-big">{t.people.askAloudHint}</p>
        </>
      )}
      <Problem>{problem || error}</Problem>
    </div>
  )
}

/** A question from someone close, answered by voice or on camera. */
export function Reply({ t, user, onUser, id, video, onDone }: { t: Text; user: User; onUser: (u: User) => void; id: string; video: boolean; onDone: (memory?: string) => void }) {
  const [ask, setAsk] = useState<AskState['to_me'][number] | null | undefined>(undefined)
  useEffect(() => { api<AskState>('GET', '/asks').then((s) => setAsk(s.to_me.find((a) => a.id === id) ?? null), () => setAsk(null)) }, [id])
  if (ask === undefined) return null
  if (!ask) return <section className="card"><Problem>{t.people.noQuestion}</Problem><a className="link" href="#/memories">{t.memories.back}</a></section>
  return <Tell t={t} user={user} onUser={onUser} kind={video ? 'video' : 'audio'} answer={{ memory: ask.about?.id, question: ask, from: ask.own ? undefined : { ...ask.person, ai: Boolean(ask.ai) }, shared: Boolean(ask.about) || Boolean(ask.ai?.sees_new) }} onDone={onDone} />
}

// ---- Opening a story to someone

const allow = (memory: string, person: string, open: boolean) => api<{ people: Listener[] }>(open ? 'PUT' : 'DELETE', `/memories/${memory}/access/${person}`)

/** Offered right after an answer is recorded. Nothing is opened until the person says so. */
export function OfferToShare({ t, memory, person, onAnswer }: { t: Text; memory: string; person: { id: string; name: string; ai: boolean }; onAnswer: (open: boolean) => void }) {
  const { busy, error, run } = useAction(t)
  return (
    <section className="panel ask">
      <p className="question">{person.name} {person.ai ? t.ai.wantsToRead : t.people.waitsForStory}</p>
      <div className="big">
        <button className="main" disabled={busy} onClick={() => run(async () => { await (person.ai ? api('PUT', `/agents/${person.id}/memories/${memory}`) : allow(memory, person.id, true)); onAnswer(true) })}>{t.people.yesOpen}</button>
        <button className="link" disabled={busy} onClick={() => onAnswer(false)}>{t.people.notYet}</button>
      </div>
      <Problem>{error}</Problem>
    </section>
  )
}

export function Listeners({ t, memory, onChange }: { t: Text; memory: string; onChange: (count: number) => void }) {
  const [people, setPeople] = useState<Listener[] | null>(null)
  type Reader = { id: string; name: string; open: boolean }
  const [agents, setAgents] = useState<Reader[]>([])
  const { busy, error, run } = useAction(t)
  const put = useCallback((list: Listener[]) => { setPeople(list); onChange(list.filter((p) => p.open).length) }, [])
  useEffect(() => { api<{ people: Listener[]; agents: Reader[] }>('GET', `/memories/${memory}/access`).then((r) => { put(r.people); setAgents(r.agents) }, () => {}) }, [memory, put])
  if (!people) return null
  const change = (p: Listener) => run(async () => put((await allow(memory, p.id, !p.open)).people))
  return (
    <section className="facts">
      <h2>{t.people.whoHears}</h2>
      {people.length > 0 && <p>{t.people.textToo}</p>}
      {people.length === 0 && <p>{t.people.onlyYou} <a className="link" href="#/people">{t.people.invite}</a></p>}
      <ul className="list">
        {people.map((p) => (
          <li key={p.id}>
            <label className="tick"><input type="checkbox" checked={p.open} disabled={busy} onChange={() => change(p)} />
              <span><b>{p.name}</b>{(p.waiting || p.open) && <small>{p.waiting ? t.people.waitsForStory : p.sign ? t.signs[p.sign] : p.heard_at ? t.people.heard : t.people.notHeard}</small>}</span>
              {p.sign && <span className="face" aria-hidden="true">{FACES[p.sign]}</span>}
            </label>
          </li>
        ))}
        {agents.map((a) => (
          <li key={a.id}>
            <label className="tick"><input type="checkbox" checked={a.open} disabled={busy} onChange={() => run(async () => setAgents((await api<{ agents: Reader[] }>(a.open ? 'DELETE' : 'PUT', `/agents/${a.id}/memories/${memory}`)).agents))} />
              <span><b>{a.name}</b><small>{t.ai.readsText}</small></span>
            </label>
          </li>
        ))}
      </ul>
      <Problem>{error}</Problem>
    </section>
  )
}
