import { StrictMode, useCallback, useEffect, useState, type FormEvent, type ReactNode } from 'react'
import { createRoot } from 'react-dom/client'
import '@fontsource-variable/rubik/index.css'
import './style.css'
import { api, ApiFailure, type Device, type LogEntry, type User } from './api.ts'
import { texts, type Language, type Text } from './text.ts'

/** Runs an action, blocks the button meanwhile, and turns a failure into a clear message. */
function useAction(t: Text) {
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')
  const run = async (work: () => Promise<void>) => {
    setBusy(true)
    setError('')
    try {
      await work()
    } catch (e) {
      setError(t.errors[e instanceof ApiFailure ? e.code : 'internal'] ?? t.errors.internal!)
    } finally {
      setBusy(false)
    }
  }
  return { busy, error, run }
}

const Problem = ({ children }: { children: string }) => (children ? <p className="problem" role="alert">{children}</p> : null)

function Form({ onSubmit, children }: { onSubmit: () => void; children: ReactNode }) {
  return <form onSubmit={(e: FormEvent) => { e.preventDefault(); onSubmit() }}>{children}</form>
}

function CodeField({ t, value, onChange }: { t: Text; value: string; onChange: (v: string) => void }) {
  return (
    <label>{t.signIn.code}
      <input className="code" name="code" inputMode="numeric" autoComplete="one-time-code" maxLength={6} pattern="\d{6}" required autoFocus
        value={value} onChange={(e) => onChange(e.target.value.replace(/\D/g, ''))} />
    </label>
  )
}

function SignIn({ t, language, onDone }: { t: Text; language: Language; onDone: (u: User) => void }) {
  const [email, setEmail] = useState('')
  const [code, setCode] = useState('')
  const [sent, setSent] = useState(false)
  const [note, setNote] = useState('')
  const { busy, error, run } = useAction(t)
  const send = () => run(async () => {
    await api('POST', '/auth/code', { email, language })
    setNote(sent ? t.signIn.sentAgain : '')
    setCode('')
    setSent(true)
  })
  const enter = () => run(async () => onDone((await api<{ user: User }>('POST', '/auth/verify', { email, code, language })).user))

  return sent ? (
    <section className="card">
      <h1>{t.signIn.codeTitle}</h1>
      <p>{t.signIn.codeLead} <b>{email}</b></p>
      <Form onSubmit={enter}>
        <CodeField t={t} value={code} onChange={setCode} />
        <Problem>{error}</Problem>
        {note && !error && <p role="status">{note}</p>}
        <button className="main" disabled={busy}>{t.signIn.enter}</button>
      </Form>
      <p className="links">
        <button className="link" disabled={busy} onClick={send}>{t.signIn.again}</button>
        <button className="link" onClick={() => { setSent(false); setNote('') }}>{t.signIn.other}</button>
      </p>
    </section>
  ) : (
    <section className="card">
      <h1>{t.signIn.title}</h1>
      <p>{t.signIn.lead}</p>
      <Form onSubmit={send}>
        <label>{t.signIn.email}<input name="email" type="email" autoComplete="email" required maxLength={200} value={email} onChange={(e) => setEmail(e.target.value)} /></label>
        <Problem>{error}</Problem>
        <button className="main" disabled={busy}>{t.signIn.send}</button>
      </Form>
    </section>
  )
}

function Welcome({ t, user, onChange }: { t: Text; user: User; onChange: (u: User) => void }) {
  const [name, setName] = useState('')
  const { busy, error, run } = useAction(t)
  const save = () => run(async () => onChange((await api<{ user: User }>('PATCH', '/me', { version: user.version, display_name: name })).user))
  return (
    <section className="card">
      <h1>{t.welcome.title}</h1>
      <p>{t.welcome.lead}</p>
      <Form onSubmit={save}>
        <label>{t.profile.displayName}<input name="display_name" autoComplete="nickname" required maxLength={80} autoFocus value={name} onChange={(e) => setName(e.target.value)} /></label>
        <Problem>{error}</Problem>
        <button className="main" disabled={busy}>{t.welcome.next}</button>
      </Form>
    </section>
  )
}

function Profile({ t, user, onChange }: { t: Text; user: User; onChange: (u: User) => void }) {
  const [draft, setDraft] = useState(user)
  const [saved, setSaved] = useState(false)
  const { busy, error, run } = useAction(t)
  useEffect(() => setDraft(user), [user])
  const edit = (change: Partial<User>) => { setDraft({ ...draft, ...change }); setSaved(false) }
  const save = () => run(async () => {
    try {
      const reply = await api<{ user: User }>('PATCH', '/me', {
        version: user.version, display_name: draft.display_name, name: draft.name || null, language: draft.language, governance_preferences: draft.governance_preferences,
      })
      onChange(reply.user)
      setSaved(true)
    } catch (e) {
      if (e instanceof ApiFailure && e.code === 'version_conflict') onChange((await api<{ user: User }>('GET', '/me')).user)
      throw e
    }
  })
  return (
    <section>
      <h2>{t.profile.title}</h2>
      <Form onSubmit={save}>
        <label>{t.profile.displayName}<input name="display_name" required maxLength={80} value={draft.display_name} onChange={(e) => edit({ display_name: e.target.value })} /></label>
        <label>{t.profile.name}<input name="name" autoComplete="name" maxLength={120} value={draft.name ?? ''} onChange={(e) => edit({ name: e.target.value })} aria-describedby="name-hint" /></label>
        <p className="hint" id="name-hint">{t.profile.nameHint}</p>
        <label>{t.profile.language}
          <select value={draft.language} onChange={(e) => edit({ language: e.target.value as Language })}>
            {Object.entries(texts).map(([k, v]) => <option key={k} value={k}>{v.languageName}</option>)}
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
    </section>
  )
}

const when = (language: Language, at: string) => new Intl.DateTimeFormat(language, { dateStyle: 'long', timeStyle: 'short' }).format(new Date(at))

function Devices({ t, language, onLeave }: { t: Text; language: Language; onLeave: () => void }) {
  const [items, setItems] = useState<Device[]>([])
  const { busy, error, run } = useAction(t)
  const load = useCallback(async () => setItems((await api<{ items: Device[] }>('GET', '/auth/sessions')).items), [])
  useEffect(() => { load().catch(() => {}) }, [load])
  const end = (d: Device) => run(async () => {
    await api('DELETE', `/auth/sessions/${d.id}`)
    if (d.current) onLeave()
    else await load()
  })
  return (
    <section>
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

function Log({ t, language, version }: { t: Text; language: Language; version: number }) {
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
    <section>
      <h2>{t.log.title}</h2>
      <p>{t.log.lead}</p>
      <ol className="list">
        {items.map((e) => <li key={e.id}><span><b>{t.log.types[e.type] ?? e.type}</b>{e.data.device && `: ${e.data.device}`}<small>{when(language, e.at)}</small></span></li>)}
      </ol>
      <Problem>{error}</Problem>
      {cursor && <button className="quiet" disabled={busy} onClick={more}>{t.log.more}</button>}
    </section>
  )
}

function Remove({ t, user, onLeave }: { t: Text; user: User; onLeave: () => void }) {
  const [asked, setAsked] = useState(false)
  const [code, setCode] = useState('')
  const { busy, error, run } = useAction(t)
  const ask = () => run(async () => { await api('POST', '/auth/code', { email: user.email, language: user.language }); setAsked(true) })
  const remove = () => run(async () => { await api('POST', '/auth/confirm', { code }); await api('DELETE', '/me'); onLeave() })
  return (
    <section>
      <h2>{t.remove.title}</h2>
      <p>{t.remove.lead}</p>
      {asked ? (
        <Form onSubmit={remove}>
          <p>{t.remove.confirm} <b>{user.email}</b></p>
          <CodeField t={t} value={code} onChange={setCode} />
          <Problem>{error}</Problem>
          <p className="row"><button className="danger" disabled={busy}>{t.remove.final}</button> <button type="button" className="quiet" onClick={() => { setAsked(false); setCode('') }}>{t.remove.cancel}</button></p>
        </Form>
      ) : (<><Problem>{error}</Problem><button className="quiet" disabled={busy} onClick={ask}>{t.remove.start}</button></>)}
    </section>
  )
}

function App() {
  const [user, setUser] = useState<User | null | undefined>(undefined)
  const [guestLanguage, setGuestLanguage] = useState<Language>(navigator.language.startsWith('ru') ? 'ru' : 'en')
  const [offline, setOffline] = useState(false)
  const language = user?.display_name ? user.language : guestLanguage
  const t = texts[language]
  useEffect(() => { document.documentElement.lang = language }, [language])
  useEffect(() => {
    api<{ user: User }>('GET', '/me').then((r) => setUser(r.user)).catch((e) => {
      setUser(null)
      setOffline(!(e instanceof ApiFailure) || e.code !== 'sign_in_required')
    })
  }, [])
  const leave = () => { setGuestLanguage(language); setUser(null) }

  return (
    <>
      <header>
        <b className="mark">Vestigia</b>
        {!user?.display_name && (
          <nav aria-label="Language">
            {Object.entries(texts).map(([k, v]) => <button key={k} className="link" lang={k} aria-pressed={k === language} onClick={() => setGuestLanguage(k as Language)}>{v.languageName}</button>)}
          </nav>
        )}
      </header>
      <main>
        {offline && user === null && <Problem>{t.errors.offline!}</Problem>}
        {user === null && <SignIn t={t} language={language} onDone={(u) => { setOffline(false); setUser(u) }} />}
        {user && !user.display_name && <Welcome t={t} user={user} onChange={setUser} />}
        {user?.display_name && (
          <>
            <h1>{t.home.hello}, {user.display_name}!</h1>
            <p className="lead">{t.home.soon}</p>
            <div className="columns">
              <Profile t={t} user={user} onChange={setUser} />
              <div>
                <Devices t={t} language={language} onLeave={leave} />
                <Log t={t} language={language} version={user.version} />
                <Remove t={t} user={user} onLeave={leave} />
              </div>
            </div>
          </>
        )}
      </main>
    </>
  )
}

createRoot(document.getElementById('root')!).render(<StrictMode><App /></StrictMode>)
