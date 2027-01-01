import { useEffect, useState } from 'react'
import { api, type User } from './api.ts'
import { copyText, Problem, shareText, useAction } from './parts.tsx'
import { Confirm, useGuarded } from './ways.tsx'
import type { Language, Text } from './text.ts'

/** A question that an AI has offered to answer in Vestigia. It waits here while the person signs in. */
const KEPT = 'vestigia-question'
export function takeQuestionFromAddress() {
  const found = location.hash.match(/^#question=(.+)$/)?.[1]
  if (!found) return
  let text = ''
  // Chats write spaces in different ways, and some cut a long address in the middle of a letter.
  try { text = decodeURIComponent(found.replaceAll('+', ' ')) } catch { try { text = decodeURIComponent(found.replaceAll('+', ' ').replace(/(%[\dA-F]{0,2})+$/i, '')) } catch { /* nothing readable is left */ } }
  text = text.trim().slice(0, 300)
  if (text.length > 2) sessionStorage.setItem(KEPT, text)
  history.replaceState(null, '', location.pathname + location.search)
}
export const keptQuestion = () => sessionStorage.getItem(KEPT) ?? ''

export function QuestionScreen({ t, text, onDone }: { t: Text; text: string; onDone: () => void }) {
  const { busy, error, run } = useAction(t)
  const leave = (page: string) => { sessionStorage.removeItem(KEPT); onDone(); location.hash = page }
  const keep = (page: (id: string) => string) => run(async () => leave(page((await api<{ id: string }>('POST', '/asks/own', { text })).id)))
  return (
    <section className="card">
      <h1>{t.chat.fromChat}</h1>
      <p className="panel question">{text}</p>
      <Problem>{error}</Problem>
      <div className="big">
        <button className="speak-go" disabled={busy} onClick={() => keep((id) => `#/reply/${id}`)}>{t.assistant.answer}</button>
        <button className="quiet" disabled={busy} onClick={() => keep(() => '#/')}>{t.chat.keep}</button>
        <button className="link" onClick={() => leave('#/')}>{t.chat.drop}</button>
      </div>
    </section>
  )
}

type Link = { id: string; stories: number; expires_at: string; opened: number; last_at: string | null }
type State = { stories: { id: string; title: string; recorded_at: string; text: boolean }[]; links: Link[] }
const CHATS = { ChatGPT: 'https://chatgpt.com/', Claude: 'https://claude.ai/new', Gemini: 'https://gemini.google.com/app', 'Le Chat': 'https://chat.mistral.ai/chat', DeepSeek: 'https://chat.deepseek.com/' }

/** Stories for a chat that cannot be connected: it opens a link, or the person sends it the text. */
export function ChatPage({ t, user, language, memory }: { t: Text; user: User; language: Language; memory?: string }) {
  const [state, setState] = useState<State | null>(null)
  const [chosen, setChosen] = useState<string[]>([])
  const [made, setMade] = useState<{ kind: 'link' | 'text'; message: string } | null>(null)
  const [copied, setCopied] = useState(false)
  const [byHand, setByHand] = useState(false)
  const { busy, error, run } = useAction(t)
  // The texts leave Vestigia, so the person shows first that it is them.
  const guarded = useGuarded(t)
  useEffect(() => {
    run(async () => {
      const found = await api<State>('GET', '/readings')
      setState(found)
      setChosen(found.stories.filter((s) => s.id === memory && s.text).map((s) => s.id))
    })
  }, [memory])
  if (!state) return <Problem>{error}</Problem>
  const day = (at: string) => new Intl.DateTimeFormat(language, { dateStyle: 'long' }).format(new Date(at))
  const ready = state.stories.filter((s) => s.text)
  const every = chosen.length === ready.length
  const choose = (ids: string[]) => { setChosen(ids); setMade(null) }
  const make = (kind: 'link' | 'text') => guarded.run(async () => {
    const { message } = await api<{ message: string }>('POST', kind === 'link' ? '/readings' : '/readings/text', { memories: chosen })
    setMade({ kind, message })
    setCopied(false)
    if (kind === 'link') setState(await api<State>('GET', '/readings'))
  })
  const copy = () => run(async () => { try { await copyText(made!.message); setCopied(true) } catch (e) { setByHand(true); throw e } })
  const send = () => run(() => shareText({ text: made!.message }))
  return (
    <section className="wide">
      <h1>{t.chat.title}</h1>
      <p className="lead">{t.chat.lead}</p>
      <div className="page-blocks">
        {ready.length === 0 && <section className="page-block pastel pastel-sky"><p style={{ margin: 0 }}>{state.stories.length ? t.chat.noText : t.chat.none}</p></section>}
        {state.stories.length > 0 && (
          <section className="page-block pastel pastel-cream">
            <h2>1. {t.chat.choose}</h2>
            <ul className="list rows">
              {state.stories.map((s) => (
                <li key={s.id} className="pick pastel pastel-paper">
                  <label className="tick"><input type="checkbox" disabled={!s.text || busy} checked={chosen.includes(s.id)} onChange={() => choose(chosen.includes(s.id) ? chosen.filter((x) => x !== s.id) : [...chosen, s.id])} />
                    <span>{s.title || t.memories.untitled}<small>{day(s.recorded_at)}{!s.text && ` · ${t.chat.silent}`}</small></span></label>
                  {!s.text && <a className="link" href={`#/memory/${s.id}`}>{t.chat.toWords}</a>}
                </li>
              ))}
            </ul>
            {ready.length > 1 && <p className="links"><button type="button" className="link" onClick={() => choose(every ? [] : ready.map((s) => s.id))}>{every ? t.ai.nothing : t.ai.all}</button></p>}
          </section>
        )}
        {ready.length > 0 && (
          <section className="page-block pastel pastel-sky">
            <h2>2. {t.chat.give}</h2>
            <p>{t.chat.careful}</p>
            <div className="ways">
              <div><button type="button" className="main" disabled={busy || guarded.busy || !chosen.length} onClick={() => make('link')}>{t.chat.link}</button><p>{t.chat.linkHint}</p></div>
              <div><button type="button" className="quiet" disabled={busy || guarded.busy || !chosen.length} onClick={() => make('text')}>{t.chat.text}</button><p>{t.chat.textHint}</p></div>
            </div>
            {guarded.pending && <Confirm t={t} user={user} onDone={() => guarded.run(guarded.pending!.work)} onCancel={guarded.forget} onLost={() => {}} />}
            {!made && <Problem>{error ?? guarded.error}</Problem>}
          </section>
        )}
        {made && (
          <section className="page-block pastel pastel-mint">
            <h2>3. {t.chat.pass}</h2>
            <p>{made.kind === 'link' ? t.chat.passLink : t.chat.passText}</p>
            <div className="big">
              <button type="button" className="speak-go" disabled={busy} onClick={copy}>{copied ? t.chat.copied : t.chat.copy}</button>
              {'share' in navigator && <button type="button" className="quiet" disabled={busy} onClick={send}>{t.chat.send}</button>}
            </div>
            {copied && (
              <>
                <p role="status" className="after-list">{t.chat.paste}</p>
                <p className="row">{Object.entries(CHATS).map(([name, url]) => <a key={name} className="quiet button" href={url} target="_blank" rel="noreferrer">{name}</a>)}</p>
              </>
            )}
            <Problem>{error}</Problem>
            <details open={byHand} onToggle={(e) => setByHand(e.currentTarget.open)}><summary>{t.chat.look}</summary><p className="message">{made.message}</p></details>
          </section>
        )}
        {state.links.length > 0 && (
          <section className="page-block">
            <h2>{t.chat.links}</h2>
            <ul className="list">
              {state.links.map((l) => (
                <li key={l.id}>
                  <span><b>{t.chat.stories}: {l.stories}</b><small>{t.chat.until} {day(l.expires_at)} · {l.opened ? `${t.chat.opened}: ${l.opened}` : t.chat.notOpened}</small></span>
                  <button type="button" className="quiet" disabled={busy} onClick={() => run(async () => setState(await api<State>('DELETE', `/readings/${l.id}`)))}>{t.chat.close}</button>
                </li>
              ))}
            </ul>
          </section>
        )}
      </div>
      <p className="hint after later">{t.chat.connector} <a className="link" href="#/settings">{t.home.settings}</a></p>
    </section>
  )
}
