import { useState } from 'react'
import { api, ApiFailure, type User } from './api.ts'
import { Problem, useAction } from './parts.tsx'
import type { Text } from './text.ts'

/** Every language is called the way its own speakers call it. */
export function nameOfSpeech(code: string) {
  const name = new Intl.DisplayNames([code], { type: 'language' }).of(code) ?? code
  return name[0]!.toLocaleUpperCase(code) + name.slice(1)
}
/** By name. Those in Cyrillic letters stand where they would be if written in Latin ones, as on the site. */
const LATIN: Record<string, string> = { ru: 'Russian', uk: 'Ukrainian', kk: 'Kazakh' }
export const speechList = (user: User) => user.features.speech.map((code) => ({ code, name: nameOfSpeech(code) })).sort((a, b) => (LATIN[a.code] ?? a.name).localeCompare(LATIN[b.code] ?? b.name, 'en'))

/** The language of the story, in sight before the recording begins, because it may differ from the language of the pages. */
export function SpeechChoice({ t, user, onUser }: { t: Text; user: User; onUser: (u: User) => void }) {
  const [open, setOpen] = useState(false)
  const { busy, error, run } = useAction(t)
  const choose = (speech_language: string) => run(async () => {
    const save = async (version: number) => onUser((await api<{ user: User }>('PATCH', '/me', { version, speech_language })).user)
    await save(user.version).catch(async (e) => {
      if (!(e instanceof ApiFailure) || e.code !== 'version_conflict') throw e
      await save((await api<{ user: User }>('GET', '/me')).user.version)
    })
    setOpen(false)
  })
  return (
    <div className="speech">
      {open ? (
        <label>{t.speech.label}
          <select name="speech" autoFocus disabled={busy} value={user.speech_language} onChange={(e) => choose(e.target.value)}>
            {speechList(user).map((l) => <option key={l.code} value={l.code} lang={l.code}>{l.name}</option>)}
          </select>
        </label>
      ) : <p className="subject">{t.speech.now}: <b lang={user.speech_language}>{nameOfSpeech(user.speech_language)}</b> <button type="button" className="link" onClick={() => setOpen(true)}>{t.talk.change}</button></p>}
      <Problem>{error}</Problem>
    </div>
  )
}
