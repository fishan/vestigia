import { useEffect, useRef, useState, type FormEvent, type ReactNode } from 'react'
import { ApiFailure, type Sign } from './api.ts'
import type { Text } from './text.ts'

/** Runs an action, blocks the button meanwhile, and turns a failure into a clear message. */
/** Whether the part of the page that began something is still there when the answer comes. */
export function useHere() {
  const here = useRef(false)
  useEffect(() => { here.current = true; return () => { here.current = false } }, [])
  return () => here.current
}

export function useAction(t: Text) {
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')
  const run = async (work: () => Promise<void>) => {
    setBusy(true)
    setError('')
    try {
      await work()
    } catch (e) {
      // A mistake of our own must be visible to developers, and not only as a polite message.
      if (!(e instanceof ApiFailure)) console.error(e)
      setError(t.errors[e instanceof ApiFailure ? e.code : 'internal'] ?? t.errors.internal!)
    } finally {
      setBusy(false)
    }
  }
  return { busy, error, run }
}

/** A browser may refuse the usual way of copying, so there is an older one, and then an honest answer. */
export async function copyText(text: string) {
  try {
    await navigator.clipboard.writeText(text)
  } catch {
    const field = document.createElement('textarea')
    field.value = text
    field.readOnly = true
    field.className = 'copying'
    document.body.append(field)
    field.select()
    let done = false
    try { done = document.execCommand('copy') } catch { /* The person is told below. */ }
    field.remove()
    if (!done) throw new ApiFailure('not_copied')
  }
}

/** Closing the list of messengers is not a mistake. */
export const shareText = (data: ShareData) => navigator.share(data).catch((e) => { if (!(e instanceof DOMException && e.name === 'AbortError')) throw e })

export const Problem = ({ children }: { children: string }) => (children ? <p className="problem" role="alert">{children}</p> : null)

/** Names are bold, and what people say is not, so that one is easily told from the other. */
export const Named = ({ name, children }: { name?: string | null; children: string }) =>
  name && children.startsWith(`${name}: `) ? <><b>{name}:</b> {children.slice(name.length + 2)}</> : <>{children}</>

/** How long somebody has spoken, in hours and minutes. */
export const voiceTime = (t: Text, ms: number) => { const m = Math.round(ms / 60_000); return m < 1 ? t.home.lessThanMinute : m < 60 ? `${m} ${t.home.min}` : `${Math.floor(m / 60)} ${t.home.hour}${m % 60 ? ` ${m % 60} ${t.home.min}` : ''}` }

/** Signs of warmth. The words are in text.ts. */
export const FACES: Record<Sign, string> = { heart: '❤️', hug: '🤗', smile: '😊', flowers: '💐', bravo: '👏', thanks: '🙏' }

export function Form({ onSubmit, children }: { onSubmit: () => void; children: ReactNode }) {
  return <form onSubmit={(e: FormEvent) => { e.preventDefault(); onSubmit() }}>{children}</form>
}

export function CodeField({ t, value, onChange }: { t: Text; value: string; onChange: (v: string) => void }) {
  return (
    <label>{t.signIn.code}
      <input className="code" name="code" inputMode="numeric" autoComplete="one-time-code" maxLength={6} pattern="\d{6}" required autoFocus
        value={value} onChange={(e) => onChange(e.target.value.replace(/\D/g, ''))} />
    </label>
  )
}
