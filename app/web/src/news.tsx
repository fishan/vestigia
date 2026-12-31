import { useCallback, useEffect, useState } from 'react'
import { api, type User } from './api.ts'
import { Named, Problem, useAction } from './parts.tsx'
import type { Text } from './text.ts'

export type NewsItem = { id: string; who: string | null; kind: 'notice' | 'question' | 'story' | 'collection' | 'circle' | 'circle_reply' | 'circle_question' | 'friend' | 'friends' | 'heard' | 'sign' | 'card' | 'keeper' | 'keeper_yes' | 'keeper_no' | 'keeper_free' | 'death' | 'alive' | 'death_document' | 'death_checked' | 'report' | 'check'; text: string; memory: { id: string; title: string } | null; collection: { id: string; title: string } | null; circle: { id: string; title: string } | null }
type News = { items: NewsItem[] }

/** Where those who check documents look at them. */
const DOCUMENTS = '#/admin/deaths'
const TITLE = document.title
const showCount = (n: number) => {
  document.title = n ? `(${n}) ${TITLE}` : TITLE
  void (n ? navigator.setAppBadge?.(n) : navigator.clearAppBadge?.())?.catch(() => {})
}

/** Looks also while the page is in the background: the number in its title is seen among other tabs. */
export function useNews(user: string | undefined) {
  const [items, setItems] = useState<NewsItem[]>([])
  useEffect(() => {
    setItems([])
    if (!user) return
    let current = true
    const look = () => api<News>('GET', '/news').then((r) => { if (current) setItems(r.items) }, () => {})
    look()
    const timer = setInterval(look, 20_000)
    document.addEventListener('visibilitychange', look)
    return () => { current = false; clearInterval(timer); document.removeEventListener('visibilitychange', look) }
  }, [user])
  useEffect(() => showCount(items.length), [items.length])
  const seen = useCallback((ids: string[]) => { api<News>('POST', '/news/seen', { ids }).then((r) => setItems(r.items), () => {}) }, [])
  return { items, seen }
}

/** On the main page. Questions, requests, and the card have places of their own there, so they are only counted. */
export function NewsList({ t, items, onSeen }: { t: Text; items: NewsItem[]; onSeen: (ids: string[]) => void }) {
  const others = items.filter((n) => ['question', 'friend', 'card', 'keeper', 'death'].includes(n.kind)).map((n) => n.id).join()
  useEffect(() => {
    if (!others) return
    const look = () => { if (document.visibilityState === 'visible') timer = setTimeout(() => onSeen(others.split(',')), 4000) }
    let timer: ReturnType<typeof setTimeout> | undefined
    look()
    document.addEventListener('visibilitychange', look)
    return () => { clearTimeout(timer); document.removeEventListener('visibilitychange', look) }
  }, [others, onSeen])
  return items.filter((n) => ['notice', 'story', 'collection', 'circle', 'circle_reply', 'circle_question', 'friends', 'heard', 'sign', 'keeper_yes', 'keeper_no', 'keeper_free', 'alive', 'death_document', 'death_checked', 'report', 'check'].includes(n.kind)).map((n) => (
    <section key={n.id} className={`panel ask notice news${n.kind === 'notice' ? ' letter' : ''}`}>
      <p className="said"><Named name={n.who}>{n.text}</Named>{n.memory && ` · ${n.memory.title || t.memories.untitled}`}{n.collection && ` · ${n.collection.title}`}{n.circle && ` · ${n.circle.title}`}</p>
      {n.circle && <div className="big"><a className="main button" href={`#/circle/${n.circle.id}`} onClick={() => onSeen([n.id])}>{t.circle.look}</a></div>}
      {n.collection && <div className="big"><a className="main button" href={`#/collection/${n.collection.id}`} onClick={() => onSeen([n.id])}>{t.people.hear}</a></div>}
      {n.kind === 'story' && <div className="big"><a className="main button" href={`#/memory/${n.memory!.id}`} onClick={() => onSeen([n.id])}>{t.people.hear}</a></div>}
      {(n.kind === 'keeper_no' || n.kind === 'keeper_free') && <div className="big"><a className="main button" href="#/legacy" onClick={() => onSeen([n.id])}>{t.news.look}</a></div>}
      {(n.kind === 'check' || n.kind === 'report') && <div className="big"><a className="main button" href={DOCUMENTS}>{n.kind === 'check' ? t.news.toCheck : t.news.look}</a></div>}
      {n.kind !== 'check' && <p className="links"><button className="link" onClick={() => onSeen([n.id])}>{n.kind === 'story' || n.collection || n.circle ? t.card.later : t.news.good}</button></p>}
    </section>
  ))
}

/** On other pages one line is enough. */
export const NewsBar = ({ t, items }: { t: Text; items: NewsItem[] }) => items.length > 0 && (
  <p className="newsbar" role="status"><span><Named name={items[0]!.who}>{items[0]!.text.split('\n')[0]!}</Named></span> <a className="link" href={['check', 'report'].includes(items[0]!.kind) ? DOCUMENTS : items[0]!.circle ? `#/circle/${items[0]!.circle.id}` : items[0]!.kind === 'question' && items[0]!.memory ? `#/memory/${items[0]!.memory.id}` : '#/'}>{t.news.look}</a></p>
)

// ---- Knocking on the device

const OFF = 'vestigia-news-off'
const canKnock = 'serviceWorker' in navigator && 'PushManager' in window && 'Notification' in window
/** Safari on iPhone allows it only to pages kept on the Home Screen. */
const onApple = /iPhone|iPad/.test(navigator.userAgent) || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1)

async function connect() {
  await navigator.serviceWorker.register('/sw.js')
  const { pushManager } = await navigator.serviceWorker.ready
  const { key } = await api<{ key: string }>('GET', '/devices')
  const wanted = Uint8Array.from(atob(key.replaceAll('-', '+').replaceAll('_', '/')), (c) => c.charCodeAt(0))
  let subscription = await pushManager.getSubscription()
  const now = subscription?.options.applicationServerKey
  // The key of the server has changed, so the old address is of no use.
  if (subscription && now && new Uint8Array(now).join() !== wanted.join()) { await subscription.unsubscribe(); subscription = null }
  subscription ??= await pushManager.subscribe({ userVisibleOnly: true, applicationServerKey: wanted })
  await api('PUT', '/devices', { endpoint: subscription.endpoint })
}

export type Knocking = { state: 'ask' | 'on' | 'off' | 'refused' | 'home' | 'impossible'; busy: boolean; error: string; turnOn: () => void; turnOff: () => void; test: () => void; dismissed: boolean }
export function useKnocking(t: Text, user: User | null | undefined): Knocking {
  const look = (): Knocking['state'] => !canKnock ? (onApple ? 'home' : 'impossible') : Notification.permission === 'denied' ? 'refused' : localStorage.getItem(OFF) ? 'off' : Notification.permission === 'granted' ? 'on' : 'ask'
  const [state, setState] = useState(look)
  const { busy, error, run } = useAction(t)
  // Every sign-in is a new one for the server, so an agreement given earlier is confirmed quietly.
  useEffect(() => { if (user && look() === 'on') connect().catch(() => {}) }, [user?.id])
  return {
    state, busy, error, dismissed: Boolean(localStorage.getItem(OFF)),
    turnOn: () => run(async () => {
      if ((await Notification.requestPermission()) === 'granted') { localStorage.removeItem(OFF); setState('on'); await connect().catch((e) => { setState('off'); throw e }) } else setState(look())
    }),
    turnOff: () => run(async () => {
      localStorage.setItem(OFF, '1')
      setState(look())
      await api('DELETE', '/devices')
    }),
    test: () => run(async () => {
      const reg = await navigator.serviceWorker.ready
      await reg.showNotification('Vestigia', { body: t.news.testBody, tag: 'test', icon: '/icon-192.png' })
    }),
  }
}

export const KnockOffer = ({ t, knocking }: { t: Text; knocking: Knocking }) => knocking.state !== 'ask' ? null : (
  <section className="page-block">
    <h2>{t.news.title}</h2>
    <p>{t.news.offer}</p>
    <Problem>{knocking.error}</Problem>
    <p className="row">
      <button type="button" className="speak-go" disabled={knocking.busy} onClick={knocking.turnOn}>{t.news.yes}</button>
      <button type="button" className="link" disabled={knocking.busy} onClick={knocking.turnOff}>{t.news.no}</button>
    </p>
  </section>
)

export const KnockSetting = ({ t, knocking }: { t: Text; knocking: Knocking }) => (
  <section className="page-block pastel pastel-mint">
    <h2>{t.news.title}</h2>
    <p>{knocking.state === 'on' ? t.news.on : knocking.state === 'refused' ? t.news.refused : knocking.state === 'home' ? t.news.home : knocking.state === 'impossible' ? t.news.impossible : t.news.off}</p>
    <Problem>{knocking.error}</Problem>
    {['ask', 'off'].includes(knocking.state) && <button type="button" className="speak-go" disabled={knocking.busy} onClick={knocking.turnOn}>{t.news.yes}</button>}
    {knocking.state === 'on' && (
      <p className="row">
        <button type="button" className="quiet" disabled={knocking.busy} onClick={knocking.test}>{t.news.test}</button>
        <button type="button" className="link" disabled={knocking.busy} onClick={knocking.turnOff}>{t.news.stop}</button>
      </p>
    )}
  </section>
)
