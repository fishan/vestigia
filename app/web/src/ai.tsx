import { useEffect, useState } from 'react'
import { api, type Agent, type Memory, type User } from './api.ts'
import { copyText, Problem, useAction } from './parts.tsx'
import { Confirm, useGuarded } from './ways.tsx'
import type { Language, Text } from './text.ts'

/** The request waits in this tab while the person signs in, also through Google. */
const KEPT = 'vestigia-connect'
export function takeConnectFromAddress() {
  const found = location.hash.match(/#connect=([\w-]{20,100})$/)?.[1]
  if (found) {
    sessionStorage.setItem(KEPT, found)
    history.replaceState(null, '', location.pathname + location.search)
  }
}
export const keptConnect = () => sessionStorage.getItem(KEPT) ?? ''

type Choice = { memories: string[]; fresh: boolean }
type Page = { items: Memory[]; next_cursor: string | null }
async function allStories() {
  const all: Memory[] = []
  for (let cursor: string | null = ''; cursor !== null;) {
    const page: Page = await api<Page>('GET', `/memories?limit=100${cursor && `&cursor=${cursor}`}`)
    all.push(...page.items)
    cursor = page.next_cursor
  }
  return all
}
const day = (language: Language, at: string) => new Intl.DateTimeFormat(language, { dateStyle: 'long' }).format(new Date(at))

function Stories({ t, language, start, value, onChange }: { t: Text; language: Language; start?: Agent; value: Choice; onChange: (v: Choice) => void }) {
  const [items, setItems] = useState<Memory[] | null>(null)
  useEffect(() => {
    allStories().then((all) => {
      setItems(all)
      if (start) onChange({ memories: all.filter((m) => start.memories.includes(m.id) || (start.fresh_from && m.id > start.fresh_from)).map((m) => m.id), fresh: Boolean(start.fresh_from) })
    }, () => setItems([]))
  }, [])
  if (!items) return null
  const every = items.length > 0 && value.memories.length === items.length
  const flip = (id: string) => onChange({ ...value, memories: value.memories.includes(id) ? value.memories.filter((m) => m !== id) : [...value.memories, id] })
  return (
    <>
      {items.length === 0 ? <p>{t.ai.none}</p> : (
        <>
          <ul className="list stories">
            {items.map((m) => (
              <li key={m.id}><label className="tick"><input type="checkbox" checked={value.memories.includes(m.id)} onChange={() => flip(m.id)} />
                <span>{m.title || t.memories.untitled}<small>{day(language, m.recorded_at)}</small></span></label></li>
            ))}
          </ul>
          <p className="links"><button type="button" className="link" onClick={() => onChange({ ...value, memories: every ? [] : items.map((m) => m.id) })}>{every ? t.ai.nothing : t.ai.all}</button></p>
        </>
      )}
      <p><label className="tick"><input type="checkbox" checked={value.fresh} onChange={() => onChange({ ...value, fresh: !value.fresh })} /><span>{t.ai.fresh}</span></label></p>
      <p className="hint">{t.ai.others}</p>
    </>
  )
}

/** The person has pressed "Connect" in their AI and came here. */
export function ConnectScreen({ t, user, language, request, onDone }: { t: Text; user: User; language: Language; request: string; onDone: () => void }) {
  const [who, setWho] = useState<{ name: string; host: string; company: string | null; here: boolean } | null | undefined>(undefined)
  const [choice, setChoice] = useState<Choice>({ memories: [], fresh: false })
  const { busy, error, run } = useGuarded(t)
  const guard = useGuarded(t)
  useEffect(() => { api<NonNullable<typeof who>>('GET', `/agents/requests/${request}`).then(setWho, () => setWho(null)) }, [request])
  const forget = () => { sessionStorage.removeItem(KEPT); onDone() }
  // An AI reads the stories from far away and for a long time, so the person shows first that it is them. Saying no needs nothing.
  const decide = (body: Choice | { refuse: true }) => ('refuse' in body ? run : guard.run)(async () => {
    const { url } = await api<{ url: string }>('POST', `/agents/requests/${request}`, body)
    sessionStorage.removeItem(KEPT)
    location.assign(url)
  })
  if (who === undefined) return null
  if (!who) return <section className="card"><h1>{t.ai.title}</h1><p>{t.ai.gone}</p><button className="main" onClick={forget}>{t.tell.done}</button></section>
  const place = who.here ? t.ai.here : who.company ? `${who.company} (${who.host})` : who.host
  return (
    <section className="card wide">
      <h1>{who.name} {t.ai.wants}</h1>
      {!who.company && !who.here && <p className="problem">{t.ai.stranger}</p>}
      <p>{t.ai.company}: <b>{place}</b>. {t.ai.companyRules}</p>
      <h2>{t.ai.stories}</h2>
      <Stories t={t} language={language} value={choice} onChange={setChoice} />
      <Problem>{error ?? guard.error}</Problem>
      {guard.pending ? <Confirm t={t} user={user} onDone={() => guard.run(guard.pending!.work)} onCancel={guard.forget} onLost={() => {}} /> : (
        <div className="big">
          <button className="main" disabled={busy || guard.busy} onClick={() => decide(choice)}>{t.ai.allow}</button>
          <button className="link" disabled={busy || guard.busy} onClick={() => decide({ refuse: true })}>{t.ai.refuse}</button>
        </div>
      )}
    </section>
  )
}

/** Only the instruction can be opened: the address of the server shows nothing in a browser. */
function Address({ t, link, children }: { t: Text; link?: boolean; children: string }) {
  const [copied, setCopied] = useState(false)
  const { error, run } = useAction(t)
  return (
    <>
      {link ? <a className="address" href={children} target="_blank" rel="noreferrer">{children}</a> : <code className="address">{children}</code>}
      <p className="row"><button className="quiet" onClick={() => run(async () => { await copyText(children); setCopied(true) })}>{t.ai.copy}</button> <span role="status">{copied && t.ai.copied}</span></p>
      <Problem>{error}</Problem>
    </>
  )
}

/** In the settings: how to invite an AI, and those already invited. */
export function Agents({ t, user, language, onLog }: { t: Text; user: User; language: Language; onLog: () => void }) {
  type State = { address: string; skill: string; items: Agent[] }
  const [state, setState] = useState<State | null>(null)
  const [open, setOpen] = useState<{ id: string; what: 'stories' | 'leaving' } | null>(null)
  const [choice, setChoice] = useState<Choice>({ memories: [], fresh: false })
  const { busy, error, run } = useAction(t)
  useEffect(() => { api<State>('GET', '/agents').then(setState, () => {}) }, [])
  if (!state) return null
  const guard = useGuarded(t)
  const send = (method: 'PUT' | 'DELETE', id: string, body?: Choice) => (method === 'PUT' ? guard.run : run)(async () => { setState(await api<State>(method, `/agents/${id}`, body)); setOpen(null); onLog() })
  return (
    <section className="page-block pastel pastel-sky">
      <h2>{t.ai.title}</h2>
      <p>{t.ai.lead}</p>
      <p className="row"><a className="quiet button" href="#/chat">{t.chat.easier}</a></p>
      <ul className="list">
        {state.items.map((a) => (
          <li key={a.id} className="person">
            <span><b>{a.name}</b><small>{a.here ? t.ai.here : (a.company ?? a.host)} · {t.ai.sees}: {a.memories.length}{a.fresh_from && ` ${t.ai.seesNew}`} · {a.last_at ? `${t.ai.lastAt} ${day(language, a.last_at)}` : t.ai.never}</small></span>
            {open?.id !== a.id ? (
              <span className="row tight"><button className="quiet" onClick={() => setOpen({ id: a.id, what: 'stories' })}>{t.ai.change}</button><button className="link" onClick={() => setOpen({ id: a.id, what: 'leaving' })}>{t.ai.remove}</button></span>
            ) : open.what === 'leaving' ? (
              <span><p>{t.ai.removed}</p><span className="row"><button className="danger" disabled={busy} onClick={() => send('DELETE', a.id)}>{t.ai.removeFinal}</button><button className="link" onClick={() => setOpen(null)}>{t.confirm.cancel}</button></span></span>
            ) : (
              <div className="wide">
                <Stories t={t} language={language} start={a} value={choice} onChange={setChoice} />
                <p className="row"><button className="main" disabled={busy} onClick={() => send('PUT', a.id, choice)}>{t.profile.save}</button><button className="link" onClick={() => setOpen(null)}>{t.confirm.cancel}</button></p>
              </div>
            )}
          </li>
        ))}
      </ul>
      {guard.pending && <Confirm t={t} user={user} onDone={() => guard.run(guard.pending!.work)} onCancel={guard.forget} onLost={() => {}} />}
      <Problem>{error ?? guard.error}</Problem>
      <details>
        <summary>{t.ai.howTitle}</summary>
        <ol className="steps">
          <li>{t.ai.steps[0]} <Address t={t}>{state.address}</Address></li>
          <li>{t.ai.steps[1]}</li>
          <li>{t.ai.steps[2]}</li>
        </ol>
        <p className="hint">{t.ai.free}</p>
        <h3>{t.ai.skillTitle}</h3>
        <p>{t.ai.skill}</p>
        <Address t={t} link>{state.skill}</Address>
      </details>
    </section>
  )
}
