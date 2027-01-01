import { useEffect, useState, type ReactNode } from 'react'
import { Problem, useAction } from './parts.tsx'
import { useStories } from './stories.ts'
import type { Text } from './text.ts'

/** Vestigia on the screen of the telephone, without any shop of applications. */
type InstallEvent = Event & { prompt(): Promise<unknown>; userChoice: Promise<{ outcome: 'accepted' | 'dismissed' }> }
const LATER = 'vestigia-install-later'
let offer: InstallEvent | null = null
let done = false
const listeners = new Set<() => void>()
const changed = () => { for (const l of listeners) l() }
// The browser may offer it before the page is ready, and only once.
addEventListener('beforeinstallprompt', (e) => { e.preventDefault(); offer = e as InstallEvent; changed() })
addEventListener('appinstalled', () => { offer = null; done = true; changed() })

const agent = navigator.userAgent
const onApple = /iPhone|iPad/.test(agent) || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1)
const onAndroid = /Android/.test(agent)
/** A page opened inside a messenger cannot be put on the screen. */
const insideAnother = (onApple && !/Safari\//.test(agent)) || /; wv\)/.test(agent)
const installed = () => matchMedia('(display-mode: standalone)').matches || (navigator as { standalone?: boolean }).standalone === true

type State = 'installed' | 'done' | 'button' | 'inside' | 'apple' | 'android' | 'none'
const look = (): State => (installed() ? 'installed' : done ? 'done' : offer ? 'button' : insideAnother ? 'inside' : onApple ? 'apple' : onAndroid ? 'android' : 'none')
function useInstall() {
  const [state, setState] = useState(look)
  useEffect(() => {
    const update = () => setState(look())
    listeners.add(update)
    update()
    return () => { listeners.delete(update) }
  }, [])
  return state
}

const Sign = ({ children }: { children: ReactNode }) => <svg className="sign" viewBox="0 0 24 24" aria-hidden="true" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">{children}</svg>
const SIGNS = {
  apple: [<Sign><path d="M12 15V3M8 6.5L12 3l4 3.5M7 10H5v11h14V10h-2" /></Sign>, <Sign><path d="M4 4h16v16H4zM12 8v8M8 12h8" /></Sign>, null],
  android: [<Sign><path d="M12 5v.01M12 12v.01M12 19v.01" strokeWidth="4" /></Sign>, <Sign><path d="M7 3h10v18H7zM12 8v6M9 11h6" /></Sign>, null],
}

function How({ t, state }: { t: Text; state: State }) {
  const { busy, error, run } = useAction(t)
  if (state === 'installed') return <p>{t.install.installed}</p>
  if (state === 'done') return <p role="status">{t.install.done}</p>
  if (state === 'inside') return <p>{onApple ? t.install.openSafari : t.install.openChrome}</p>
  if (state === 'apple' || state === 'android') {
    return (
      <>
        <ol className="steps big-steps">{t.install[state].map((step, i) => <li key={step}><span>{step}</span>{SIGNS[state][i]}</li>)}</ol>
        {state === 'apple' && <p>{t.install.signIn}</p>}
      </>
    )
  }
  if (state === 'none') return <p>{t.install.computer}</p>
  // The browser gives the question only once; after a refusal the way through the menu is left.
  const ask = () => run(async () => { const event = offer!; await event.prompt(); await event.userChoice; offer = null; changed() })
  return <><p><button className="main" disabled={busy} onClick={ask}>{t.install.button}</button></p><Problem>{error}</Problem></>
}

/** On the first page of a telephone, until the person has done it or put it off. */
export function InstallOffer({ t }: { t: Text }) {
  const state = useInstall()
  const { stories } = useStories()
  const [open, setOpen] = useState(false)
  const [later, setLater] = useState(() => localStorage.getItem(LATER) !== null)
  // A story that is still on its way lives in this browser, and the icon would open without it.
  if (later || state === 'installed' || state === 'none' || stories.length || !matchMedia('(pointer: coarse)').matches) return null
  const hide = () => { localStorage.setItem(LATER, '1'); setLater(true) }
  return (
    <section className="panel notice install">
      <h2>{t.install.title}</h2>
      <p>{t.install.lead}</p>
      {open || state === 'button' || state === 'done' ? <How t={t} state={state} /> : <p><button className="main" onClick={() => setOpen(true)}>{t.install.show}</button></p>}
      <p className="links"><button className="link" onClick={hide}>{state === 'done' ? t.news.good : t.card.later}</button></p>
    </section>
  )
}

export function InstallSetting({ t }: { t: Text }) {
  const state = useInstall()
  return (
    <section className="page-block pastel pastel-peach install">
      <h2>{t.install.title}</h2>
      {state !== 'installed' && state !== 'done' && <p>{t.install.lead}</p>}
      <How t={t} state={state} />
    </section>
  )
}
