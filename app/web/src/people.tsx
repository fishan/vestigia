import { useCallback, useEffect, useState } from 'react'
import { api, ApiFailure, type AskOne, type AskState, type Close, type Listener, type Memory, type Person, type PersonPage as Between, type User } from './api.ts'
import { AnswerWays } from './branches.tsx'
import { Qr } from './card.tsx'
import { useAwake } from './awake.ts'
import { copyText, FACES, Form, Problem, shareText, useAction, useHere } from './parts.tsx'
import { Confirm, useGuarded } from './ways.tsx'
import { Keeping } from './legacy.tsx'
import { SharedCollections } from './life.tsx'
import { AboutLines } from './own.tsx'
import { Avatar, PhotoGallery } from './photo.tsx'
import { FamilyTree } from './tree.tsx'
import { applyDictated, DictateButton, Notes, sendSpoken, SpeakNote } from './notes.tsx'
import { recordShort, type Spoken } from './recorder.ts'
import { hashOf } from './stories.ts'
import { Live, reason, Tell } from './tell.tsx'
import type { Language, Text } from './text.ts'
import { Circles } from './circle.tsx'
import { AskVoice, Deck } from './voice.tsx'
import { finishAt } from './way.ts'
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
    <div className="sub-card pastel pastel-cream friend-card">
      <h3>{t.friends.card}</h3>
      <p>{t.friends.cardLead}</p>
      {link ? (
        <>
          <div className="paper qr-center">
            <div className="qr-head">
              <b className="mark">Vestigia</b>
              <p className="owner">{name}</p>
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
      ) : <div className="sub-actions"><button className="quiet" disabled={busy} onClick={() => show(false)}>{t.friends.show}</button></div>}
      <Problem>{error}</Problem>
    </div>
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

/** `memory`: only what was asked about this story. `embedded`: renders inside an existing parent block (e.g. on PersonPage). */
export function AskedYou({ t, video, all = false, limit, person, memory, changed, embedded = false }: { t: Text; video: boolean; all?: boolean; limit?: number; person?: string; memory?: string; changed?: unknown; embedded?: boolean }) {
  const [asks, setAsks] = useFresh<AskState>('/asks', changed)
  const [dropping, setDropping] = useState<string | null>(null)
  const { busy, error, run } = useAction(t)
  // The question that has waited longest comes first.
  const questions = asks?.to_me.filter((q) => (!person || q.person.id === person) && (!memory || q.about?.id === memory)).toReversed() ?? []
  const e = t.memories.entry
  if (memory) {
    return (
      <>
        {questions.map((q) => (
          <div key={q.id} className="entry-wrap">
            <article className="entry unanswered">
              <div className="entry-top">
                <div className="entry-head">
                  <span className="entry-tag">{q.own ? e.wantedToTell : e.askedYou}</span>
                  <span className="entry-pill pending">
                    {e.waitingReply} · {q.voice ? e.askedByVoice : e.writtenAsText}
                  </span>
                </div>
                {q.own
                  ? <p className="q-who">{t.chat.ownQuestion}</p>
                  : <p className="q-who"><b>{q.person.name}</b>{q.ai && ` (${t.ai.ai})`} {t.people.asks}:</p>}
                <p className="q-text">{q.text || t.people.spoken}</p>
                {q.voice && (
                  <>
                    {q.text && <p className="q-voice-hint">{e.transcribedBy}</p>}
                    <p className="q-listen-label">{e.listenQuestion}</p>
                    <Deck t={t} src={`/api/v1/asks/${q.id}/voice`} ms={q.voice.duration_ms} />
                  </>
                )}
                <AnswerWays t={t} ask={q} />
                {dropping === q.id ? (
                  <div className="confirm-inline q-drop-row">
                    <p><b>{t.people.dropQuestionConfirm}</b></p>
                    <p className="row">
                      <button type="button" className="danger" disabled={busy} onClick={() => run(async () => { setAsks(await api<AskState>('DELETE', `/asks/${q.id}`)); setDropping(null) })}>{t.people.dropQuestionYes}</button>
                      <button type="button" className="quiet" onClick={() => setDropping(null)}>{t.confirm.cancel}</button>
                    </p>
                  </div>
                ) : (
                  <p className="row q-drop-row">
                    {video && <a className="quiet button drop-question-btn" href={`#/reply/${q.id}/video`}>{t.people.onVideo}</a>}
                    <button type="button" className="quiet drop-question-btn" disabled={busy} onClick={() => setDropping(q.id)}>{t.people.dropQuestion}</button>
                  </p>
                )}
              </div>
            </article>
          </div>
        ))}
        <Problem>{error}</Problem>
      </>
    )
  }

  if (questions.length === 0) return <Problem>{error}</Problem>

  const cap = limit ?? (all ? undefined : 2)
  const shown = cap === undefined ? questions : questions.slice(0, cap)
  const cards = (
    <div className="q-stack">
      {shown.map((q) => (
        <article key={q.id} className="q-box pastel pastel-coral">
          <div className="q-head-row">
            <p className="q-who">{q.own ? t.chat.ownQuestion : <><b>{q.person.name}</b>{q.ai && ` (${t.ai.ai})`} {t.people.asks}{q.about && <> {t.people.about} <a className="link" href={`#/memory/${q.about.id}`}>«{q.about.title || t.memories.untitled}»</a></>}:</>}</p>
            <span className="q-badge q-badge-new">{t.people.newQuestion}</span>
          </div>
          <p className="question">{q.text || t.people.spoken}</p>
          {q.voice && <AskVoice t={t} ask={q.id} ms={q.voice.duration_ms} big />}
          <AnswerWays t={t} ask={q} />
          {dropping === q.id ? (
            <div className="confirm-inline q-drop-row">
              <p><b>{t.people.dropQuestionConfirm}</b></p>
              <p className="row">
                <button type="button" className="danger" disabled={busy} onClick={() => run(async () => { setAsks(await api<AskState>('DELETE', `/asks/${q.id}`)); setDropping(null) })}>{t.people.dropQuestionYes}</button>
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
  )

  if (embedded) {
    return (
      <div className="q-subgroup">
        <h3>{t.people.waitingFromYou}</h3>
        {cards}
        <Problem>{error}</Problem>
      </div>
    )
  }

  return (
    <section className="page-block">
      <h2>{t.people.questionsForYou}</h2>
      <p className="sub-kicker">{t.people.waitingFromYou}</p>
      {cards}
      {cap !== undefined && questions.length > cap && (
        <p className="links"><a className="quiet button" href="#/questions/to-me">{t.people.moreQuestions}: {questions.length - cap} »</a></p>
      )}
      <Problem>{error}</Problem>
    </section>
  )
}

type SharedState = 'question' | 'updated' | 'new' | 'heard'
const SHARED_RANK: Record<SharedState, number> = { question: 0, updated: 1, new: 2, heard: 3 }

function sharedStatus(m: Memory, openQuestionMemories: Set<string>): SharedState {
  if (openQuestionMemories.has(m.id)) return 'question'
  const updatedAfterHeard = Boolean(m.heard && m.heard_at && m.updated_at && Date.parse(m.updated_at) > Date.parse(m.heard_at))
  if (updatedAfterHeard || (!m.heard && m.media.length > 1)) return 'updated'
  if (!m.heard) return 'new'
  return 'heard'
}

function SharedStoryItem({ t, language, m, status }: { t: Text; language: Language; m: Memory; status: SharedState }) {
  const badge =
    status === 'question' ? t.people.hasQuestion
      : status === 'updated' ? t.people.updated
      : status === 'new' ? t.people.fresh
      : t.people.listened
  return (
    <li className={`shared-item st-${status}`}>
      <a className="go" href={`#/memory/${m.id}`}>
        <span>
          <span className="said">{m.title || t.memories.untitled}</span>
          <small>{new Intl.DateTimeFormat(language, { dateStyle: 'long' }).format(new Date(m.recorded_at))}</small>
          <span className={`st-badge st-${status}`}>{badge}</span>
          {m.participated && <span className="st-badge st-heard" style={{ marginLeft: '0.4rem' }}>{t.memories.participatedBadge}</span>}
        </span>
        {m.heard && m.sign && <span className="face" role="img" aria-label={t.signs[m.sign]}>{FACES[m.sign]}</span>}
      </a>
    </li>
  )
}

export function SharedWithMe({ t, language }: { t: Text; language: Language }) {
  const [data] = useFresh<{ items: Memory[] }>('/memories?shared=true&limit=100')
  const [asks] = useFresh<AskState>('/asks')
  const [people] = useFresh<{ items: Close[] }>('/people')
  if (!data?.items.length) return null
  const openQuestions = new Set<string>()
  for (const a of asks?.from_me ?? []) if (!a.answer && a.about) openQuestions.add(a.about.id)
  for (const a of asks?.to_me ?? []) if (a.about) openQuestions.add(a.about.id)
  const noteOf = (ownerId: string) => people?.items.find((p) => p.id === ownerId)?.note ?? ''

  const byOwner = new Map<string, { id: string; name: string; note: string; items: { m: Memory; status: SharedState }[] }>()
  for (const m of data.items) {
    const owner = m.owner!
    const entry = { m, status: sharedStatus(m, openQuestions) }
    const group = byOwner.get(owner.id) ?? { id: owner.id, name: owner.name, note: noteOf(owner.id), items: [] }
    group.items.push(entry)
    byOwner.set(owner.id, group)
  }

  const groups = [...byOwner.values()].map((g) => {
    g.items.sort((a, b) => (SHARED_RANK[a.status] - SHARED_RANK[b.status]) || Date.parse(b.m.updated_at ?? b.m.recorded_at) - Date.parse(a.m.updated_at ?? a.m.recorded_at))
    const newCount = g.items.filter((x) => x.status === 'new').length
    const updatedCount = g.items.filter((x) => x.status === 'updated').length
    const questionCount = g.items.filter((x) => x.status === 'question').length
    return { ...g, newCount, updatedCount, questionCount, activeCount: newCount + updatedCount + questionCount, topRank: g.items[0] ? SHARED_RANK[g.items[0].status] : 9 }
  }).sort((a, b) => (a.topRank - b.topRank) || (b.activeCount - a.activeCount) || a.name.localeCompare(b.name))

  return (
    <section className="page-block">
      <h2>{t.people.shared}</h2>
      <div className="shared-groups">
        {groups.map((g, idx) => (
          <details key={g.id} className={`shared-person pastel acc-tone-${idx % 6}`} open={g.activeCount > 0 || groups.length === 1 || undefined}>
            <summary>
              <span className="shared-person-head">
                <span className="shared-person-title">
                  <b>{g.name}</b>
                  {g.note && <small className="person-subnote">{g.note}</small>}
                </span>
                <span className="shared-badges">
                  <span className="st-badge st-count">{t.people.storiesCount}: {g.items.length}</span>
                  {g.questionCount > 0 && <span className="st-badge st-question">{t.people.hasQuestion}: {g.questionCount}</span>}
                  {g.updatedCount > 0 && <span className="st-badge st-updated">{t.people.updated}: {g.updatedCount}</span>}
                  {g.newCount > 0 && <span className="st-badge st-new">{t.people.fresh}: {g.newCount}</span>}
                </span>
              </span>
            </summary>
            <ul className="list memories shared-list">
              {g.items.map(({ m, status }) => <SharedStoryItem key={m.id} t={t} language={language} m={m} status={status} />)}
            </ul>
          </details>
        ))}
      </div>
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
    <div className="sub-card pastel pastel-sky">
      <h3>{t.people.inviteTitle}</h3>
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
    </div>
  ) : (
    <div className="sub-card pastel pastel-sky">
      <h3>{t.people.invite}</h3>
      <p>{t.people.inviteShort}</p>
      <div className="sub-actions"><button className="main" disabled={busy} onClick={make}>{t.people.invite}</button></div>
      <Problem>{error}</Problem>
    </div>
  )
}

type Mine = AskState['from_me']
/** Every question leads to its own page; unanswered questions always stand first. */
function Questions({ t, asks, named = false, here, onDrop }: { t: Text; asks: Mine; named?: boolean; here?: string; onDrop?: (id: string) => void }) {
  const [dropping, setDropping] = useState<string | null>(null)
  const waiting = asks.filter((a) => !a.answer)
  const answered = asks.filter((a) => a.answer)
  const renderList = (list: Mine) => (
    <ul className="list memories q-cards">
      {list.map((a) => {
        const story = a.answer ?? a.about
        return (
          <li key={a.id} className={a.answer ? 'ask-row q-card pastel pastel-mint' : 'ask-row q-card pastel pastel-coral'}>
            <a className="go" href={`#/question/${a.id}`}>
              <span>
                {named && <b>{a.person.name}</b>}
                <span className="said">{a.text || t.people.spoken}</span>
                {story && story.id !== here && <small>{t.people.story} «{story.title || t.memories.untitled}»</small>}
                <span className={a.answer ? (a.answer.heard === false ? 'q-badge q-badge-answer' : 'q-badge q-badge-done') : 'asked'}>
                  {a.answer ? (a.answer.heard === false ? t.people.newAnswer : t.people.answered) : t.people.waiting}
                </span>
              </span>
            </a>
            {a.voice && <AskVoice t={t} ask={a.id} ms={a.voice.duration_ms} />}
            {!a.answer && onDrop && (dropping === a.id ? (
              <div className="confirm-inline" style={{ width: '100%' }}>
                <p><b>{t.people.dropQuestionConfirm}</b></p>
                <p className="row">
                  <button type="button" className="danger" onClick={() => { setDropping(null); onDrop(a.id) }}>{t.people.dropQuestionYes}</button>
                  <button type="button" className="quiet" onClick={() => setDropping(null)}>{t.confirm.cancel}</button>
                </p>
              </div>
            ) : (
              <button type="button" className="link" onClick={() => setDropping(a.id)}>{t.assistant.drop}</button>
            ))}
          </li>
        )
      })}
    </ul>
  )
  return (
    <div className="q-groups">
      {waiting.length > 0 && (
        <div className="q-subgroup">
          <h3>{t.people.waitingFromThem}</h3>
          {renderList(waiting)}
        </div>
      )}
      {answered.length > 0 && (
        <div className="q-subgroup">
          <h3>{t.people.alreadyAnswered}</h3>
          {renderList(answered)}
        </div>
      )}
    </div>
  )
}

/** Under a story of someone close: what this person has already asked about it. */
export function AskedAbout({ t, memory }: { t: Text; memory: string }) {
  const [asks] = useFresh<AskState>('/asks')
  const mine = asks?.from_me.filter((a) => a.about?.id === memory || a.answer?.id === memory) ?? []
  return mine.length === 0 ? null : (
    <section className="section-sub">
      <h3>{t.people.myQuestions}</h3>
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
      <div className="page-blocks">
        <section className="page-block">
          <h2>{t.people.addClose}</h2>
          <div className="sub-grid">
            <NewInvite t={t} />
            <FriendCard t={t} name={user.display_name} />
          </div>
        </section>

        <FriendRequests t={t} onAccept={() => run(async () => setPeople(await api('GET', '/people')))} />
        <Keeping t={t} all />

        <section className="page-block">
          <h2>{t.people.yourClose}</h2>
          {people?.items.length === 0 && <p>{t.people.nobody}</p>}
          <ul className="list memories rows">
            {people?.items.map((p) => (
              <li key={p.id} className="pastel pastel-cream"><a className="go" href={`#/person/${p.id}`}>
                <span className="close-row-main">
                  <Avatar name={p.name} src={p.avatar ? `/api/v1/people/${p.id}/about/photos/${p.avatar}` : null} size="md" />
                  <span>
                    <b className="name">{p.name}</b>
                    {p.note && <span className="person-subnote">{p.note}</span>}
                    <small>{between(p) || t.people.nothingYet}</small>
                  </span>
                </span>
                {p.fresh > 0 && <span className="new">{t.people.fresh}</span>}
              </a></li>
            ))}
          </ul>
        </section>

        <Circles t={t} />
        <AskedYou t={t} video={user.features.video} limit={3} />
        <Problem>{error}</Problem>

        {asks && (() => {
          const freshAnswers = asks.from_me.filter((a) => a.answer && a.answer.heard === false)
          const recentWaiting = asks.from_me.filter((a) => !a.answer).slice(0, 3)
          const activeFromMe = [...freshAnswers, ...recentWaiting]
          const totalQuestions = asks.to_me.length + (asks.answered_to_me?.length ?? 0) + asks.from_me.length
          if (totalQuestions === 0) return null
          return (
            <section className="page-block">
              <h2>{t.people.questionsFromMe}</h2>
              {activeFromMe.length > 0 ? (
                <>
                  <p className="hint after" style={{ marginBottom: '0.8rem' }}>{t.people.latestOnly}</p>
                  <Questions t={t} asks={activeFromMe} named onDrop={(id) => run(async () => setAsks(await api<AskState>('DELETE', `/asks/${id}`)))} />
                </>
              ) : (
                <p className="hint after" style={{ marginBottom: 0 }}>{t.people.latestOnly}</p>
              )}
              <div className="q-more-bar">
                <a className="main button q-all-btn" href="#/questions">
                  <span className="q-all-title">{t.people.allQuestionsBtn}</span>
                  {(asks.to_me.length + freshAnswers.length) > 0 && (
                    <span className="q-all-badges">
                      <span className="q-badge q-badge-new">{t.people.newShort}: {asks.to_me.length + freshAnswers.length}</span>
                    </span>
                  )}
                </a>
              </div>
            </section>
          )
        })()}
      </div>
    </section>
  )
}

const NOTE_MAX_MS = 60_000
/** Private reminder about who this close person is: spoken or written. */
function PersonNote({ t, person, able, onSaved }: { t: Text; person: Person; able: boolean; onSaved: (note: string) => void }) {
  const [editing, setEditing] = useState(false)
  const [spoken, setSpoken] = useState(0)
  const [draft, setDraft] = useState(person.note ?? '')
  const { busy, error, run } = useAction(t)
  useEffect(() => { if (!editing) setDraft(person.note ?? '') }, [person.note, editing])
  const save = async () => onSaved((await api<{ note: string }>('PUT', `/people/${person.id}/note`, { note: draft })).note)
  return (
    <div className="person-note-wrap">
      {person.note && !editing && <p className="person-note">{person.note}</p>}
      <Notes t={t} kind="person" of={person.id} able={able} version={spoken} onWrite={() => setEditing(true)} onText={() => { api<Between>('GET', `/people/${person.id}`).then((r) => onSaved(r.person.note ?? ''), () => {}) }} />
      {!editing ? (
        <p className="person-note-btn">
          <button type="button" className="link" onClick={() => setEditing(true)}>{person.note ? t.people.noteEdit : t.people.noteAdd}</button>
        </p>
      ) : (
        <div className="person-note-editor page-block pastel pastel-sky">
          <p className="hint after">{t.people.noteHint}</p>
          <Form onSubmit={() => run(async () => { await save(); setEditing(false) })}>
            <label>{t.people.noteOrWrite}<textarea name="note" maxLength={300} rows={2} value={draft} placeholder={t.people.notePlaceholder} onChange={(e) => setDraft(e.target.value)} /></label>
            <SpeakNote t={t} kind="person" of={person.id} longest={NOTE_MAX_MS} hasText={Boolean(draft.trim())} able={able} first={t.people.noteVoice}
              before={async () => { if (draft.trim() !== (person.note ?? '').trim()) await save() }} onSent={() => { setSpoken((n) => n + 1); setEditing(false) }} />
            <Problem>{error}</Problem>
            <p className="row">
              <button className="main" disabled={busy}>{t.profile.save}</button>
              <button type="button" className="quiet" disabled={busy} onClick={() => setEditing(false)}>{t.confirm.cancel}</button>
            </p>
          </Form>
        </div>
      )}
    </div>
  )
}

const FEW = 6
/** Everything between the two people in one place. */
export function PersonPage({ t, language, id, video, able }: { t: Text; language: Language; id: string; video: boolean; able: boolean }) {
  const [data, setData] = useState<Between | null | undefined>(undefined)
  const [asks] = useFresh<AskState>('/asks')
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
  const { person, about, tree, greeting, photos = [], stories, mine, from_me, answered } = data
  const mainPhoto = photos.find((p) => p.main) ?? photos[0] ?? null
  const personAvatar = mainPhoto ? `/api/v1/people/${person.id}/about/photos/${mainPhoto.id}` : null
  const day = (at: string) => new Intl.DateTimeFormat(language, { dateStyle: 'long' }).format(new Date(at))
  // The stories already open come first; the order does not change while the person is choosing.
  const shown = every ? mine : mine.filter((m, i) => m.open || i < FEW)
  const flip = (m: Between['mine'][number]) => run(async () => { await allow(m.id, id, !m.open); setData({ ...data, mine: mine.map((x) => (x.id === m.id ? { ...x, open: !m.open, heard_at: null, sign: null } : x)), answered: answered.map((a) => (a.answer.id === m.id ? { ...a, open: !m.open } : a)) }) })
  const hasIncomingWaiting = Boolean(asks?.to_me.some((q) => q.person.id === id))
  const openQuestions = new Set<string>()
  for (const a of from_me) if (!a.answer && a.about) openQuestions.add(a.about.id)
  for (const a of asks?.to_me ?? []) if (a.person.id === id && a.about) openQuestions.add(a.about.id)
  const orderedStories = stories.map((m) => ({ m, status: sharedStatus(m, openQuestions) })).sort((a, b) => (SHARED_RANK[a.status] - SHARED_RANK[b.status]) || Date.parse(b.m.updated_at ?? b.m.recorded_at) - Date.parse(a.m.updated_at ?? a.m.recorded_at))
  return (
    <section>
      <div className="person-head">
        {personAvatar && <Avatar name={person.name} src={personAvatar} size="lg" />}
        <h1>{person.name}</h1>
      </div>
      <PersonNote t={t} person={person} able={able} onSaved={(note) => setData((cur) => cur && { ...cur, person: { ...cur.person, note } })} />
      <div className="big first"><a className="speak-go button center" href={`#/ask/${id}`}>{t.people.ask}</a></div>
      <Problem>{error}</Problem>
      <div className="page-blocks">
        {(about.length > 0 || greeting || photos.length > 0) && (
          <section className="page-block">
            <h2>{t.people.aboutPerson} · {person.name}</h2>
            {photos.length > 0 && (
              <PhotoGallery t={t} photos={photos} urlOf={(pid) => `/api/v1/people/${person.id}/about/photos/${pid}`} beside={`self:${person.id}`} readOnly />
            )}
            {greeting && (
              <div className="greeting-box" style={{ marginTop: photos.length ? '0.9rem' : 0, marginBottom: about.length ? '0.9rem' : 0 }}>
                <h3>{t.about.greetingTitle}</h3>
                <Deck t={t} src={`/api/v1/people/${person.id}/about/greeting`} ms={greeting.duration_ms} />
              </div>
            )}
            {about.length > 0 && <AboutLines t={t} items={about} beside={`self:${person.id}`} />}
          </section>
        )}

        {tree && tree.length > 0 && (
          <section className="page-block">
            <h2>{t.tree.title} · {person.name}</h2>
            <FamilyTree t={t} beside={`tree:${person.id}`} readOnly items={tree} ownerName={person.name} ownerAvatar={personAvatar} />
          </section>
        )}

        <SharedCollections t={t} person={id} />

        <section className="page-block">
          <h2>{t.people.shared}</h2>
          {orderedStories.length === 0 ? <p>{t.people.noStories}</p> : (
            <ul className="list memories shared-list">
              {orderedStories.map(({ m, status }) => <SharedStoryItem key={m.id} t={t} language={language} m={m} status={status} />)}
            </ul>
          )}
        </section>

        {(hasIncomingWaiting || answered.length > 0) && (
          <section className="page-block">
            <h2>{t.people.questionsOfToMe} · {person.name}</h2>
            <div className="q-groups">
              <AskedYou t={t} video={video} all person={id} embedded />
              {answered.length > 0 && (
                <div className="q-subgroup">
                  <h3>{t.people.youAnswered}</h3>
                  <ul className="list memories q-cards">
                    {answered.map((a) => (
                      <li key={a.id} className="ask-row q-card pastel pastel-mint">
                        <a className="go" href={`#/question/${a.id}`}>
                          <span>
                            <span className="said">{a.text || t.people.spoken}</span>
                            <small>{t.people.story} «{a.answer.title || t.memories.untitled}»</small>
                            <span className={a.open ? 'new' : 'asked'}>{a.open ? t.people.isOpen : t.people.isClosed}</span>
                          </span>
                        </a>
                      </li>
                    ))}
                  </ul>
                </div>
              )}
            </div>
          </section>
        )}

        {from_me.length > 0 && (
          <section className="page-block">
            <h2>{t.people.myQuestions}</h2>
            <Questions t={t} asks={from_me} onDrop={(ask) => run(async () => { await api('DELETE', `/asks/${ask}`); await load() })} />
          </section>
        )}

        <section className="page-block">
          <h2>{t.people.mayHear}</h2>
          {mine.length === 0 ? <p>{t.memories.empty}</p> : <p>{t.people.mayHearLead} {t.people.textToo}</p>}
          <ul className="list rows">
            {shown.map((m) => (
              <li key={m.id} className="pick pastel pastel-cream">
                <label className="tick"><input type="checkbox" checked={m.open} disabled={busy} onChange={() => flip(m)} />
                  <span>{m.title || t.memories.untitled}<small>{day(m.recorded_at)}{m.open && ` · ${m.sign ? t.signs[m.sign] : m.heard_at ? t.people.heard : t.people.notHeard}`}</small></span>
                  {m.sign && <span className="face" aria-hidden="true">{FACES[m.sign]}</span>}
                </label>
                <a className="link" href={`#/memory/${m.id}`}>{t.people.look}</a>
              </li>
            ))}
          </ul>
          {shown.length < mine.length && <button className="quiet" onClick={() => setEvery(true)}>{t.people.allMine}: {mine.length}</button>}
        </section>

        <section className="page-block">
          <h2>{t.people.removeTitle}</h2>
          {leaving ? (
            <div className="confirm-inline">
              <p>{t.people.partLead}</p>
              <p className="row">
                <button className="danger" disabled={busy} onClick={() => run(async () => { await api('DELETE', `/people/${id}`); finishAt('#/people') })}>{t.people.partFinal}</button>
                <button className="quiet" onClick={() => setLeaving(false)}>{t.confirm.cancel}</button>
              </p>
            </div>
          ) : (
            <>
              <p>{t.people.partLead}</p>
              <button className="quiet" onClick={() => setLeaving(true)}>{t.people.partFinal}</button>
            </>
          )}
        </section>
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
  const [dropping, setDropping] = useState(false)
  useEffect(() => { api('GET', `/asks/${id}`).catch((e) => setGone(e instanceof ApiFailure && e.code === 'not_found')) }, [id])
  const back = (href: string, label: string) => <p className="links"><a className="link" href={href}>{label}</a></p>
  if (gone) return <section className="card"><Problem>{t.people.questionGone}</Problem>{back('#/people', t.people.backToAll)}</section>
  if (!ask) return null
  const { person, answer, recording, mine } = ask
  const home = ask.own || ask.ai ? '#/people' : `#/person/${person.id}`
  const tale = answer ?? ask.about
  const e = t.memories.entry
  const toTale = tale && <a className="quiet button" href={`#/memory/${tale.id}`}>{t.people.openWhole}</a>
  const askedDay = new Intl.DateTimeFormat(language, { dateStyle: 'long' }).format(new Date(ask.at))
  return (
    <section className="card wide">
      <h1>{mine ? `${t.people.youAsk} ${person.name}` : ask.own ? e.wantedToTell : e.askedYou}</h1>
      <div className="page-blocks">
        <section className={ask.answered ? 'page-block pastel pastel-mint' : 'page-block pastel pastel-coral reply-card'}>
          <div className="entry-head">
            <span className="entry-tag">{askedDay}</span>
            <span className="entry-pill">{ask.voice ? e.askedByVoice : e.writtenAsText}</span>
          </div>
          {!mine && !ask.own && <p className="q-who"><b>{person.name}</b>{ask.ai && ` (${t.ai.ai})`} {t.people.asks}:</p>}
          <p className="reply-question">{ask.text || t.people.spoken}</p>
          {ask.voice && (
            <>
              {ask.text && <p className="q-voice-hint">{e.transcribedBy}</p>}
              <AskVoice t={t} ask={ask.id} ms={ask.voice.duration_ms} big />
            </>
          )}
        </section>

        <section className={ask.answered ? 'page-block pastel pastel-cream' : 'page-block pastel pastel-sky'}>
          <h2>{ask.answered ? t.people.theAnswer : t.people.waiting}</h2>
          {tale && <p>{answer ? t.people.answerIn : t.people.questionAbout} <b>«{tale.title || t.memories.untitled}»</b></p>}
          {recording && <Recorded t={t} memory={answer!.id} file={recording} words={recording.words} beside={toTale} onKnown={() => { if (mine) api('POST', `/memories/${answer!.id}/heard`).catch(() => {}) }} />}
          {!ask.answered && (mine ? <p>{t.people.waitingLead}</p> : <AnswerWays t={t} ask={ask} />)}
          {toTale && !recording && <div className="side-by-side to-tale">{toTale}</div>}
        </section>
      </div>
      <Problem>{error}</Problem>
      {!ask.answered && dropping ? (
        <div className="confirm-inline">
          <p><b>{t.people.dropQuestionConfirm}</b></p>
          <p className="row">
            <button type="button" className="danger" disabled={busy} onClick={() => run(async () => { await api('DELETE', `/asks/${ask.id}`); finishAt(home) })}>{t.people.dropQuestionYes}</button>
            <button type="button" className="quiet" onClick={() => setDropping(false)}>{t.confirm.cancel}</button>
          </p>
        </div>
      ) : (
        <p className="row q-drop-row">
          {mine && <a className="quiet button drop-question-btn" href={`#/ask/${person.id}${tale ? `/${tale.id}` : ''}`}>{t.people.askMore}</a>}
          {!ask.answered && <button type="button" className="quiet drop-question-btn" disabled={busy} onClick={() => setDropping(true)}>{t.people.dropQuestion}</button>}
        </p>
      )}
      {back(home, ask.own || ask.ai ? t.people.backToAll : `${t.people.toPerson} ${person.name}`)}
    </section>
  )
}

export function AskPage({ t, person, about, onDone }: { t: Text; person: string; about?: string; onDone: () => void }) {
  const [to, setTo] = useState<Person | null | undefined>(undefined)
  const [story, setStory] = useState<Memory | null>(null)
  const [text, setText] = useState('')
  const [sent, setSent] = useState(false)
  const { busy, error, run } = useAction(t)
  useEffect(() => { api<{ items: Person[] }>('GET', '/people').then((r) => setTo(r.items.find((p) => p.id === person) ?? null), () => setTo(null)) }, [person])
  useEffect(() => {
    setStory(null)
    if (!about) return
    api<{ memory: Memory }>('GET', `/memories/${about}`).then((r) => setStory(r.memory), () => {})
  }, [about])
  if (to === undefined) return null
  if (!to) return <section className="card"><Problem>{t.people.notClose}</Problem><a className="link" href="#/people">{t.people.title}</a></section>
  const send = () => run(async () => { await sendSpoken('ask', (notes) => api('POST', '/asks', { to: person, text, about: about ?? null, notes })); setText(''); setSent(true) })
  const passages = story?.media.map((f) => ({
    id: f.id,
    question: f.question,
    text: f.words?.segments.map((s) => s.text).filter(Boolean).join(' ').trim() ?? '',
  })).filter((p) => p.text || p.question) ?? []
  const hasStoryText = passages.some((p) => p.text)
  return (
    <section className={about ? 'card wide' : 'card tell-card'}>
      <h1>{sent ? t.people.sent : t.people.askTitle}</h1>
      <p>{sent ? t.people.sentLead : <>{t.people.to}: <b>{to.name}</b></>}</p>
      <div className="page-blocks">
        {!sent && story && (
          <section className="page-block pastel pastel-cream ask-story-box">
            <h2>{t.people.aboutStoryHead}: «{story.title || t.memories.untitled}»</h2>
            {hasStoryText ? (
              <div className="ask-story-scroll">
                {passages.map((p) => (
                  <div key={p.id} className="ask-story-part">
                    {p.question && <p className="ask-story-q">{p.question}</p>}
                    {p.text && <p className="said">{p.text}</p>}
                  </div>
                ))}
              </div>
            ) : (
              <p className="hint after">{t.people.aboutStoryNoText} <a className="link" href={`#/memory/${story.id}`}>{t.people.look}</a></p>
            )}
          </section>
        )}
        {sent ? (
          <section className="page-block pastel pastel-mint">
            <div className="big">
              <button className="main" onClick={onDone}>{t.tell.done}</button>
              <button className="quiet" onClick={() => setSent(false)}>{t.people.askMore}</button>
            </div>
          </section>
        ) : (
          <>
            <section className="page-block pastel pastel-mint">
              <AskAloud t={t} to={person} about={about} onSent={() => setSent(true)} />
            </section>
            <section className="page-block pastel pastel-cream">
              <Form onSubmit={send}>
                <label>{t.people.orWrite}<textarea name="text" required minLength={3} maxLength={2000} rows={4} value={text} onChange={(e) => setText(e.target.value)} /></label>
                <DictateButton t={t} place="text" home="send:ask:text" hasText={Boolean(text.trim())} onText={(w, m) => setText((prev) => applyDictated(prev, w, m).slice(0, 2000))} />
                <Problem>{error}</Problem>
                <div className="big">
                  <button className={text.trim() ? 'main' : 'quiet'} disabled={busy || text.trim().length < 3}>{t.people.sendQuestion}</button>
                </div>
                {!about && (
                  <div className="ideas">
                    <h3>{t.people.ideasTitle}</h3>
                    {t.people.ideas.map((i) => <button key={i} type="button" className="provider" onClick={() => setText(i)}>{i}</button>)}
                  </div>
                )}
              </Form>
            </section>
          </>
        )}
      </div>
    </section>
  )
}

const LONGEST_MS = 2 * 60_000
/** A question with the voice of the one who asks. It can be heard before it is sent. */
export function AskAloud({ t, to, about, path = '/asks/voice', onSent }: { t: Text; to: string; about?: string; path?: string; onSent: () => void }) {
  const [live, setLive] = useState<Awaited<ReturnType<typeof recordShort>> | null>(null)
  const [spoken, setSpoken] = useState<(Spoken & { url: string }) | null>(null)
  const here = useHere()
  const [problem, setProblem] = useState('')
  const { busy, error, run } = useAction(t)
  useEffect(() => () => live?.stop(), [live])
  useAwake(live !== null)
  useEffect(() => () => { if (spoken) URL.revokeObjectURL(spoken.url) }, [spoken])
  const start = () => run(async () => {
    setProblem('')
    setSpoken(null)
    try {
      setLive(await recordShort(LONGEST_MS, (s) => {
        setLive(null)
        if (s.empty || s.duration_ms <= 700) { setProblem(t.tell.emptyRecording); return }
        setSpoken({ ...s, url: URL.createObjectURL(s.sound) })
      }, here))
    } catch (e) {
      setProblem(reason(t, e, 'audio'))
    }
  })
  const send = () => run(async () => {
    const { sound, mime, duration_ms } = spoken!
    const query = new URLSearchParams({ to, duration_ms: String(Math.min(duration_ms, LONGEST_MS + 5000)), ...(about ? { about } : {}) })
    await api('POST', `${path}?${query}`, sound, { 'Content-Type': mime, 'X-Part-SHA256': await hashOf(await sound.arrayBuffer()) })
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
          <div className="big"><button className="speak-go" disabled={busy} onClick={start}>{t.people.askAloud}</button></div>
          <p className="hint under-big">{t.people.askAloudHint}</p>
        </>
      )}
      <Problem>{problem || error}</Problem>
    </div>
  )
}

/** A question from someone close, answered by voice or on camera. */
export function Reply({ t, user, onUser, id, video, branch, onDone }: { t: Text; user: User; onUser: (u: User) => void; id: string; video: boolean; /** The answer also begins a story of its own. */ branch: boolean; onDone: (memory?: string) => void }) {
  const [ask, setAsk] = useState<AskState['to_me'][number] | null | undefined>(undefined)
  useEffect(() => { api<AskState>('GET', '/asks').then((s) => setAsk(s.to_me.find((a) => a.id === id) ?? null), () => setAsk(null)) }, [id])
  if (ask === undefined) return null
  if (!ask) return <section className="card"><Problem>{t.people.noQuestion}</Problem><a className="link" href="#/memories">{t.memories.back}</a></section>
  return <Tell t={t} user={user} onUser={onUser} kind={video ? 'video' : 'audio'} answer={{ memory: ask.about?.id, branch: branch && Boolean(ask.about), aboutTitle: ask.about?.title, question: ask, from: ask.own ? undefined : { ...ask.person, ai: Boolean(ask.ai) }, shared: Boolean(ask.about) || Boolean(ask.ai?.sees_new) }} onDone={onDone} />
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

export function Listeners({ t, user, memory, onChange }: { t: Text; user: User; memory: string; onChange: (count: number) => void }) {
  const [people, setPeople] = useState<Listener[] | null>(null)
  type Reader = { id: string; name: string; open: boolean }
  const [agents, setAgents] = useState<Reader[]>([])
  const { busy, error, run } = useAction(t)
  const put = useCallback((list: Listener[]) => { setPeople(list); onChange(list.filter((p) => p.open).length) }, [])
  // A story given to an AI is read from far away, so the person shows first that it is them.
  const guard = useGuarded(t)
  useEffect(() => { api<{ people: Listener[]; agents: Reader[] }>('GET', `/memories/${memory}/access`).then((r) => { put(r.people); setAgents(r.agents) }, () => {}) }, [memory, put])
  if (!people) return null
  const change = (p: Listener) => run(async () => put((await allow(memory, p.id, !p.open)).people))
  return (
    <section className="story-section" id="who-hears">
      <h2>{t.people.whoHears}</h2>
      {people.length > 0 && <p>{t.people.textToo}</p>}
      {people.length === 0 && <p>{t.people.onlyYou} <a className="link" href="#/people">{t.people.invite}</a></p>}
      {people.length + agents.length > 0 && <div className="topic-part pastel pastel-mint"><ul className="list rows">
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
            <label className="tick"><input type="checkbox" checked={a.open} disabled={busy} onChange={() => (a.open ? run : guard.run)(async () => setAgents((await api<{ agents: Reader[] }>(a.open ? 'DELETE' : 'PUT', `/agents/${a.id}/memories/${memory}`)).agents))} />
              <span><b>{a.name}</b><small>{t.ai.readsText}</small></span>
            </label>
          </li>
        ))}
      </ul></div>}
      {guard.pending && <Confirm t={t} user={user} onDone={() => guard.run(guard.pending!.work)} onCancel={guard.forget} onLost={() => {}} />}
      <Problem>{error ?? guard.error}</Problem>
    </section>
  )
}
