import { useCallback, useEffect, useState } from 'react'
import { api, ApiFailure, go, type CardSecrets, type CardState, type Methods, type Provider, type User } from './api.ts'
import { SecretFields, ShowCard, type Shown } from './card.tsx'
import { settleDictated } from './notes.tsx'
import { keptInvite } from './people.tsx'
import { CodeField, Form, Problem, useAction } from './parts.tsx'
import type { Language, Text } from './text.ts'

export const PROVIDER_NAMES: Record<Provider, string> = { google: 'Google', microsoft: 'Microsoft', facebook: 'Facebook', telegram: 'Telegram', yahoo: 'Yahoo' }

function Logo({ name }: { name: Provider }) {
  if (name === 'facebook') return <svg viewBox="0 0 24 24" aria-hidden="true"><circle cx="12" cy="12" r="12" fill="#0866ff" /><path fill="#fff" d="M13.4 24v-8.9h3l.6-3.5h-3.6V9.4c0-1 .5-1.9 2-1.9H17v-3s-1.4-.2-2.7-.2c-2.8 0-4.6 1.7-4.6 4.7v2.6h-3v3.5h3V24a12 12 0 0 0 3.7 0z" /></svg>
  if (name === 'telegram') return <svg viewBox="0 0 24 24" aria-hidden="true"><circle cx="12" cy="12" r="12" fill="#229ed9" /><path fill="#fff" d="M5.4 11.9c3.5-1.5 5.8-2.5 7-3 3.300-1.400 4-1.600 4.500-1.600.1 0 .3 0 .5.200.1.1.2.2.2.4v.5c-.2 1.900-1 6.500-1.400 8.600-.2.9-.5 1.200-.8 1.200-.7.1-1.200-.500-1.900-.900l-2.600-1.800c-1.200-.8-.4-1.200.3-1.900.200-.200 3.100-2.900 3.200-3.100 0 0 0-.1-.1-.2h-.2c-.1 0-1.700 1.100-4.700 3.100-.4.300-.8.400-1.200.400-.4 0-1.200-.200-1.700-.400-.7-.200-1.200-.300-1.200-.7.1-.2.4-.5 1.100-.8z" /></svg>
  if (name === 'yahoo') return <svg viewBox="0 0 24 24" aria-hidden="true"><rect width="24" height="24" rx="5" fill="#6001d2" /><path fill="#fff" d="M3.500 8.500h3.400l2 5 2-5h3.300L9.200 20.500H5.900l1.400-3.200zM17.200 4h3.600l-3.200 7.800H14zM15 13a2 2 0 1 1 0 4 2 2 0 0 1 0-4z" /></svg>
  return name === 'google' ? (
    <svg viewBox="0 0 48 48" aria-hidden="true">
      <path fill="#EA4335" d="M24 9.5c3.54 0 6.71 1.22 9.21 3.6l6.85-6.85C35.9 2.38 30.47 0 24 0 14.62 0 6.51 5.38 2.56 13.22l7.98 6.19C12.43 13.72 17.74 9.5 24 9.5z" />
      <path fill="#4285F4" d="M46.98 24.55c0-1.57-.15-3.09-.38-4.55H24v9.02h12.94c-.58 2.96-2.26 5.48-4.78 7.18l7.73 6c4.51-4.18 7.09-10.36 7.09-17.65z" />
      <path fill="#FBBC05" d="M10.53 28.59c-.48-1.45-.76-2.99-.76-4.59s.27-3.14.76-4.59l-7.98-6.19C.92 16.46 0 20.12 0 24c0 3.88.92 7.54 2.56 10.78l7.97-6.19z" />
      <path fill="#34A853" d="M24 48c6.48 0 11.93-2.13 15.89-5.81l-7.73-6c-2.15 1.45-4.92 2.3-8.16 2.3-6.26 0-11.57-4.22-13.47-9.91l-7.98 6.19C6.51 42.62 14.62 48 24 48z" />
    </svg>
  ) : (
    <svg viewBox="0 0 21 21" aria-hidden="true">
      <path fill="#f25022" d="M0 0h10v10H0z" /><path fill="#7fba00" d="M11 0h10v10H11z" /><path fill="#00a4ef" d="M0 11h10v10H0z" /><path fill="#ffb900" d="M11 11h10v10H11z" />
    </svg>
  )
}

/** Offers the services that this server is set up for, or only the given ones. */
export function ProviderButtons({ t, language, only }: { t: Text; language: Language; only?: Provider[] }) {
  const [names, setNames] = useState<Provider[]>(only ?? [])
  const [atHome, setAtHome] = useState(false)
  const [closed, setClosed] = useState(false)
  const { busy, error, run } = useAction(t)
  useEffect(() => {
    if (only) return
    let timer = 0
    // A button must not vanish because the server was a moment late.
    const look = () => { api<{ items: Provider[]; at_home: boolean; by_invitation: boolean }>('GET', '/auth/providers').then((r) => { setNames(r.items); setAtHome(r.at_home); setClosed(r.by_invitation && !keptInvite()) }, () => { timer = window.setTimeout(look, 2000) }) }
    look()
    return () => clearTimeout(timer)
  }, [only])
  const note = closed && <p className="panel">{t.signIn.byInvitation}</p>
  if (atHome) return <>{note}<p className="panel">{t.signIn.atHome}</p></>
  if (!names.length) return note || null
  return (
    <>
    {note}
    <div className="providers">
      {names.map((name) => (
        <button key={name} className="provider" disabled={busy} onClick={() => run(() => go(`/auth/providers/${name}`, { language, invite: keptInvite() }))}>
          <Logo name={name} />{t.signIn.with} {PROVIDER_NAMES[name]}
        </button>
      ))}
      <Problem>{error}</Problem>
      {!only && <p className="or">{t.signIn.or}</p>}
    </div>
    </>
  )
}

/** Runs an action; if the server first wants to be sure who is there, remembers it until the person confirms. */
export function useGuarded(t: Text) {
  const { busy, error, run: act } = useAction(t)
  const [pending, setPending] = useState<{ work: () => Promise<void> } | null>(null)
  const run = (work: () => Promise<void>) => act(async () => {
    setPending(null)
    try {
      await work()
    } catch (e) {
      if (!(e instanceof ApiFailure) || e.code !== 'confirmation_required') throw e
      setPending({ work })
    }
  })
  return { busy, error, run, pending, forget: () => setPending(null) }
}

export function Confirm({ t, user, onDone, onCancel, onLost }: { t: Text; user: User; onDone: () => void; onCancel: () => void; onLost: () => void }) {
  const [linked, setLinked] = useState<Provider[]>([])
  const [card, setCard] = useState<CardState | null>(null)
  const [sent, setSent] = useState(false)
  const [code, setCode] = useState('')
  const { busy, error, run } = useAction(t)
  useEffect(() => {
    api<Methods>('GET', '/auth/methods').then((m) => { setLinked(m.providers.filter((p) => p.linked && p.available).map((p) => p.name)); setCard(m.card) }).catch(() => {})
  }, [])
  const send = () => run(async () => { await api('POST', '/auth/code', { email: user.email, language: user.language }); setSent(true) })
  const check = () => run(async () => { await api('POST', '/auth/confirm', { code }); onDone() })
  const checkCard = (shown: Shown) => run(async () => { await api('POST', '/auth/confirm', shown); onDone() })
  const lost = () => run(async () => { await api('POST', '/auth/card/lost'); onLost(); onCancel() })
  return (
    <div className="panel">
      <h3>{t.confirm.title}</h3>
      {sent ? (
        <Form onSubmit={check}>
          <p>{t.confirm.sent} <b>{user.email}</b></p>
          <CodeField t={t} value={code} onChange={setCode} />
          <button className="main" disabled={busy}>{t.confirm.check}</button>
        </Form>
      ) : (
        <p className="row">
          {linked.map((name) => <button key={name} className="provider" disabled={busy} onClick={() => run(() => { sessionStorage.setItem('confirming', location.hash); return go(`/auth/confirm/${name}`) })}><Logo name={name} />{t.confirm.with} {PROVIDER_NAMES[name]}</button>)}
          {user.email && <button className="provider" disabled={busy} onClick={send}>{t.confirm.byEmail}</button>}
        </p>
      )}
      {!sent && card?.state === 'saved' ? <ShowCard t={t} short busy={busy} error={error} onCard={checkCard} /> : <Problem>{error}</Problem>}
      <p className="links">
        <button className="link" onClick={onCancel}>{t.confirm.cancel}</button>
        {card?.only && card.state === 'saved' && <button className="link" disabled={busy} onClick={lost}>{t.card.lost}</button>}
      </p>
    </div>
  )
}

export function Ways({ t, user, onChange, onLog, onCard }: { t: Text; user: User; onChange: (u: User) => void; onLog: () => void; onCard: (card: CardSecrets) => void }) {
  const [methods, setMethods] = useState<Methods | null>(null)
  const [step, setStep] = useState<'closed' | 'address' | 'code' | 'secret'>('closed')
  const [email, setEmail] = useState('')
  const [code, setCode] = useState('')
  const [words, setWords] = useState({ secret: '', hint: '' })
  const { busy, error, run, pending, forget } = useGuarded(t)
  const load = useCallback(async () => setMethods(await api<Methods>('GET', '/auth/methods')), [])
  useEffect(() => { load().catch(() => {}) }, [load, user.email])

  const close = () => { setStep('closed'); setEmail(''); setCode(''); setWords({ secret: '', hint: '' }) }
  // Asked in advance, so that nobody has to look for two codes at once.
  const open = (next: 'address' | 'secret') => run(async () => {
    const me = await api<{ confirmed_until: string }>('GET', '/me')
    if (Date.parse(me.confirmed_until) < Date.now() + 3 * 60_000) throw new ApiFailure('confirmation_required')
    setStep(next)
  })
  const send = () => run(async () => { await api('POST', '/auth/code', { email, language: user.language }); setStep('code') })
  const save = () => run(async () => { onChange((await api<{ user: User }>('POST', '/auth/email', { email, code })).user); close() })
  const saveSecret = () => run(async () => { await api('PUT', '/auth/card/secret', words); settleDictated(); close(); await load(); onLog() })
  const makeCard = () => run(async () => onCard((await api<{ card: CardSecrets }>('POST', '/auth/card')).card))
  const toggle = (name: Provider, linked: boolean) => run(async () => {
    if (!linked) return go(`/auth/methods/${name}`)
    await api('DELETE', `/auth/methods/${name}`)
    await load()
    onLog()
  })

  return (
    <section className="page-block pastel pastel-sky">
      <h2>{t.ways.title}</h2>
      <p>{t.ways.lead}</p>
      <ul className="list">
        <li>
          <span><b>{t.ways.email}</b><small>{user.email ?? t.ways.none}</small></span>
          {step === 'closed' && <button className="quiet" disabled={busy} onClick={() => open('address')}>{user.email ? t.ways.change : t.ways.add}</button>}
        </li>
        {methods?.providers.map((p) => (
          <li key={p.name}>
            <span><b>{PROVIDER_NAMES[p.name]}</b><small>{p.linked ? (p.label ?? t.ways.on) : t.ways.off}</small></span>
            <button className="quiet" disabled={busy} onClick={() => toggle(p.name, p.linked)}>{p.linked ? t.ways.remove : t.ways.add}</button>
          </li>
        ))}
        {methods && (
          <li>
            <span><b>{t.card.name}</b><small>{methods.card.state === 'none' ? t.ways.off : t.card.states[methods.card.state]}</small></span>
            <button className="quiet" disabled={busy} onClick={makeCard}>{methods.card.state === 'none' ? t.ways.add : t.card.renew}</button>
          </li>
        )}
        {methods && methods.card.state !== 'none' && (
          <li>
            <span>
              <b>{t.card.secret}</b>
              <small>{methods.card.secret ? t.card.secretOn : t.card.secretOff}</small>
              <small className="why">{t.card.secretWhy}</small>
            </span>
            {step === 'closed' && <button className="quiet" disabled={busy} onClick={() => open('secret')}>{methods.card.secret ? t.ways.change : t.card.think}</button>}
          </li>
        )}
      </ul>
      {pending ? <Confirm t={t} user={user} onDone={() => run(pending.work)} onCancel={forget} onLost={() => { load().catch(() => {}); onLog() }} /> : step === 'secret' ? (
        <Form onSubmit={saveSecret}>
          <p>{t.card.secretLead}</p>
          <SecretFields t={t} value={words} onChange={setWords} />
          {methods?.card.secret && !words.secret.trim() && <p className="hint">{t.card.secretEmpty}</p>}
          <p className="row"><button className="main" disabled={busy || (!methods?.card.secret && !words.secret.trim())}>{t.profile.save}</button> <button type="button" className="quiet" onClick={close}>{t.confirm.cancel}</button></p>
        </Form>
      ) : step !== 'closed' && (
        <Form onSubmit={step === 'address' ? send : save}>
          {step === 'address'
            ? <label>{t.ways.newEmail}<input name="new_email" type="email" autoComplete="email" required autoFocus maxLength={200} value={email} onChange={(e) => setEmail(e.target.value)} /></label>
            : <><p>{t.signIn.codeLead} <b>{email}</b></p><CodeField t={t} value={code} onChange={setCode} /></>}
          <p className="row"><button className="main" disabled={busy}>{step === 'address' ? t.signIn.send : t.profile.save}</button> <button type="button" className="quiet" onClick={close}>{t.confirm.cancel}</button></p>
        </Form>
      )}
      <Problem>{error}</Problem>
    </section>
  )
}
