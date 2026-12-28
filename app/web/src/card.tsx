import { useCallback, useEffect, useMemo, useState } from 'react'
import { encode } from 'uqr'
import { api, type CardState, type Methods, type User } from './api.ts'
import { Form, Problem, useAction } from './parts.tsx'
import type { Language, Text } from './text.ts'

const digits = (v: string) => v.replace(/\D/g, '').slice(0, 16)
const inFours = (v: string) => digits(v).replace(/(.{4})(?=.)/g, '$1 ')

/** The number stays after `#`, so it is never sent to a server or written to its logs by opening the link. */
const cardLink = (number: string) => `${location.origin}/#card=${number}`
export function takeCardFromAddress() {
  const found = location.hash.match(/^#card=(\d{16})$/)?.[1] ?? ''
  if (found) history.replaceState(null, '', location.pathname + location.search)
  return found
}

export function CardNumberField({ t, value, onChange }: { t: Text; value: string; onChange: (v: string) => void }) {
  return (
    <label>{t.card.number}
      <input className="number" name="card" inputMode="numeric" autoComplete="off" required minLength={19} maxLength={19} placeholder="0000 0000 0000 0000"
        value={inFours(value)} onChange={(e) => onChange(digits(e.target.value))} />
    </label>
  )
}

export function CardSignIn({ t, initial, onDone, onBack }: { t: Text; initial: string; onDone: (u: User) => void; onBack: () => void }) {
  const [number, setNumber] = useState(initial)
  const { busy, error, run } = useAction(t)
  const enter = () => run(async () => onDone((await api<{ user: User }>('POST', '/auth/card/sign-in', { card: number })).user))
  return (
    <section className="card">
      <h1>{t.card.signInTitle}</h1>
      <p>{initial ? t.card.signInScanned : t.card.signInLead}</p>
      <Form onSubmit={enter}>
        <CardNumberField t={t} value={number} onChange={setNumber} />
        <Problem>{error}</Problem>
        <button className="main" disabled={busy}>{t.signIn.enter}</button>
      </Form>
      <p className="links"><button className="link" onClick={onBack}>{t.card.back}</button></p>
    </section>
  )
}

function Qr({ text }: { text: string }) {
  const { size, path } = useMemo(() => {
    const { data, size } = encode(text, { ecc: 'M', border: 2 })
    return { size, path: data.map((row, y) => row.map((dark, x) => (dark ? `M${x} ${y}h1v1h-1z` : '')).join('')).join('') }
  }, [text])
  return <svg className="qr" viewBox={`0 0 ${size} ${size}`} shapeRendering="crispEdges" aria-hidden="true"><path fill="#fff" d={`M0 0h${size}v${size}H0z`} /><path d={path} /></svg>
}

export function CardScreen({ t, user, number, onDone }: { t: Text; user: User; number: string; onDone: () => void }) {
  const { busy, error, run } = useAction(t)
  const saved = () => run(async () => { await api('POST', '/auth/card/saved'); onDone() })
  return (
    <section className="card wide">
      <h1>{t.card.title}</h1>
      <p>{t.card.lead}</p>
      <div className="paper">
        <div>
          <b className="mark">Vestigia</b>
          <p>{user.display_name}</p>
          <p className="digits">{inFours(number)}</p>
          <p>{location.host}</p>
        </div>
        <Qr text={cardLink(number)} />
      </div>
      <p>{t.card.keep}</p>
      <Problem>{error}</Problem>
      <p className="row">
        <button className="main" disabled={busy} onClick={saved}>{t.card.saved}</button>
        <button className="quiet" onClick={() => print()}>{t.card.print}</button>
      </p>
    </section>
  )
}

/** Stands at the top of the page while the card needs attention. */
export function CardNotice({ t, language, version, onCard }: { t: Text; language: Language; version: string; onCard: (number: string) => void }) {
  const [card, setCard] = useState<CardState | null>(null)
  const { busy, error, run } = useAction(t)
  const load = useCallback(async () => setCard((await api<Methods>('GET', '/auth/methods')).card), [])
  useEffect(() => { load().catch(() => {}) }, [load, version])
  const make = () => run(async () => onCard((await api<{ card: string }>('POST', '/auth/card')).card))
  const found = () => run(async () => setCard(await api<CardState>('DELETE', '/auth/card/lost')))

  if (!card?.only || !['unsaved', 'lost'].includes(card.state)) return null
  const ready = card.state === 'unsaved' || Date.parse(card.ready_at!) <= Date.now()
  const day = card.ready_at && new Intl.DateTimeFormat(language, { day: 'numeric', month: 'long' }).format(new Date(card.ready_at))
  return (
    <div className="panel notice">
      <p>{card.state === 'unsaved' ? t.card.missing : ready ? t.card.ready : `${t.card.waiting} ${day}. ${t.card.notYou}`}</p>
      <Problem>{error}</Problem>
      <p className="row">
        {ready && <button className="main" disabled={busy} onClick={make}>{t.card.make}</button>}
        {card.state === 'lost' && <button className="provider" disabled={busy} onClick={found}>{t.card.found}</button>}
      </p>
    </div>
  )
}
