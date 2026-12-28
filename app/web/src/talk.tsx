import { useEffect, useRef, useState } from 'react'
import { api, type Assistant, type Memory, type User } from './api.ts'
import { useAssistant } from './assistant.tsx'
import { Problem, useAction } from './parts.tsx'
import { useStories } from './stories.ts'
import { delayed, Live, useVoice } from './tell.tsx'
import type { Language, Text } from './text.ts'
import { Voice } from './voice.tsx'

const WAKE_MS = 2 * 60_000
/** A page that was left open must not hold the memory of the computer. */
const PRESENT_MS = 6 * 60_000
const ALOUD = 'vestigia-aloud'
/** Only a voice that lives on the device: others send the words to the company of the browser. */
const voiceFor = (language: Language) => ('speechSynthesis' in window ? speechSynthesis.getVoices().find((v) => v.localService && v.lang.toLowerCase().startsWith(language)) : undefined)

function useAloud(language: Language, question: string | undefined, quiet: boolean) {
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

/** A conversation: a question, an answer with the voice, and the next question about what has been told. It is kept as one story. */
export function TalkPage({ t, user, language, id }: { t: Text; user: User; language: Language; id?: string }) {
  const [available, setAvailable] = useState<boolean | null>(null)
  const [memory, setMemory] = useState<Memory | null>(null)
  const [sent, setSent] = useState<string | null>(null)
  const [opening, setOpening] = useState(() => Math.floor(Math.random() * t.talk.openings.length))
  const { arrived, stories, problem: sending } = useStories()
  const { busy, error, run } = useAction(t)
  const voice = useVoice(t, user, language, 'audio', setSent)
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
        setMemory(came)
        setSent(null)
      } else {
        // The first answer has become a story: from now on the conversation has an address, and can be continued later.
        await api('PUT', `/memories/${came.id}/talk`, { on: true, opening: t.talk.openings[opening] })
        location.replace(`#/talk/${came.id}`)
      }
    })
  }, [came])

  const talking = !id || state?.talk
  const question = id ? state?.question : { id: null, text: t.talk.openings[opening]! }
  const aloud = useAloud(language, talking && !sent ? question?.text : undefined, Boolean(voice.recording))
  const count = memory?.media.length ?? 0
  useEffect(() => { present.current = Date.now() }, [Boolean(voice.recording), question?.text])
  useEffect(() => { if (id && talking) end.current?.scrollIntoView({ block: 'end', behavior: 'smooth' }) }, [question?.text, sent, count, Boolean(voice.recording), state?.state])

  const change = (method: 'PUT' | 'POST', path: string, body: object) => run(async () => setState(await api<Assistant>(method, `/memories/${id}/${path}`, body)))
  const finish = () => run(async () => { await api('PUT', `/memories/${id}/talk`, { on: false }); location.hash = `#/memory/${id}` })
  const elsewhere = <p className="hint after later">{t.talk.elsewhere} <a className="link" href={id ? `#/chat/${id}` : '#/chat'}>{t.chat.title}</a></p>

  if (available === false) return <section><h1>{t.talk.title}</h1><p className="lead">{t.talk.impossible}</p>{elsewhere}</section>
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
      {!id && <p className="lead">{t.talk.lead} {t.talk.how}</p>}
      {memory?.media.map((m) => {
        const said = words(m.id)
        return (
          <div key={m.id} className="turn">
            {m.question && <p className="says">{m.question}</p>}
            <div className="told">
              <p>{said || (said === '' ? t.assistant.noWords : t.talk.voiceOnly)}</p>
              {/* An old answer must not sound into the recording of a new one. */}
              {!voice.recording && <Voice t={t} memory={id!} media={m} />}
            </div>
          </div>
        )
      })}
      {question && !sent && <p className="says now" aria-live="polite">{question.text}</p>}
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
          <div className="big"><button className="record" disabled={voice.busy || busy} onClick={() => voice.start({ memory: id, question: question.id })}>{t.assistant.answer}</button></div>
          <p className="row links">
            <button className="link" disabled={busy} onClick={() => (id ? change('POST', 'assistant/skip', { question_id: question.id }) : setOpening((opening + 1) % t.talk.openings.length))}>{t.assistant.other}</button>
            {aloud.possible && <button className="link" aria-pressed={aloud.on} onClick={aloud.turn}>{aloud.on ? t.talk.silent : t.talk.aloud}</button>}
          </p>
        </>
      ) : working && (
        <div className="says waiting" role="status">
          <p>{working === 'sending' ? (sending && waiting ? delayed(t, sending) : t.talk.sending) : t.talk[working]}<span className="dots" aria-hidden="true"><i /><i /><i /></span></p>
          {working === 'thinking' && count < 2 && <small>{t.talk.firstTime}</small>}
        </div>
      )}
      {state?.state === 'failed' && !sent && !question && <div className="panel"><p>{t.assistant.failed}</p><button className="quiet pale" disabled={busy} onClick={() => change('PUT', 'talk', { on: true })}>{t.assistant.retry}</button></div>}
      <Problem>{voice.problem || voice.error || error}</Problem>
      {id && !voice.recording && !sent && <p className="big later"><button className="quiet" disabled={busy} onClick={finish}>{t.talk.finish}</button></p>}
      {!id && !voice.recording && !sent && elsewhere}
      <div ref={end} />
    </section>
  )
}
