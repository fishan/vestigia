import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { encode } from 'uqr'
import { api, type CardSecrets, type CardState, type Methods, type User } from './api.ts'
import { Form, Problem, useAction } from './parts.tsx'
import type { Language, Text } from './text.ts'

const inFours = (v: string) => v.replace(/(.{4})(?=.)/g, '$1 ')
export type Shown = { token: string } | { number: string; name: string } | { last_digits: string }

/** The secret stays after `#`, so opening the link never sends it to a server or writes it to logs. */
const cardLink = (token: string) => `${location.origin}/#card=${token}`
const tokenIn = (text: string) => text.match(/#card=([\w-]{22})$/)?.[1] ?? ''
export function takeCardFromAddress() {
  const found = tokenIn(location.hash)
  if (found) history.replaceState(null, '', location.pathname + location.search)
  return found
}

/** Uses the reader built into the browser, or our own where there is none. */
async function qrReader(): Promise<(video: HTMLVideoElement) => Promise<string>> {
  type Detector = { detect(v: HTMLVideoElement): Promise<{ rawValue: string }[]> }
  const Native = (globalThis as { BarcodeDetector?: { new (o: { formats: string[] }): Detector; getSupportedFormats(): Promise<string[]> } }).BarcodeDetector
  if (Native && (await Native.getSupportedFormats().catch((): string[] => [])).includes('qr_code')) {
    const detector = new Native({ formats: ['qr_code'] })
    return async (v) => (await detector.detect(v).catch(() => []))[0]?.rawValue ?? ''
  }
  const jsQR = (await import('jsqr')).default.default
  const canvas = document.createElement('canvas')
  const context = canvas.getContext('2d', { willReadFrequently: true })!
  return async (v) => {
    const scale = Math.min(1, 800 / v.videoWidth)
    canvas.width = v.videoWidth * scale
    canvas.height = v.videoHeight * scale
    context.drawImage(v, 0, 0, canvas.width, canvas.height)
    const image = context.getImageData(0, 0, canvas.width, canvas.height)
    return jsQR(image.data, image.width, image.height)?.data ?? ''
  }
}

function Camera({ t, onToken, onFail }: { t: Text; onToken: (token: string) => void; onFail: () => void }) {
  const video = useRef<HTMLVideoElement>(null)
  const [slow, setSlow] = useState(false)
  // The latest handlers, so that the camera does not restart when the page is redrawn.
  const handlers = useRef({ onToken, onFail })
  handlers.current = { onToken, onFail }
  useEffect(() => {
    let open = true
    let stream: MediaStream | undefined
    const hint = setTimeout(() => setSlow(true), 12_000)
    ;(async () => {
      try {
        stream = await navigator.mediaDevices.getUserMedia({ video: { facingMode: 'environment', width: { ideal: 1280 } } })
        const read = await qrReader()
        const v = video.current
        if (!open || !v) return
        v.srcObject = stream
        await v.play()
        while (open) {
          const token = v.videoWidth ? tokenIn(await read(v)) : ''
          if (token && open) { handlers.current.onToken(token); return }
          await new Promise((r) => setTimeout(r, 150))
        }
      } catch {
        if (open) handlers.current.onFail()
      } finally {
        if (!open) stream?.getTracks().forEach((track) => track.stop())
      }
    })()
    return () => { open = false; clearTimeout(hint); stream?.getTracks().forEach((track) => track.stop()) }
  }, [])
  return (
    <>
      <video ref={video} className="scan" muted playsInline />
      <p role="status">{slow ? t.card.scanSlow : t.card.scanning}</p>
    </>
  )
}

/** Four digits at a time, as they are written on the card. The next group opens by itself. */
function Digits({ t, groups, busy, onReady }: { t: Text; groups: number; busy: boolean; onReady: (digits: string) => void }) {
  const [value, setValue] = useState('')
  const group = Math.min(Math.floor(value.length / 4), groups - 1)
  const current = value.slice(group * 4)
  const change = (typed: string) => {
    const next = value.slice(0, group * 4) + typed.replace(/\D/g, '').slice(0, 4)
    setValue(next)
    if (next.length === groups * 4) onReady(next)
  }
  return (
    <>
      <label>{groups === 1 ? t.card.last : t.card.groups[group]}
        <input className="code" name="digits" inputMode="numeric" autoComplete="off" autoFocus disabled={busy} value={current} placeholder="0000"
          onChange={(e) => change(e.target.value)}
          onKeyDown={(e) => { if (e.key === 'Backspace' && !current && value) { e.preventDefault(); setValue(value.slice(0, -1)) } }} />
      </label>
      {groups > 1 && <p className="sofar" aria-hidden="true">{Array.from({ length: groups }, (_, i) => <span key={i} data-now={i === group || undefined}>{value.slice(i * 4, i * 4 + 4).padEnd(4, '·')}</span>)}</p>}
      {value && <p className="links"><button type="button" className="link" disabled={busy} onClick={() => setValue('')}>{t.card.again}</button></p>}
    </>
  )
}

/** The last digit follows from the others, as on bank cards. The same rule is in server/card.ts. */
const withoutSlips = (number: string) => [...number].reverse().reduce((sum, d, i) => sum + (i % 2 ? (Number(d) * 2) % 10 + Math.floor(Number(d) / 5) : Number(d)), 0) % 10 === 0

/** The digits alone could be found by trying, so the name written on the card is asked for too. */
function DigitsAndName({ t, busy, name, onName, onReady }: { t: Text; busy: boolean; name: string; onName: (name: string) => void; onReady: (shown: Shown) => void }) {
  const [number, setNumber] = useState('')
  const [slips, setSlips] = useState(0)
  // A slip of the pen is noticed at once, before the person goes on to the name.
  const check = (typed: string) => { if (withoutSlips(typed)) setNumber(typed); else setSlips(slips + 1) }
  if (!number) return <><Digits key={slips} t={t} groups={3} busy={busy} onReady={check} />{slips > 0 && <Problem>{t.card.slip}</Problem>}</>
  return (
    <Form onSubmit={() => onReady({ number, name })}>
      <label>{t.card.whose}<input name="card_name" autoComplete="off" autoFocus required maxLength={200} disabled={busy} value={name} onChange={(e) => onName(e.target.value)} aria-describedby="card-name-hint" /></label>
      <p className="hint" id="card-name-hint">{t.card.whoseHint}</p>
      <p className="sofar">{inFours(number)}</p>
      <button className="main" disabled={busy}>{t.signIn.enter}</button>
      <p className="links"><button type="button" className="link" disabled={busy} onClick={() => setNumber('')}>{t.card.again}</button></p>
    </Form>
  )
}

/** Showing the card to the camera comes first; digits are for those who copied it by hand or have no camera. */
export function ShowCard({ t, short = false, busy, error, onCard }: { t: Text; short?: boolean; busy: boolean; error: string; onCard: (shown: Shown) => void }) {
  const [way, setWay] = useState<'choose' | 'camera' | 'digits'>('choose')
  const [attempt, setAttempt] = useState(0)
  const [noCamera, setNoCamera] = useState(false)
  const [name, setName] = useState('')
  // After a mistake the digits start anew.
  useEffect(() => { if (error) { setAttempt((n) => n + 1); setWay((w) => (w === 'camera' ? 'choose' : w)) } }, [error])
  return (
    <div className="big">
      {way === 'camera' && <Camera t={t} onToken={(token) => { setWay('choose'); onCard({ token }) }} onFail={() => { setNoCamera(true); setWay('digits') }} />}
      {noCamera && way === 'digits' && <p role="status">{t.card.noCamera}</p>}
      {way === 'digits' && <div>{short
        ? <Digits key={attempt} t={t} groups={1} busy={busy} onReady={(d) => onCard({ last_digits: d })} />
        : <DigitsAndName key={attempt} t={t} busy={busy} name={name} onName={setName} onReady={onCard} />}</div>}
      <Problem>{error}</Problem>
      {way !== 'camera' && !noCamera && <button type="button" className={way === 'choose' ? 'main' : 'quiet'} disabled={busy} onClick={() => setWay('camera')}>{t.card.show}</button>}
      {way !== 'digits' && <button type="button" className="quiet" disabled={busy} onClick={() => setWay('digits')}>{short ? t.card.typeLast : t.card.type}</button>}
    </div>
  )
}

export function CardSignIn({ t, token, onDone, onBack }: { t: Text; token: string; onDone: (u: User) => void; onBack: () => void }) {
  const { busy, error, run } = useAction(t)
  const enter = (shown: Shown) => run(async () => onDone((await api<{ user: User }>('POST', '/auth/card/sign-in', shown)).user))
  return (
    <section className="card">
      <h1>{t.card.signInTitle}</h1>
      {token && !error ? (
        <>
          <p>{t.card.signInScanned}</p>
          <div className="big"><button className="main" disabled={busy} onClick={() => enter({ token })}>{t.signIn.enter}</button></div>
        </>
      ) : (
        <>
          <p>{t.card.signInLead}</p>
          <ShowCard t={t} busy={busy} error={error} onCard={enter} />
        </>
      )}
      <p className="links"><button className="link" onClick={onBack}>{t.card.back}</button></p>
    </section>
  )
}

export function Qr({ text }: { text: string }) {
  const { size, path } = useMemo(() => {
    const { data, size } = encode(text, { ecc: 'M', border: 2 })
    return { size, path: data.map((row, y) => row.map((dark, x) => (dark ? `M${x} ${y}h1v1h-1z` : '')).join('')).join('') }
  }, [text])
  return <svg className="qr" viewBox={`0 0 ${size} ${size}`} shapeRendering="crispEdges" aria-hidden="true"><path fill="#fff" d={`M0 0h${size}v${size}H0z`} /><path d={path} /></svg>
}

export function CardScreen({ t, user, card, leaving, onDone, onLeave }: { t: Text; user: User; card: CardSecrets; leaving: boolean; onDone: () => void; onLeave: (withoutCard: boolean) => void }) {
  const { busy, error, run } = useAction(t)
  const saved = () => run(async () => { await api('POST', '/auth/card/saved'); if (leaving) onLeave(false); else onDone() })
  return (
    <section className="card wide">
      <h1>{t.card.title}</h1>
      <p>{leaving ? t.card.leaving : t.card.lead}</p>
      <div className="paper">
        <div>
          <b className="mark">Vestigia</b>
          <p className="owner">{user.display_name}</p>
          <p className="digits">{inFours(card.number)}</p>
          <p>{location.host}</p>
        </div>
        <Qr text={cardLink(card.token)} />
      </div>
      <p>{t.card.byHand}</p>
      <p>{t.card.keep}</p>
      <Problem>{error}</Problem>
      <p className="row">
        <button className="main" disabled={busy} onClick={saved}>{leaving ? t.card.savedLeave : t.card.saved}</button>
        <button className="quiet" onClick={() => print()}>{t.card.print}</button>
      </p>
      <p className="links">
        {leaving && <button className="link" onClick={() => onLeave(true)}>{t.card.leaveWithout}</button>}
        <button className="link" onClick={onDone}>{leaving ? t.card.stay : t.card.later}</button>
      </p>
    </section>
  )
}

/** Stands at the top of the page while the card needs attention. */
export function CardNotice({ t, language, version, onCard }: { t: Text; language: Language; version: string; onCard: (card: CardSecrets) => void }) {
  const [card, setCard] = useState<CardState | null>(null)
  const { busy, error, run } = useAction(t)
  const load = useCallback(async () => setCard((await api<Methods>('GET', '/auth/methods')).card), [])
  useEffect(() => { load().catch(() => {}) }, [load, version])
  const make = () => run(async () => onCard((await api<{ card: CardSecrets }>('POST', '/auth/card')).card))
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
