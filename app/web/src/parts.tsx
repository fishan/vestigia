import { useState, type FormEvent, type ReactNode } from 'react'
import { ApiFailure, type Sign } from './api.ts'
import type { Text } from './text.ts'

/** Runs an action, blocks the button meanwhile, and turns a failure into a clear message. */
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

export const Problem = ({ children }: { children: string }) => (children ? <p className="problem" role="alert">{children}</p> : null)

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
