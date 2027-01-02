import { useEffect, useRef, useState } from 'react'
import { api, type AskState, type Assistant, type Memory, type User } from './api.ts'
import { useAssistant } from './assistant.tsx'
import { Form, Named, Problem, useAction } from './parts.tsx'
import { applyDictated, DictateButton, saidForStory, settleDictated, useSought } from './notes.tsx'
import { SaidBy } from './said.tsx'
import { SpaceLeft } from './space.tsx'
import { finishAt, replacePage } from './way.ts'
import { useStories, type SaidForStory } from './stories.ts'
import { delayed, Live, useVoice } from './tell.tsx'
import { useFresh } from './people.tsx'
import { SpeechChoice } from './speech.tsx'
import type { Text } from './text.ts'
import { AskVoice, Player, Voice } from './voice.tsx'

const WAKE_MS = 2 * 60_000
/** A page that was left open must not hold the memory of the computer. */
const PRESENT_MS = 6 * 60_000
const ALOUD = 'vestigia-aloud'
/** Only a voice that lives on the device: others send the words to the company of the browser. */
export const voiceFor = (language: string) => ('speechSynthesis' in window ? speechSynthesis.getVoices().find((v) => v.localService && v.lang.toLowerCase().startsWith(language)) : undefined)

function useAloud(language: string, question: string | undefined, quiet: boolean) {
  const [voice, setVoice] = useState(() => voiceFor(language))
  const [on, setOn] = useState(Boolean(localStorage.getItem(ALOUD)))
  useEffect(() => {
    if (!('speechSynthesis' in window)) return
    const look = () => setVoice(voiceFor(language))
    speechSynthesis.addEventListener('voiceschanged', look)
    return () => { speechSynthesis.removeEventListener('voiceschanged', look); speechSynthesis.cancel() }
  }, [language])
  useEffect(() => {
    if (!voice) return
    // The question must not get into the recording of the answer.
    speechSynthesis.cancel()
    if (!on || !question || quiet) return
    const said = new SpeechSynthesisUtterance(question)
    said.voice = voice
    said.lang = voice.lang
    said.rate = 0.9
    speechSynthesis.speak(said)
  }, [voice, on, question, quiet])
  return { possible: Boolean(voice), on, turn: () => { if (on) localStorage.removeItem(ALOUD); else localStorage.setItem(ALOUD, '1'); setOn(!on) } }
}

type Start = { topic: string; question: string | null; ask: string | null; /** The subject was said aloud, and it becomes the name of the story. */ said?: SaidForStory[] }

/** The gentle way in: speak at once, name a subject, take a question from someone close, or ask for a suggestion. */
function Beginning({ t, user, onUser, busy, start, onStart, onSpeak }: { t: Text; user: User; onUser: (u: User) => void; busy: boolean; start: Start; onStart: (s: Start) => void; onSpeak: () => void }) {
  const [topic, setTopic] = useState(start.topic)
  const [asked, setAsked] = useState<{ id: string; topic: string; said?: SaidForStory[] } | null>(null)
  const [before, setBefore] = useState<string[]>([])
  const [suggested, setSuggested] = useState('')
  const [close, setClose] = useState<AskState['to_me']>([])
  const { busy: sending, error, run } = useAction(t)
  // Questions about a story already told are answered inside that story.
  useEffect(() => { api<AskState>('GET', '/asks').then((r) => setClose(r.to_me.filter((a) => !a.about).toReversed().slice(0, 3)), () => {}) }, [])
  useEffect(() => {
    if (!asked) return
    let current = true
    const look = () => api<{ question: string | null }>('GET', `/talk/topics/${asked.id}`).then((r) => {
      if (!current) return
      if (!r.question) { timer = setTimeout(look, 1000); return }
      setAsked(null)
      if (asked.topic) onStart({ topic: asked.topic, question: r.question, ask: null, said: asked.said })
      else { setSuggested(r.question); setBefore((b) => [...b, r.question!].slice(-20)) }
    }, () => { if (current) timer = setTimeout(look, 3000) })
    let timer = setTimeout(look, 1000)
    return () => { current = false; clearTimeout(timer) }
  }, [asked])
  const ask = (subject: string, said?: SaidForStory[]) => run(async () => {
    setSuggested('')
    // Whoever begins to speak without waiting keeps the subject all the same.
    onStart({ topic: subject, question: null, ask: null, said })
    setAsked({ id: (await api<{ id: string }>('POST', '/talk/topics', subject ? { topic: subject } : { before })).id, topic: subject, said })
  })
  return (
    <>
      <p className="says now">{t.talk.ask}</p>
      <div className="big"><button className="speak-go" disabled={busy} onClick={onSpeak}>{t.talk.speak}</button></div>
      <p className="hint under-big">{t.talk.speakHint}</p>
      <SpeechChoice t={t} user={user} onUser={onUser} />
      {asked && <div className="says waiting" role="status"><p>{t.talk.thinking}<Dots /></p><small>{t.talk.firstTime} {t.talk.orWait}</small></div>}
      {suggested && (
        <div className="panel ask">
          <p className="question">{suggested}</p>
          <div className="big"><button className="main" onClick={() => onStart({ topic: '', question: suggested, ask: null })}>{t.talk.topicGo}</button></div>
        </div>
      )}
      <Problem>{error}</Problem>
      <Form onSubmit={() => ask(topic.trim(), saidForStory())}>
        <label>{t.talk.topic}<input name="topic" maxLength={200} value={topic} placeholder={t.talk.topicExample} onChange={(e) => setTopic(e.target.value)} /></label>
        <DictateButton t={t} place="topic" home="memory:new:title" compact hasText={Boolean(topic.trim())} onText={(w, m) => setTopic((prev) => applyDictated(prev, w, m).slice(0, 200))} />
        <p className="row"><button className="quiet" disabled={sending || Boolean(asked) || topic.trim().length < 2}>{t.talk.topicGo}</button>
          <button type="button" className="link" disabled={sending || Boolean(asked)} onClick={() => ask('')}>{before.length ? t.talk.suggestAgain : t.talk.suggest}</button></p>
      </Form>
      {close.length > 0 && (
        <section className="later">
          <h2>{t.talk.closeAsk}</h2>
          <ul className="list memories">
            {close.map((a) => <li key={a.id}><button className="go plain" onClick={() => onStart({ topic: '', question: a.text || t.people.spoken, ask: a.id })}><span>{a.own ? <small>{t.chat.ownQuestion.replace(/:$/, '')}</small> : <b>{a.person.name}</b>}<span className="said">{a.text || t.people.spoken}</span></span></button></li>)}
          </ul>
        </section>
      )}
    </>
  )
}

const Dots = () => <span className="dots" aria-hidden="true"><i /><i /><i /></span>

/** What the conversation is about. The name comes from the first words, and the person can change it at any moment. */
function Subject({ t, memory, name, onChange }: { t: Text; memory: Memory; name: string; onChange: (m: Memory) => void }) {
  const shown = memory.title || name
  const [draft, setDraft] = useState<string | null>(null)
  useSought('subject', () => setDraft((cur) => cur ?? shown))
  const { busy, error, run } = useAction(t)
  const save = () => run(async () => {
    const title = draft!.trim()
    if (title && title !== memory.title) {
      const { memory: now } = await api<{ memory: Memory }>('GET', `/memories/${memory.id}`)
      onChange((await api<{ memory: Memory }>('PATCH', `/memories/${memory.id}`, { version: now.version, title })).memory)
    }
    settleDictated()
    setDraft(null)
  })
  if (draft !== null) {
    return (
      <Form onSubmit={save}>
        <label>{t.talk.subject}<input name="subject" maxLength={200} autoFocus value={draft} onChange={(e) => setDraft(e.target.value)} /></label>
        <DictateButton t={t} place="subject.title" home={`memory:${memory.id}:title`} compact hasText={Boolean(draft.trim())} onText={(w, m) => setDraft((prev) => applyDictated(prev ?? '', w, m).slice(0, 200))} />
        <Problem>{error}</Problem>
        <p className="row"><button className="main" disabled={busy}>{t.profile.save}</button><button type="button" className="link" onClick={() => setDraft(null)}>{t.confirm.cancel}</button></p>
      </Form>
    )
  }
  return shown ? <p className="subject">{t.talk.subject}: <b>{shown}</b> <SaidBy t={t} beside={`memory:${memory.id}`} field="title" /> <button className="link" onClick={() => setDraft(shown)}>{t.talk.change}</button></p> : null
}

/** A conversation: a question, an answer with the voice, and the next question about what has been told. It is kept as one story. */
export function TalkPage({ t, user, onUser, id }: { t: Text; user: User; onUser: (u: User) => void; id?: string }) {
  const [available, setAvailable] = useState<boolean | null>(null)
  const [memory, setMemory] = useState<Memory | null>(null)
  const [sent, setSent] = useState<string | null>(null)
  // How a new conversation begins: with a question about a subject, with one from someone close, or simply with a story.
  const [start, setStart] = useState<Start>({ topic: '', question: null, ask: null })
  const { arrived, stories, problem: sending } = useStories()
  const { busy, error, run } = useAction(t)
  const voice = useVoice(t, user, 'audio', setSent)
  const [state, setState] = useAssistant(id, null, 1000)
  const came = sent ? arrived[sent] : undefined
  const end = useRef<HTMLDivElement>(null)

  // The models sleep to spare the computer. They are asked to get ready, and not to fall asleep during a long answer.
  const present = useRef(Date.now())
  useEffect(() => {
    const wake = () => { if (document.visibilityState === 'visible' && (voice.recording || Date.now() - present.current < PRESENT_MS)) api<{ available: boolean }>('POST', '/talk').then((r) => setAvailable(r.available), () => setAvailable((v) => v ?? true)) }
    wake()
    const timer = setInterval(wake, WAKE_MS)
    return () => clearInterval(timer)
  }, [Boolean(voice.recording)])
  useEffect(() => { if (id) run(async () => setMemory((await api<{ memory: Memory }>('GET', `/memories/${id}`)).memory)) }, [id])
  useEffect(() => {
    if (!came) return
    run(async () => {
      if (id) {
        // The old question leaves the screen only together with the news that the answer is being listened to.
        setState(await api<Assistant>('GET', `/memories/${id}/assistant`))
        setAsks(await api<AskState>('GET', '/asks'))
        setMemory(came)
        setSent(null)
      } else {
        // The first answer has become a story: from now on the conversation has an address, and can be continued later.
        if (!(await api<Assistant>('GET', `/memories/${came.id}/assistant`)).talk) await api('PUT', `/memories/${came.id}/talk`, { on: true })
        replacePage(`#/talk/${came.id}`)
      }
    })
  }, [came])

  const talking = !id || state?.talk
  const autoResumed = useRef(false)
  const leaving = useRef(false)
  // If the assistant is already allowed on this story, opening "Continue conversation" ensures transcription is complete and drops any stale canned question.
  useEffect(() => {
    if (!id || !state || !state.allowed || autoResumed.current || leaving.current) return
    autoResumed.current = true
    run(async () => setState(await api<Assistant>('PUT', `/memories/${id}/talk`, { on: true })))
  }, [id, state?.allowed])
  // Someone close who has asked about this story comes before the assistant.
  const [asks, setAsks] = useFresh<AskState>('/asks')
  const [later, setLater] = useState<string[]>([])
  const close = id ? asks?.to_me.findLast((a) => a.about?.id === id && !later.includes(a.id)) : undefined
  const question = close ? { id: close.id, text: close.text || t.people.spoken } : id ? state?.question : start.question ? { id: start.ask, text: start.question } : null
  const speak = () => voice.start({ memory: id, question: question?.id ?? null, talk: id ? undefined : { opening: start.question, title: start.topic }, said: id ? undefined : start.said })
  const aloud = useAloud(memory?.language ?? user.speech_language, talking && !sent && !close?.voice ? question?.text : undefined, Boolean(voice.recording))
  const count = memory?.media.length ?? 0
  useEffect(() => { present.current = Date.now() }, [Boolean(voice.recording), question?.text])
  useEffect(() => { if (id && talking) end.current?.scrollIntoView({ block: 'end', behavior: 'smooth' }) }, [question?.text, sent, count, Boolean(voice.recording), state?.state])

  const change = (method: 'PUT' | 'POST', path: string, body: object) => run(async () => setState(await api<Assistant>(method, `/memories/${id}/${path}`, body)))
  const finish = () => run(async () => { leaving.current = true; await api('PUT', `/memories/${id}/talk`, { on: false }); finishAt(`#/memory/${id}`) })
  const elsewhere = <p className="hint after later">{t.talk.elsewhere} <a className="link" href={id ? `#/chat/${id}` : '#/chat'}>{t.chat.title}</a></p>

  if (id ? state?.available === false : available === false) return <section><h1>{t.talk.title}</h1><p className="lead">{(memory?.language ?? user.speech_language) === 'und' ? t.speech.noTalk : t.talk.impossible}</p>{!id && <SpeechChoice t={t} user={user} onUser={(u) => { onUser(u); location.reload() }} />}<p className="row"><a className="main button" href={id ? `#/answer/${id}` : '#/tell/audio'}>{t.memories.byVoice}</a></p>{elsewhere}</section>
  if (id && (!state || !memory)) return <Problem>{error}</Problem>
  if (memory?.owner) return <section className="card"><Problem>{t.errors.internal!}</Problem></section>
  if (!talking) {
    return (
      <section className="card">
        <h1>{t.talk.title}</h1>
        <p>{t.talk.aboutThis} «{memory!.title || t.memories.untitled}». {t.talk.how}</p>
        {Boolean(memory!.access?.people) && <p>{t.people.addsToShared}</p>}
        <Problem>{error}</Problem>
        <div className="big">
          <button className="main" disabled={busy} onClick={() => change('PUT', 'talk', { on: true })}>{t.talk.begin}</button>
          <a className="link center" href={`#/memory/${id}`}>{t.assistant.toStory}</a>
        </div>
      </section>
    )
  }
  const words = (media: string) => state?.transcript.find((x) => x.media_id === media)?.segments.map((x) => x.text).join(' ')
  const working = sent ? 'sending' : state?.state === 'listening' ? 'listening' : state?.state === 'thinking' ? 'thinking' : null
  const waiting = sent && !came ? stories.find((s) => s.id === sent) : undefined
  return (
    <section className="talk">
      <h1>{t.talk.title}</h1>
      {!id && <p className="lead">{t.talk.lead}</p>}
      {id && <Subject t={t} memory={memory!} name={state!.title} onChange={setMemory} />}
      {memory?.media.map((m) => {
        const said = words(m.id)
        return (
          <div key={m.id} className="turn">
            {m.question && <div className="says"><Named name={m.question_by}>{m.question}</Named>{m.question_voice && !voice.recording && <AskVoice t={t} ask={m.question_voice} />}</div>}
            <div className="told">
              <p>{said || (said === '' ? t.assistant.noWords : t.talk.voiceOnly)}</p>
              {/* An old answer must not sound into the recording of a new one. */}
              {!voice.recording && <Voice t={t} ms={m.duration_ms}><Player t={t} memory={id!} file={m} /></Voice>}
            </div>
          </div>
        )
      })}
      {question && !sent && (
        <div className="says now" aria-live="polite">
          {close && <small><b>{close.person.name}</b> {t.people.asks}:</small>}
          {question.text}
          {close?.voice && !voice.recording && <AskVoice t={t} ask={close.id} ms={close.voice.duration_ms} big />}
        </div>
      )}
      {voice.recording ? (
        <div className="panel">
          <Live t={t} recording={voice.recording} paused={voice.paused} kind="audio" />
          <div className="big">
            <button className="main" disabled={voice.busy} onClick={voice.stop}>{t.talk.said}</button>
            <button className="quiet pale" onClick={voice.pause}>{voice.paused ? t.tell.resume : t.tell.pause}</button>
          </div>
        </div>
      ) : question && !sent ? (
        <>
          <div className="big"><button className="speak-go" disabled={voice.busy || busy} onClick={speak}>{t.assistant.answer}</button></div>
          <p className="row links">
            <button className="link" disabled={busy} onClick={() => (close ? setLater([...later, close.id]) : id ? change('POST', 'assistant/skip', { question_id: question.id }) : setStart({ topic: '', question: null, ask: null }))}>{close ? t.card.later : id ? t.assistant.other : t.talk.otherway}</button>
            {aloud.possible && <button className="link" aria-pressed={aloud.on} onClick={aloud.turn}>{aloud.on ? t.talk.silent : t.talk.aloud}</button>}
          </p>
        </>
      ) : !id && !sent ? (
        <Beginning t={t} user={user} onUser={onUser} busy={voice.busy} start={start} onStart={setStart} onSpeak={speak} />
      ) : working && (
        <div className="says waiting" role="status">
          <p>{working === 'sending' ? (sending && waiting ? delayed(t, sending) : t.talk.sending) : t.talk[working]}<Dots /></p>
          {working === 'thinking' && count < 2 && <small>{t.talk.firstTime}</small>}
        </div>
      )}
      {state?.state === 'failed' && !sent && !question && <div className="panel"><p>{t.assistant.failed}</p><button className="quiet pale" disabled={busy} onClick={() => change('PUT', 'talk', { on: true })}>{t.assistant.retry}</button></div>}
      {!voice.recording && !sent && <SpaceLeft t={t} />}
      <Problem>{voice.problem || voice.error || error}</Problem>
      {id && !voice.recording && !sent && <p className="big later"><button className="quiet" disabled={busy} onClick={finish}>{t.talk.finish}</button></p>}
      {!id && !voice.recording && !sent && <><p className="hint after later">{t.talk.how}</p>{elsewhere}</>}
      <div ref={end} />
    </section>
  )
}
