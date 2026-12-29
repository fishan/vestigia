import { useEffect, useRef, useState } from 'react'
import { Invite, useAssistant } from './assistant.tsx'
import { api, type Assistant, type Memory, type User } from './api.ts'
import { Form, Problem, useAction } from './parts.tsx'
import { record, type Recording } from './recorder.ts'
import { OfferToShare } from './people.tsx'
import { SpeechChoice } from './speech.tsx'
import { AskVoice } from './voice.tsx'
import { nameStory, useStories, type Kind } from './stories.ts'
import type { Text } from './text.ts'

export function clock(ms: number) {
  const s = Math.round(ms / 1000)
  const two = (n: number) => String(n).padStart(2, '0')
  return s >= 3600 ? `${Math.floor(s / 3600)}:${two(Math.floor(s / 60) % 60)}:${two(s % 60)}` : `${Math.floor(s / 60)}:${two(s % 60)}`
}

/** Why a story is still on the way. The person needs to hear that it is safe, not what went wrong in the network. */
export const delayed = (t: Text, problem: string) => (['quota_exceeded', 'video_off'].includes(problem) ? t.errors[problem]! : t.tell.waiting)

export const reason = (t: Text, e: unknown, kind: Kind) => {
  const name = e instanceof DOMException ? e.name : ''
  if (name === 'NotAllowedError' || name === 'SecurityError') return kind === 'video' ? t.tell.allowCamera : t.tell.allowMicrophone
  if (name === 'NotFoundError' || name === 'OverconstrainedError') return kind === 'video' ? t.tell.noCamera : t.tell.noMicrophone
  if (name === 'NotReadableError') return t.tell.busyDevice
  return t.tell.cannotRecord
}

export function Live({ t, recording, paused, kind }: { t: Text; recording: Pick<Recording, 'stream' | 'elapsed' | 'loudness'>; paused: boolean; kind: Kind }) {
  const bar = useRef<HTMLDivElement>(null)
  const video = useRef<HTMLVideoElement>(null)
  const [time, setTime] = useState('0:00')
  const [quiet, setQuiet] = useState(false)
  useEffect(() => { if (video.current) video.current.srcObject = recording.stream }, [recording])
  useEffect(() => {
    let heard = performance.now()
    const tick = setInterval(() => {
      const level = paused ? 0 : recording.loudness()
      if (paused || level === null || level > 0.02) heard = performance.now()
      if (bar.current) bar.current.style.transform = `scaleX(${level ?? 0})`
      setTime(clock(recording.elapsed()))
      setQuiet(performance.now() - heard > 8000)
    }, 100)
    return () => clearInterval(tick)
  }, [recording, paused])
  return (
    <>
      {kind === 'video' && <video ref={video} className="mirror" autoPlay muted playsInline />}
      <p className="time" role="timer">{time}</p>
      <div className="loudness" aria-hidden="true"><div ref={bar} /></div>
      <p className="center" role="status">{paused ? t.tell.paused : quiet ? t.tell.quiet : t.tell.listening}</p>
    </>
  )
}

/** Holds a recording while it goes on. Leaving the page finishes it; it is never thrown away. `onStory` tells where it is kept. */
export function useVoice(t: Text, user: User, kind: Kind, onStory: (id: string) => void) {
  const [recording, setRecording] = useState<Recording | null>(null)
  const [paused, setPaused] = useState(false)
  const [problem, setProblem] = useState('')
  const { busy, error, run } = useAction(t)
  const live = useRef<Recording | null>(null)
  useEffect(() => () => { live.current?.stop() }, [])
  useEffect(() => {
    if (!recording) return
    const warn = (e: BeforeUnloadEvent) => e.preventDefault()
    addEventListener('beforeunload', warn)
    // Keeps the screen from going dark in the middle of a story.
    let awake: WakeLockSentinel | undefined
    const stay = () => { if (document.visibilityState === 'visible') navigator.wakeLock?.request('screen').then((l) => { awake = l }, () => {}) }
    stay()
    document.addEventListener('visibilitychange', stay)
    return () => { removeEventListener('beforeunload', warn); document.removeEventListener('visibilitychange', stay); awake?.release().catch(() => {}) }
  }, [recording])
  const finished = (id: string) => { live.current = null; setRecording(null); onStory(id) }
  return {
    recording, paused, problem, busy, error,
    start: (answer: { memory?: string; question: string | null; talk?: { opening: string | null; title: string } }) => run(async () => {
      setProblem('')
      try {
        const r = await record(kind, user.id, user.speech_language, answer, (story, deviceFull) => { finished(story.id); setProblem(deviceFull ? t.tell.deviceFull : t.tell.interrupted) })
        live.current = r
        setPaused(false)
        setRecording(r)
      } catch (e) {
        setProblem(reason(t, e, kind))
      }
    }),
    pause: () => { if (paused) recording!.resume(); else recording!.pause(); setPaused(!paused) },
    stop: () => run(async () => finished((await recording!.stop()).id)),
  }
}

export function Tell({ t, user, onUser, kind, answer, onDone }: { t: Text; user: User; onUser: (u: User) => void; kind: Kind; answer?: { memory?: string; question: { id: string; text: string; voice?: { duration_ms: number } | null } | null; from?: { id: string; name: string; ai: boolean }; shared: boolean }; onDone: (memory?: string) => void }) {
  const [finished, setFinished] = useState<string | null>(null)
  const [idea, setIdea] = useState(() => Math.floor(Math.random() * t.tell.ideas.length))
  const [title, setTitle] = useState('')
  const { recording, paused, problem, start, stop, pause, ...voice } = useVoice(t, user, kind, setFinished)
  const { busy, error, run } = useAction(t)
  const { arrived, problem: sending } = useStories()
  const memory = finished ? arrived[finished] : undefined
  const [helper] = useAssistant(answer?.memory ? undefined : memory?.id)
  const [offered, setOffered] = useState<boolean | null>(null)

  if (finished) {
    const here = Boolean(memory)
    const name = () => nameStory(finished, title.trim())
    return (
      <section className="card">
        <h1>{t.tell.thanks}</h1>
        <Problem>{problem}</Problem>
        <p role="status" className={here ? 'good' : ''}>{here ? (answer?.shared || offered ? t.people.savedShared : t.tell.saved) : sending ? delayed(t, sending) : t.tell.sending}</p>
        {answer?.memory ? <button className="main" onClick={() => onDone(answer.memory)}>{t.assistant.toStory}</button> : <>
        {memory && answer?.from && offered === null && <OfferToShare t={t} memory={memory.id} person={answer.from} onAnswer={setOffered} />}
        {memory && (!answer?.from || offered !== null) && helper?.available && !helper.asked_before && <Invite t={t} memory={memory.id} onAnswer={async (s) => { if (s.allowed) { await name(); onDone(memory.id) } }} />}
        <Form onSubmit={() => run(async () => { await name(); onDone(helper?.allowed ? memory?.id : undefined) })}>
          <label>{t.tell.name}<input name="title" maxLength={200} value={title} placeholder={t.tell.nameExample} onChange={(e) => setTitle(e.target.value)} /></label>
          <p className="hint">{t.tell.nameHint}</p>
          <Problem>{error}</Problem>
          <button className="main" disabled={busy}>{t.tell.done}</button>
        </Form>
        </>}
      </section>
    )
  }
  return (
    <section className="card">
      {recording ? <Live t={t} recording={recording} paused={paused} kind={kind} /> : (
        <>
          {/* The question is what the person has come for, so nothing on the page is larger. */}
          {answer?.question ? (
            <div className="asked-you">
              {answer.from && <p>{answer.from.name} {t.people.asks}:</p>}
              <h1>{answer.question.text || t.people.spoken}</h1>
              {answer.question.voice && <AskVoice t={t} ask={answer.question.id} ms={answer.question.voice.duration_ms} big />}
            </div>
          ) : <h1>{answer?.memory ? t.assistant.more : kind === 'video' ? t.tell.video : t.tell.audio}</h1>}
          <p>{t.tell.lead}</p>
          {!answer?.memory && <SpeechChoice t={t} user={user} onUser={onUser} />}
        </>
      )}
      {answer ? <>
        {recording && answer.question && <p className="panel question">{answer.question.text || t.people.spoken}</p>}
        {answer.shared && !recording && <p>{t.people.addsToShared}</p>}
      </> : (
        <div className="idea">
          <p>{t.tell.ideas[idea]}</p>
          <button className="link" onClick={() => setIdea((idea + 1) % t.tell.ideas.length)}>{t.tell.another}</button>
        </div>
      )}
      <Problem>{problem || voice.error}</Problem>
      {recording ? (
        <div className="big">
          <button className="quiet" onClick={pause}>{paused ? t.tell.resume : t.tell.pause}</button>
          <button className="main" disabled={voice.busy} onClick={stop}>{t.tell.finish}</button>
        </div>
      ) : (
        <div className="big">
          <button className="record" disabled={voice.busy} onClick={() => start({ memory: answer?.memory, question: answer?.question?.id ?? null })}>{t.tell.start}</button>
          <button className="link" onClick={() => onDone(answer?.memory)}>{t.tell.back}</button>
        </div>
      )}
    </section>
  )
}

/** An answer to the question of the assistant, or simply an addition to the story. */
export function Answer({ t, user, onUser, memory, onDone }: { t: Text; user: User; onUser: (u: User) => void; memory: string; onDone: (memory?: string) => void }) {
  const [state, setState] = useState<{ question: { id: string; text: string } | null; shared: boolean } | null>(null)
  // The question stays on the screen as it was when the person came here.
  useEffect(() => {
    Promise.all([api<Assistant>('GET', `/memories/${memory}/assistant`), api<{ memory: Memory }>('GET', `/memories/${memory}`)])
      .then(([s, m]) => setState({ question: s.question, shared: Boolean(m.memory.access?.people) }), () => setState({ question: null, shared: false }))
  }, [memory])
  return !state ? null : <Tell t={t} user={user} onUser={onUser} kind="audio" answer={{ memory, ...state }} onDone={onDone} />
}
