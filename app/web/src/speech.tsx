import { useState } from 'react'
import { api, ApiFailure, type Assistant, type Memory, type User } from './api.ts'
import { Help } from './help.tsx'
import { Problem, useAction } from './parts.tsx'
import type { Text } from './text.ts'

/** Every language is called the way its own speakers call it. */
export function nameOfSpeech(t: Text, code: string) {
  if (code === 'und') return t.speech.other
  const name = new Intl.DisplayNames([code], { type: 'language' }).of(code) ?? code
  return name[0]!.toLocaleUpperCase(code) + name.slice(1)
}
/** By name. Those in Cyrillic letters stand where they would be if written in Latin ones, as on the site. */
const LATIN: Record<string, string> = { ru: 'Russian', uk: 'Ukrainian', kk: 'Kazakh' }
/** "Another language" comes last. */
export const speechList = (t: Text, user: User) => user.features.speech.map((code) => ({ code, name: nameOfSpeech(t, code) })).sort((a, b) => Number(a.code === 'und') - Number(b.code === 'und') || (LATIN[a.code] ?? a.name).localeCompare(LATIN[b.code] ?? b.name, 'en'))

/** The language of a story that has been told already. */
export function StoryLanguage({ t, user, memory, onChange }: { t: Text; user: User; memory: Memory; onChange: (m: Memory, a: Assistant) => void }) {
  const [open, setOpen] = useState(false)
  const { busy, error, run } = useAction(t)
  const choose = (language: string) => run(async () => {
    const r = await api<{ language: string; version: number; assistant: Assistant }>('PUT', `/memories/${memory.id}/language`, { language })
    onChange({ ...memory, language: r.language, version: r.version }, r.assistant)
    setOpen(false)
  })
  const list = speechList(t, user)
  return (
    <div className="section-sub">
      <h3>{t.speech.now}</h3>
      {open ? (
        <label>{t.speech.told}
          <select name="story_language" autoFocus disabled={busy} value={memory.language} onChange={(e) => choose(e.target.value)}>
            {!list.some((l) => l.code === memory.language) && <option value={memory.language}>{nameOfSpeech(t, memory.language)}</option>}
            {list.map((l) => <option key={l.code} value={l.code} lang={l.code}>{l.name}</option>)}
          </select>
        </label>
      ) : <p><b lang={memory.language}>{nameOfSpeech(t, memory.language)}</b> <button type="button" className="link" onClick={() => setOpen(true)}>{t.talk.change}</button></p>}
      <p className="hint after">{memory.language === 'und' && !open ? t.speech.otherLead : t.speech.anew}</p>
      <Help t={t} topic="language" />
      <Problem>{error}</Problem>
    </div>
  )
}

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
            {speechList(t, user).map((l) => <option key={l.code} value={l.code} lang={l.code}>{l.name}</option>)}
          </select>
        </label>
      ) : <p className="subject">{t.speech.now}: <b lang={user.speech_language}>{nameOfSpeech(t, user.speech_language)}</b> <button type="button" className="link" onClick={() => setOpen(true)}>{t.talk.change}</button></p>}
      {(open || user.speech_language === 'und') && <p className="hint after">{user.speech_language === 'und' ? t.speech.otherLead : t.speech.missing}</p>}
      <Problem>{error}</Problem>
    </div>
  )
}
