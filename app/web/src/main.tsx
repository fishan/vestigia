import { lazy, StrictMode, Suspense, useCallback, useEffect, useState } from 'react'
import { createRoot } from 'react-dom/client'
import './style.css'
import { FontPicker, initFont } from './fonts.tsx'
import { api, ApiFailure, type CardSecrets, type Device, type LogEntry, type Provider, type User } from './api.ts'
import { CardNotice, CardScreen, CardSignIn, takeCardFromAddress } from './card.tsx'
import { OtherViews, Choice, Memories, MemoryPage, WaitingTalk } from './memories.tsx'
import { Agents, ConnectScreen, keptConnect, takeConnectFromAddress } from './ai.tsx'
import { ChatPage, keptQuestion, QuestionScreen, takeQuestionFromAddress } from './chat.tsx'
import { KnockOffer, KnockSetting, NewsBar, useKnocking, useNews } from './news.tsx'
import { AskPage, InviteBanner, InviteScreen, People, PersonPage, QuestionPage, Reply, SharedWithMe, keptInvite, takeFriendFromAddress, takeInviteFromAddress, useFriend, FriendBanner, FriendScreen, useInvite } from './people.tsx'
import { InstallSetting } from './install.tsx'
import { Help, helpFor } from './help.tsx'
import { Menu, ThemeSwitch } from './menu.tsx'
import { LegacyPage } from './legacy.tsx'
import { AreYouWell, FarewellPage, type Reported } from './farewell.tsx'
import { FeedbackPage, IdeasPage, TesterNotices, TesterPage } from './feedback.tsx'
import { AboutPage, TakeAll } from './own.tsx'
import { PublicTreePage } from './tree.tsx'
import { Foot, isPaper, PaperPage, siteOf } from './papers.tsx'
import { CirclePage, CirclePart, CirclesPage } from './circle.tsx'
import { ShelfPage } from './shelf.tsx'
import { CollectionPage, CollectionsPage, LifePage, SharedCollections } from './life.tsx'
import { CodeField, Form, Problem, useAction } from './parts.tsx'
import { speechList } from './speech.tsx'
import { dropStories, sendStories, useStories, watchStories, type Kind } from './stories.ts'
import { Home } from './home.tsx'
import { applyDictated, DictateButton, forgetLeft, settleDictated, setSpeechAble } from './notes.tsx'
import { QuickRecord } from './quick.tsx'
import { QuestionsPage } from './questions.tsx'
import { SpaceSetting } from './space.tsx'
import { TalkPage } from './talk.tsx'
import { Answer, Tell } from './tell.tsx'
import { texts, type Language, type Text } from './text.ts'
import { finishAt, startWay } from './way.ts'
import { Confirm, ProviderButtons, useGuarded, Ways } from './ways.tsx'

/** Only a few people ever need it, so the others do not load it. */
const AdminPage = lazy(() => import('./admin.tsx'))

initFont()

// What came back from Google or Microsoft. The address is cleaned so that a reload does not repeat the message.
const arrived = new URLSearchParams(location.search).get('sign_in')
if (arrived) history.replaceState(null, '', location.pathname)
const scanned = takeCardFromAddress()
takeInviteFromAddress()
takeConnectFromAddress()
takeFriendFromAddress()
takeQuestionFromAddress()
// These answers concern the ways to sign in, so the person returns to the page they came from.
if (['linked', 'linked_elsewhere', 'confirmed', 'other_account'].includes(arrived ?? '')) history.replaceState(null, '', (arrived === 'confirmed' && sessionStorage.getItem('confirming')) || '#/settings')
sessionStorage.removeItem('confirming')
startWay()

/** The page is kept in the address, so the Back button of the phone works as people expect. */
function usePage() {
  const [page, setPage] = useState(location.hash)
  useEffect(() => {
    // A link such as an invitation opened in a page that is already here is taken from the address on loading.
    let before = location.hash
    const change = () => {
      if (/^#\w+=/.test(location.hash)) return location.reload()
      // The parts of these two pages are only tabs: the page stays where it is under the finger.
      const [was, is] = [before, location.hash].map((x) => x.split('/')[1])
      before = location.hash
      setPage(before)
      if (was !== is || !['about', 'questions'].includes(is ?? '')) scrollTo(0, 0)
    }
    addEventListener('hashchange', change)
    return () => removeEventListener('hashchange', change)
  }, [])
  const [, name = '', detail = '', extra = ''] = page.split('/')
  return { name, detail, extra }
}
const goHome = () => { location.hash = '#/' }
const goTo = (memory?: string) => finishAt(memory ? `#/memory/${memory}` : '#/')

function SignIn({ t, language, joining, onDone, onCard }: { t: Text; language: Language; joining: boolean; onDone: (u: User, outcome?: string) => void; onCard: (card: CardSecrets) => void }) {
  const [email, setEmail] = useState('')
  const [code, setCode] = useState('')
  const [sent, setSent] = useState(false)
  const [note, setNote] = useState('')
  const [others, setOthers] = useState<Provider[]>([])
  const [withCard, setWithCard] = useState(Boolean(scanned))
  const { busy, error, run } = useAction(t)
  // The mailbox is known already, so the person does not have to type it.
  useEffect(() => { if (joining) api<{ email: string | null }>('GET', '/auth/join').then((r) => setEmail((v) => v || (r.email ?? ''))).catch(() => {}) }, [joining])
  const send = () => run(async () => {
    await api('POST', '/auth/code', { email, language })
    setNote(sent ? t.signIn.sentAgain : '')
    setCode('')
    setSent(true)
  })
  const enter = () => run(async () => {
    const reply = await api<{ user: User; joined: boolean } | { user: null; join_with: Provider[] }>('POST', '/auth/verify', { email, code, language, invite: keptInvite() })
    if (reply.user) onDone(reply.user, reply.joined ? 'linked' : undefined)
    else setOthers(reply.join_with)
  })
  const separate = () => run(async () => onDone((await api<{ user: User }>('POST', '/auth/join/separate', { language, invite: keptInvite() })).user))

  // The answer has to appear next to the button that was pressed.
  const fresh = useAction(t)
  const start = () => fresh.run(async () => {
    const reply = await api<{ user: User; card: CardSecrets }>('POST', '/auth/start', { language, invite: keptInvite() })
    onCard(reply.card)
    onDone(reply.user)
  })

  if (withCard) return <CardSignIn t={t} token={scanned} onDone={onDone} onBack={() => setWithCard(false)} />
  if (others.length) {
    return (
      <section className="card tell-card">
        <h1>{t.join.title}</h1>
        <div className="page-blocks">
          <section className="page-block pastel pastel-sky">
            <p>{t.join.lead}</p>
            <ProviderButtons t={t} language={language} only={others} />
            <Problem>{error}</Problem>
            <p className="links"><button className="link" disabled={busy} onClick={separate}>{t.join.separate}</button></p>
          </section>
        </div>
      </section>
    )
  }
  return sent ? (
    <section className="card tell-card">
      <h1>{t.signIn.codeTitle}</h1>
      <div className="page-blocks">
        <section className="page-block pastel pastel-cream">
          <p>{t.signIn.codeLead} <b>{email}</b></p>
          <Form onSubmit={enter}>
            <CodeField t={t} value={code} onChange={setCode} />
            <Problem>{error}</Problem>
            {note && !error && <p role="status">{note}</p>}
            <div className="big"><button className="main" disabled={busy}>{t.signIn.enter}</button></div>
          </Form>
          <p className="links">
            <button className="link" disabled={busy} onClick={send}>{t.signIn.again}</button>
            <button className="link" onClick={() => { setSent(false); setNote('') }}>{t.signIn.other}</button>
          </p>
        </section>
      </div>
    </section>
  ) : (
    <section className="card tell-card">
      <h1>{t.signIn.title}</h1>
      <div className="page-blocks">
        <section className="page-block pastel pastel-sky">
          {!joining && <ProviderButtons t={t} language={language} />}
          <p>{t.signIn.lead}</p>
          <Form onSubmit={send}>
            <label>{t.signIn.email}<input name="email" type="email" autoComplete="email" required maxLength={200} value={email} onChange={(e) => setEmail(e.target.value)} /></label>
            <Problem>{error}</Problem>
            <div className="big"><button className="main" disabled={busy}>{t.signIn.send}</button></div>
          </Form>
          {joining && <p className="hint after" style={{ marginTop: '0.8rem', marginBottom: 0 }}>{t.papers.joining} <a href="#/terms">{t.papers.joiningTerms}</a>.</p>}
        </section>
        {!joining && (
          <section className="page-block pastel pastel-mint">
            <h2>{t.card.name}</h2>
            <p className="hint after" style={{ marginBottom: '0.9rem' }}>{t.card.helper}</p>
            <div className="big">
              <button className="speak-go" disabled={fresh.busy} onClick={start}>{t.card.start}</button>
              <button className="provider" onClick={() => setWithCard(true)}>{t.card.have}</button>
            </div>
            <Problem>{fresh.error}</Problem>
            <p className="hint after" style={{ marginTop: '0.9rem', marginBottom: 0 }}>{t.papers.joining} <a href="#/terms">{t.papers.joiningTerms}</a>.</p>
          </section>
        )}
      </div>
    </section>
  )
}

function Welcome({ t, user, onChange, onLeave }: { t: Text; user: User; onChange: (u: User) => void; onLeave: () => void }) {
  const [name, setName] = useState(user.name?.slice(0, 80) ?? '')
  const { busy, error, run } = useAction(t)
  const save = () => run(async () => { const reply = await api<{ user: User }>('PATCH', '/me', { version: user.version, display_name: name }); settleDictated(); onChange(reply.user) })
  return (
    <section className="card">
      <h1>{t.welcome.title}</h1>
      <p>{t.welcome.lead}</p>
      <Form onSubmit={save}>
        <label>{t.profile.displayName}<input name="display_name" autoComplete="nickname" required maxLength={80} autoFocus value={name} onChange={(e) => setName(e.target.value)} /></label>
        <DictateButton t={t} place="name" home="self::name" compact hasText={Boolean(name.trim())} onText={(w, m) => setName((prev) => applyDictated(prev, w, m).slice(0, 80))} />
        <Problem>{error}</Problem>
        <button className="main" disabled={busy}>{t.welcome.next}</button>
      </Form>
      <p className="links"><button className="link" onClick={onLeave}>{t.card.back}</button></p>
    </section>
  )
}

function LanguageAndPrefs({ t, user, onChange }: { t: Text; user: User; onChange: (u: User) => void }) {
  const [draft, setDraft] = useState(user)
  const [saved, setSaved] = useState(false)
  const { busy, error, run } = useAction(t)
  useEffect(() => setDraft(user), [user])
  const edit = (change: Partial<User>) => { setDraft({ ...draft, ...change }); setSaved(false) }
  const save = () => run(async () => {
    try {
      const reply = await api<{ user: User }>('PATCH', '/me', {
        version: user.version,
        language: draft.language,
        speech_language: draft.speech_language,
        governance_preferences: draft.governance_preferences,
        archive_preferences: draft.archive_preferences,
      })
      onChange(reply.user)
      setSaved(true)
    } catch (e) {
      if (e instanceof ApiFailure && e.code === 'version_conflict') onChange((await api<{ user: User }>('GET', '/me')).user)
      throw e
    }
  })
  return (
    <section className="page-block pastel pastel-sky">
      <h2>{t.profile.langPrefsTitle}</h2>
      <Form onSubmit={save}>
        <label>{t.profile.language}
          <select value={draft.language} onChange={(e) => edit({ language: e.target.value as Language })}>
            {Object.entries(texts).map(([k, v]) => <option key={k} value={k}>{v.languageName}</option>)}
          </select>
        </label>
        <label>{t.speech.label}
          <select name="speech_language" value={draft.speech_language} onChange={(e) => edit({ speech_language: e.target.value })}>
            {speechList(t, user).map((l) => <option key={l.code} value={l.code} lang={l.code}>{l.name}</option>)}
          </select>
        </label>
        <p className="hint">{draft.speech_language === 'und' ? t.speech.otherLead : t.speech.missing}</p>
        <label>{t.assistant.setting}
          <select value={draft.archive_preferences.assistant} onChange={(e) => edit({ archive_preferences: { ...draft.archive_preferences, assistant: e.target.value as 'ask' } })}>
            {(['ask', 'always', 'never'] as const).map((k) => <option key={k} value={k}>{t.assistant.settings[k]}</option>)}
          </select>
        </label>
        <label>{t.profile.letters}
          <select value={draft.governance_preferences.email} onChange={(e) => edit({ governance_preferences: { ...draft.governance_preferences, email: e.target.value as 'off' } })}>
            {(['off', 'important', 'weekly'] as const).map((k) => <option key={k} value={k}>{t.profile[k]}</option>)}
          </select>
        </label>
        <Problem>{error}</Problem>
        <p className="row"><button className="main" disabled={busy}>{t.profile.save}</button> <span role="status">{saved && !error ? t.profile.saved : ''}</span></p>
      </Form>
      <p className="settings-about-link">{t.profile.nameMovedHint} <a className="link" href="#/about">{t.about.title} »</a></p>
    </section>
  )
}

const when = (language: Language, at: string) => new Intl.DateTimeFormat(language, { dateStyle: 'long', timeStyle: 'short' }).format(new Date(at))

function Devices({ t, language, onSignOut }: { t: Text; language: Language; onSignOut: () => Promise<void> }) {
  const [items, setItems] = useState<Device[]>([])
  const { busy, error, run } = useAction(t)
  const load = useCallback(async () => setItems((await api<{ items: Device[] }>('GET', '/auth/sessions')).items), [])
  useEffect(() => { load().catch(() => {}) }, [load])
  const end = (d: Device) => run(async () => {
    if (d.current) return onSignOut()
    await api('DELETE', `/auth/sessions/${d.id}`)
    await load()
  })
  return (
    <section className="page-block">
      <h2>{t.devices.title}</h2>
      <ul className="list">
        {items.map((d) => (
          <li key={d.id}>
            <span><b>{d.device}</b>{d.current && ` (${t.devices.current})`}<small>{t.devices.since} {when(language, d.created_at)}</small></span>
            <button className="quiet" disabled={busy} onClick={() => end(d)}>{d.current ? t.devices.signOut : t.devices.end}</button>
          </li>
        ))}
      </ul>
      <Problem>{error}</Problem>
    </section>
  )
}

function Log({ t, language, version }: { t: Text; language: Language; version: string }) {
  const [items, setItems] = useState<LogEntry[]>([])
  const [cursor, setCursor] = useState<number | null>(null)
  const { busy, error, run } = useAction(t)
  type Page = { items: LogEntry[]; next_cursor: number | null }
  useEffect(() => {
    let current = true
    api<Page>('GET', '/me/events?limit=5').then((p) => { if (current) { setItems(p.items); setCursor(p.next_cursor) } }).catch(() => {})
    return () => { current = false }
  }, [version])
  const more = () => run(async () => {
    const p = await api<Page>('GET', `/me/events?limit=20&cursor=${cursor}`)
    setItems([...items, ...p.items])
    setCursor(p.next_cursor)
  })
  return (
    <section className="page-block">
      <h2>{t.log.title}</h2>
      <p>{t.log.lead}</p>
      <ol className="list">
        {items.map((e) => <li key={e.id}><span><b>{t.log.types[e.type] ?? e.type}</b>{(e.data.device ?? e.data.agent ?? e.data.reason) && `: ${e.data.device ?? e.data.agent ?? e.data.reason}`}<small>{when(language, e.at)}</small></span></li>)}
      </ol>
      <Problem>{error}</Problem>
      {cursor && <button className="quiet" disabled={busy} onClick={more}>{t.log.more}</button>}
    </section>
  )
}

function Remove({ t, user, onLeave, onLog }: { t: Text; user: User; onLeave: () => void; onLog: () => void }) {
  const [asked, setAsked] = useState(false)
  const { busy, error, run, pending, forget } = useGuarded(t)
  const remove = () => run(async () => { await api('DELETE', '/me'); await dropStories().catch(() => {}); onLeave() })
  return (
    <section className="page-block pastel pastel-coral">
      <h2>{t.remove.title}</h2>
      <p>{t.remove.lead}</p>
      {pending ? <Confirm t={t} user={user} onDone={() => run(pending.work)} onCancel={() => { forget(); setAsked(false) }} onLost={onLog} />
        : asked ? <p className="row"><button className="danger" disabled={busy} onClick={remove}>{t.remove.final}</button> <button className="quiet" onClick={() => setAsked(false)}>{t.remove.cancel}</button></p>
          : <button className="quiet" onClick={() => setAsked(true)}>{t.remove.start}</button>}
      <Problem>{error}</Problem>
    </section>
  )
}

function App() {
  const [user, setUser] = useState<User | null | undefined>(undefined)
  const [guestLanguage, setGuestLanguage] = useState<Language>(navigator.language.startsWith('ru') ? 'ru' : 'en')
  const [offline, setOffline] = useState(false)
  const [changes, setChanges] = useState(0)
  const [reported, setReported] = useState<Reported | null>(null)
  const [outcome, setOutcome] = useState(arrived)
  const [card, setCard] = useState<CardSecrets | null>(null)
  const page = usePage()
  const { stories } = useStories()
  const [notSent, setNotSent] = useState(false)
  useEffect(() => { watchStories(user?.id ?? null); forgetLeft() }, [user?.id])
  useEffect(() => { setSpeechAble(Boolean(user?.features.understood)) }, [user?.features.understood])
  const [connect, setConnect] = useState(keptConnect)
  const [question, setQuestion] = useState(keptQuestion)
  const [invite, inviteDone] = useInvite(user === undefined ? undefined : user?.id ?? 'guest')
  const [friend, friendDone] = useFriend(user === undefined ? undefined : user?.id ?? 'guest')
  const language = user?.display_name ? user.language : guestLanguage
  const t = texts[language]
  useEffect(() => { document.documentElement.lang = language }, [language])
  useEffect(() => {
    api<{ user: User }>('GET', '/me').then((r) => setUser(r.user)).catch((e) => {
      setUser(null)
      setOffline(!(e instanceof ApiFailure) || e.code !== 'sign_in_required')
    })
  }, [])
  const leave = () => { setGuestLanguage(language); setOutcome(null); setCard(null); setLeaving(false); setNotSent(false); goHome(); setUser(null) }
  const [leaving, setLeaving] = useState(false)
  const signOut = async (withoutCard = false) => {
    // A story that has not been sent yet lives only on this device. The second press leaves anyway.
    if (stories.length && !notSent && !withoutCard) { setNotSent(true); sendStories(); return }
    try {
      await api('DELETE', '/auth/sessions/current', { without_card: withoutCard, unsent: stories.length > 0 })
      leave()
    } catch (e) {
      const code = e instanceof ApiFailure ? e.code : ''
      // The session has already ended: the way out must not be closed by that.
      if (code === 'sign_in_required') return leave()
      if (code !== 'card_first') return setOffline(true)
      setLeaving(true)
      if (!card) await api<{ card: CardSecrets }>('POST', '/auth/card').then((r) => setCard(r.card), () => setOffline(true))
    }
  }
  const noteChange = () => setChanges((n) => n + 1)

  const news = useNews(user?.id)
  // Whoever has come to the story knows about it already.
  // An invitation or a question that came with a link takes the place of the page.
  const topic = connect || question || friend || (invite && invite.state !== 'open') ? null : helpFor(page.name, page.extra)
  const known = page.name === 'memory' ? news.items.find((n) => n.memory?.id === page.detail)?.id : page.name === 'collection' ? news.items.find((n) => n.collection?.id === page.detail)?.id : page.name === 'circle' ? news.items.find((n) => n.circle?.id === page.detail)?.id : undefined
  useEffect(() => { if (known) news.seen([known]) }, [known])
  // Whoever looks at the list of documents has seen that there is a new report.
  const reports = page.name === 'admin' && page.detail === 'deaths' ? news.items.filter((n) => n.kind === 'report').map((n) => n.id).join() : ''
  useEffect(() => { if (reports) news.seen(reports.split(',')) }, [reports])
  // Somebody says that this person is no longer alive. The question stands above every page until it is answered.
  const worried = news.items.some((n) => n.kind === 'death')
  useEffect(() => {
    setReported(null)
    if (user?.id) api<{ reported: Reported | null }>('GET', '/me').then((r) => setReported(r.reported), () => {})
  }, [user?.id, worried])
  const knocking = useKnocking(t, user)
  const message = outcome && t.outcomes[outcome]

  return (
    <>
      <header>
        <a className="mark" href="#/" aria-label={`Vestigia. ${t.home.first}`}><img src="/logo.svg" alt="" width="108" height="25" />{user?.display_name && !card && news.items.length > 0 && <span className="count" aria-label={t.news.title}>{news.items.length}</span>}</a>
        {!user?.display_name && (
          <nav className="few" aria-label="Language">
            {Object.entries(texts).map(([k, v]) => <button key={k} className="link" lang={k} aria-pressed={k === language} onClick={() => setGuestLanguage(k as Language)}>{v.languageName}</button>)}
            <ThemeSwitch t={t} />
          </nav>
        )}
        {user?.display_name && (card || user.features.blocked) && <nav className="few"><button className="link" onClick={() => signOut()}>{t.home.signOut}</button><ThemeSwitch t={t} /></nav>}
        {user?.display_name && !card && !user.features.blocked && (
          <Menu t={t} place={`${page.name}/${page.detail}`}>
            <a className="link" href="#/memories" aria-current={['memories', 'stories', 'life', 'collections', 'collection', 'legacy'].includes(page.name) ? 'page' : undefined}>{t.home.archive}</a>
            <a className="link" href="#/people" aria-current={['people', 'person', 'question', 'questions'].includes(page.name) ? 'page' : undefined}>{t.people.title}</a>
            <a className="link" href="#/circles" aria-current={['circles', 'circle'].includes(page.name) ? 'page' : undefined}>{t.circle.menu}</a>
            <a className="link" href="#/about" aria-current={page.name === 'about' ? 'page' : undefined}>{t.about.title}</a>
            <a className="link" href="#/settings" aria-current={page.name === 'settings' ? 'page' : undefined}>{t.home.settings}</a>
            {user.features.panel && <a className="link" href="#/admin" aria-current={page.name === 'admin' ? 'page' : undefined}>{t.home.panel}</a>}
            <a className="link" href={siteOf(language)} target="_blank" rel="noreferrer">{t.home.website}</a>
            <ThemeSwitch t={t} />
            <button className="link" onClick={() => signOut()}>{t.home.signOut}</button>
          </Menu>
        )}
      </header>
      <main>
        {message && user !== undefined && <p className={['linked', 'joined', 'confirmed', 'email_taken'].includes(outcome) ? 'good' : 'problem'} role="status">{message}</p>}
        {!isSecureContext && <Problem>{t.errors.insecure!}</Problem>}
        {offline && <Problem>{t.errors.offline!}</Problem>}
        {notSent && stories.length > 0 && <Problem>{t.home.notSent}</Problem>}
        {page.name === 'tree' && page.detail ? <PublicTreePage key={page.detail} t={t} token={page.detail} />
        : isPaper(page.name) ? <PaperPage t={t} name={page.name} language={language} /> : <>
        {user === null && invite && <InviteBanner t={t} invite={invite} />}
        {user === null && friend && <FriendBanner t={t} friend={friend} />}
        {user === null && connect && <p className="good" role="status">{t.ai.signInFirst}</p>}
        {user === null && question && <p className="good" role="status">{t.chat.signInFirst}</p>}
        {user === null && <><Help t={t} topic="signIn" /><SignIn t={t} language={language} joining={outcome === 'email_taken'} onDone={(u, result) => { setOffline(false); setOutcome(result ?? null); setUser(u) }} onCard={setCard} /></>}
        {user && !user.display_name && !user.features.blocked && <Welcome t={t} user={user} onChange={setUser} onLeave={() => signOut()} />}
        {user?.display_name && card && <CardScreen t={t} user={user} card={card} leaving={leaving} onDone={() => { setCard(null); setLeaving(false); noteChange() }} onLeave={signOut} />}
        {user?.features.blocked && (
          <>
            {reported && <AreYouWell t={t} language={language} reported={reported} onDone={() => setReported(null)} />}
            <h1>{t.blocked.title}</h1>
            <p>{t.blocked.lead} <a href="mailto:vestigia.men@gmail.com">vestigia.men@gmail.com</a></p>
            <div className="stack"><TakeAll t={t} user={user} /><Log t={t} language={language} version={`${changes}`} /><Remove t={t} user={user} onLeave={leave} onLog={noteChange} /></div>
          </>
        )}
        {user?.display_name && !user.features.blocked && !card && (
          <>
            {reported && <AreYouWell t={t} language={language} reported={reported} onDone={() => setReported(null)} />}
            <TesterNotices t={t} active={Boolean(user.features.tester)} />
            <CardNotice t={t} language={language} version={`${user.version}-${changes}`} onCard={setCard} />
            {topic && <Help t={t} topic={topic} showBack={Boolean(page.name)} />}
            {['memories', 'stories', 'people', 'person', 'settings', 'memory', 'ask', 'chat'].includes(page.name) && <NewsBar t={t} items={news.items.filter((n) => n.kind !== 'death')} />}
            {connect ? <ConnectScreen t={t} user={user} language={language} request={connect} onDone={() => setConnect('')} />
              : invite && invite.state !== 'open' ? <InviteScreen t={t} invite={invite} onDone={inviteDone} />
              : friend ? <FriendScreen key={friend.token + friend.state} t={t} friend={friend} onDone={friendDone} />
              : question ? <QuestionScreen t={t} text={question} onDone={() => setQuestion('')} />
              : page.name === 'people' ? <>{knocking.state === 'ask' && <div className="notice"><KnockOffer t={t} knocking={knocking} /></div>}<People t={t} user={user} /></>
              : page.name === 'person' ? <PersonPage key={page.detail} t={t} video={user.features.video} able={user.features.understood} language={language} id={page.detail} />
              : page.name === 'circles' ? <CirclesPage t={t} />
              : page.name === 'circle' ? (page.extra ? <CirclePart key={page.detail + page.extra} t={t} user={user} onUser={setUser} id={page.detail} part={page.extra} /> : <CirclePage key={page.detail} t={t} language={language} id={page.detail} />)
              : page.name === 'about' ? <AboutPage t={t} user={user} onUser={setUser} language={language} initialTab={page.detail === 'life' || page.detail === 'tree' ? page.detail : undefined} focusTreeId={page.detail === 'tree' && page.extra ? page.extra : undefined} />
              : page.name === 'feedback' && user.features.tester ? <FeedbackPage t={t} able={user.features.understood} from={page.detail || undefined} />
              : page.name === 'tester' && user.features.tester ? <TesterPage t={t} />
              : page.name === 'ideas' && user.features.tester ? <IdeasPage t={t} />
              : page.name === 'talk' ? <TalkPage key={page.detail} t={t} user={user} onUser={setUser} id={page.detail || undefined} />
              : page.name === 'chat' ? <ChatPage key={page.detail} t={t} user={user} language={language} memory={page.detail || undefined} />
              : page.name === 'ask' ? <AskPage key={page.detail + page.extra} t={t} person={page.detail} about={page.extra || undefined} onDone={() => finishAt(page.extra ? `#/memory/${page.extra}` : `#/person/${page.detail}`)} />
              : page.name === 'farewell' ? <FarewellPage key={page.detail} t={t} user={user} language={language} person={page.detail} />
              : page.name === 'admin' && user.features.panel ? <Suspense><AdminPage t={t} user={user} language={language} part={page.detail} waiting={news.items.filter((n) => n.kind === 'check').length} onDecided={() => news.seen([])} /></Suspense>
              : page.name === 'legacy' ? <LegacyPage t={t} user={user} />
              : page.name === 'stories' ? <ShelfPage t={t} language={language} user={user} />
              : page.name === 'life' ? <LifePage t={t} language={language} />
              : page.name === 'collections' ? <CollectionsPage t={t} />
              : page.name === 'collection' ? <CollectionPage key={page.detail} able={user.features.understood} t={t} language={language} id={page.detail} />
              : page.name === 'question' ? <QuestionPage key={page.detail} t={t} language={language} id={page.detail} />
              : page.name === 'questions' ? <QuestionsPage t={t} language={language} video={user.features.video} initial={page.detail || undefined} />
              : page.name === 'reply' ? <Reply key={page.detail + page.extra} branch={page.extra === 'new'} t={t} user={user} onUser={setUser} id={page.detail} video={user.features.video && page.extra === 'video'} onDone={goTo} />
              : page.name === 'tell' ? <Tell key={page.detail + page.extra} link={page.extra || undefined} t={t} user={user} onUser={setUser} kind={user.features.video && page.detail === 'video' ? 'video' : 'audio' satisfies Kind} onDone={goTo} />
              : page.name === 'answer' ? <Answer key={page.detail} t={t} user={user} onUser={setUser} memory={page.detail} onDone={goTo} />
              : page.name === 'memory' ? <MemoryPage key={page.detail + page.extra} from={page.extra} user={user} able={user.features.understood} t={t} language={language} id={page.detail} video={user.features.video} onLeave={() => finishAt('#/stories')} />
                : page.name === 'memories' ? (
                  <>
                    <h1>{t.home.archive}</h1>
                    <div className="page-blocks">
                      <QuickRecord t={t} user={user} language={language} />
                      <WaitingTalk t={t} />
                      <Choice t={t} video={user.features.video} />
                      <OtherViews t={t} />
                      <SharedCollections t={t} />
                      <SharedWithMe t={t} language={language} />
                      <Memories t={t} language={language} />
                    </div>
                  </>
                ) : page.name !== 'settings' ? <Home t={t} user={user} language={language} news={news.items} onSeen={news.seen} knocking={knocking} /> : (
                  <>
                    <h1>{t.home.settings}</h1>
                    <div className="page-blocks">
                      <LanguageAndPrefs t={t} user={user} onChange={setUser} />
                      <FontPicker t={t} />
                      <Ways t={t} user={user} onChange={setUser} onLog={noteChange} onCard={setCard} />
                      <KnockSetting t={t} knocking={knocking} />
                      <InstallSetting t={t} />
                      <section className="page-block pastel pastel-warm">
                        <h2>{t.legacy.settingsTitle}</h2>
                        <p>{t.legacy.settingsLead}</p>
                        <p className="row"><a className="button main" href="#/legacy">{t.legacy.settingsButton}</a></p>
                      </section>
                      <SpaceSetting t={t} />
                      <TakeAll t={t} user={user} />
                      <details className="page-block settings-extra">
                        <summary>
                          <span className="settings-extra-title">{t.settingsExtra.title}</span>
                          <span className="settings-extra-hint">{t.settingsExtra.hint}</span>
                        </summary>
                        <div className="settings-extra-body">
                          <Agents t={t} user={user} language={language} onLog={noteChange} />
                          <Devices t={t} language={language} onSignOut={() => signOut()} />
                          <Log t={t} language={language} version={`${user.version}-${changes}`} />
                        </div>
                      </details>
                      <Remove t={t} user={user} onLeave={leave} onLog={noteChange} />
                    </div>
                  </>
                )}
          </>
        )}
        </>}
      </main>
      <Foot t={t} language={language} tester={Boolean(user?.display_name && !user.features.blocked && !card && user.features.tester)} place={page.name} />
    </>
  )
}

createRoot(document.getElementById('root')!).render(<StrictMode><App /></StrictMode>)
