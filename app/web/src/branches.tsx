import { useRef, useState } from 'react'
import { api, type Also, type Memory, type User } from './api.ts'
import { Help } from './help.tsx'
import { day, nameOf } from './memories.tsx'
import { Problem, useAction } from './parts.tsx'
import { placeStory, storyIsThere } from './stories.ts'
import { Live, NameStory, useVoice } from './tell.tsx'
import type { Language, Text } from './text.ts'
import { replacePage } from './way.ts'

/**
 * A story is a line of small conversations, and one conversation may be in several stories. Here are the ways between them
 * and the beginning of a new one.
 */
type Kind = 'branch' | 'root' | 'common'
const kindOf = (x: Also, first: boolean): Kind => (x.starts ? 'branch' : first ? 'root' : 'common')

/** Under one recording: where else it is. */
export function Forks({ t, media, first }: { t: Text; media: Memory['media'][number]; first: boolean }) {
  if (!media.also?.length) return null
  return <div className="forks">{media.also.map((x) => <p key={x.id}>{t.branches.under[kindOf(x, first)]} <a href={`#/memory/${x.id}`}>«{nameOf(t, x)}»</a></p>)}</div>
}

/** For the author, beside the button with the words. It only opens a page: a story is made by what the person does there. */
export const BeginBranch = ({ t, memory, media }: { t: Text; memory: Memory; media: string }) =>
  memory.media.length > 1 && <a className="speak-go button" href={`#/memory/${memory.id}/${media}`}>{t.branches.begin}</a>

const relatedTo = (memory: Memory) => {
  const all = new Map<string, Also & { kind: Kind }>()
  memory.media.forEach((f, i) => f.also?.forEach((x) => { const kind = kindOf(x, i === 0); if (!all.has(x.id) || kind !== 'common') all.set(x.id, { ...x, kind }) }))
  return [...all.values()]
}

/** All stories that share a conversation with this one. */
export function Related({ t, language, memory }: { t: Text; language: Language; memory: Memory }) {
  const list = relatedTo(memory)
  return list.length > 0 && (
    <section className="page-block related">
      <h2>{t.branches.title}</h2>
      <ul className="list">
        {list.map((x) => <li key={x.id}><a href={`#/memory/${x.id}`}><b>{nameOf(t, x)}</b><small>{t.branches.kinds[x.kind]} · {day(language, x.recorded_at)}</small></a></li>)}
      </ul>
    </section>
  )
}

/** After the last word of a story: what has grown out of it. */
export function GoOnListening({ t, memory }: { t: Text; memory: Memory }) {
  const list = relatedTo(memory).filter((x) => x.kind === 'branch')
  return list.length > 0 && <div className="forks"><p>{t.branches.goOn}</p>{list.map((x) => <a key={x.id} className="quiet button" href={`#/memory/${x.id}`}>{nameOf(t, x)}</a>)}</div>
}

/** What is said before a story is deleted: a conversation that is in another story stays there. */
export function StaysIn({ t, memory }: { t: Text; memory: Memory }) {
  const list = relatedTo(memory)
  return list.length > 0 && <p>{t.branches.stays} {list.map((x) => `«${nameOf(t, x)}»`).join(', ')}.</p>
}

/**
 * The beginning of a story that grows out of a conversation. Whoever has come here by chance goes back and leaves nothing behind:
 * the story is made by the first thing the person does for it, a recording or a word of its name.
 */
export function NewBranch({ t, user, memory, media }: { t: Text; user: User; memory: Memory; media: Memory['media'][number] }) {
  const b = t.branches
  // The same request after a lost answer does not make a second story.
  const key = useRef(crypto.randomUUID())
  const making = useRef<Promise<Memory> | null>(null)
  const make = () => making.current ??= api<{ memory: Memory }>('POST', `/memories/${memory.id}/branches`, { client_id: key.current, media: media.id })
    .then((r) => { storyIsThere(r.memory, key.current); return r.memory }, (e) => { making.current = null; throw e })
  const naming = useRef<(() => Promise<unknown>) | null>(null)
  const [said, setSaid] = useState<string | null>(null)
  const { busy, error, run } = useAction(t)
  const open = async () => replacePage(`#/memory/${(await make()).id}`)
  const place = (id: string) => run(async () => {
    setSaid(id)
    await placeStory(id, { memory: (await make()).id })
    await naming.current?.()
    await open()
  })
  // Until it has its place, the recording waits on this device and is offered on the first page too.
  const { recording, paused, problem, start, stop, pause, ...voice } = useVoice(t, user, 'audio', place)
  return (
    <section className="card wide">
      <Help t={t} topic="memory" showBack />
      <h1>{b.newTitle}</h1>
      <p>{b.newLead} <b>«{nameOf(t, memory)}»</b>.</p>
      {media.question && <p className="question">{media.question}</p>}
      <p>{b.newHow}</p>
      <section className="page-block pastel pastel-mint begin-branch">
        <h2>{recording ? t.quick.recordingTitle : b.tell}</h2>
        {recording ? (
          <>
            <Live t={t} recording={recording} paused={paused} kind="audio" />
            <div className="big">
              <button type="button" className="main" disabled={voice.busy} onClick={stop}>{t.quick.stop}</button>
              <button type="button" className="quiet" onClick={pause}>{paused ? t.tell.resume : t.tell.pause}</button>
            </div>
          </>
        ) : said ? (
          <><p role="status">{t.tell.sending}</p>{error && <div className="big"><button type="button" className="main" disabled={busy} onClick={() => place(said)}>{t.quick.saveNew}</button></div>}</>
        ) : (
          <><p>{b.tellLead}</p><div className="big"><button type="button" className="speak-go" disabled={voice.busy} onClick={() => start({ question: null, hold: true })}>{t.quick.start}</button></div></>
        )}
        <Problem>{problem || voice.error || error}</Problem>
      </section>
      {/* What has been typed stays here while the person speaks. */}
      <section className="page-block pastel pastel-cream" style={recording || said ? { display: 'none' } : undefined}>
        <NameStory t={t} id={key.current} first={make} save={naming} button={t.quick.saveNew} onDone={() => { void open() }} />
      </section>
      {Boolean(memory.access?.people) && <p>{b.sameEars}</p>}
    </section>
  )
}
