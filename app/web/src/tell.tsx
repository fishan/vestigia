import { useEffect, useRef, useState } from 'react'
import { Invite, useAssistant } from './assistant.tsx'
import { api, type Memory, type User } from './api.ts'
import { Form, Problem, useAction, useHere } from './parts.tsx'
import { applyDictated, DictateButton, saidForStory, settleDictated } from './notes.tsx'
import { NotNeeded, record, type Recording } from './recorder.ts'
import { useAwake } from './awake.ts'
import { OfferToShare } from './people.tsx'
import { SpeechChoice } from './speech.tsx'
import { AskVoice } from './voice.tsx'
import { SpaceLeft, ToSpace } from './space.tsx'
import { nameStory, useStories, type Kind, type SaidForStory } from './stories.ts'
import type { Text } from './text.ts'

export function clock(ms: number) {
  const s = Math.round(ms / 1000)
  const two = (n: number) => String(n).padStart(2, '0')
  return s >= 3600 ? `${Math.floor(s / 3600)}:${two(Math.floor(s / 60) % 60)}:${two(s % 60)}` : `${Math.floor(s / 60)}:${two(s % 60)}`
}

/** Why a story is still on the way. The person needs to hear that it is safe, not what went wrong in the network. */
export const delayed = (t: Text, problem: string) => problem === 'quota_exceeded' ? <>{t.errors.quota_exceeded} <ToSpace t={t} /></> : (['enough_today', 'video_off'].includes(problem) ? t.errors[problem]! : t.tell.waiting)

export const reason = (t: Text, e: unknown, kind: Kind) => {
  if (e instanceof NotNeeded) return ''
  const name = e instanceof DOMException ? e.name : ''
  if (name === 'NotAllowedError' || name === 'SecurityError') return kind === 'video' ? t.tell.allowCamera : t.tell.allowMicrophone
  if (name === 'NotFoundError' || name === 'OverconstrainedError') return kind === 'video' ? t.tell.noCamera : t.tell.noMicrophone
  if (name === 'NotReadableError') return t.tell.busyDevice
  return t.tell.cannotRecord
}

export function Live({ t, recording, paused, kind }: { t: Text; recording: Pick<Recording, 'stream' | 'elapsed' | 'loudness' | 'taken'>; paused: boolean; kind: Kind }) {
  const bar = useRef<HTMLDivElement>(null)
  const video = useRef<HTMLVideoElement>(null)
  const [time, setTime] = useState('0:00')
  const [quiet, setQuiet] = useState(false)
  const [taken, setTaken] = useState(false)
  useEffect(() => { if (video.current) video.current.srcObject = recording.stream }, [recording])
  useEffect(() => {
    let heard = performance.now()
    const tick = setInterval(() => {
      const level = paused ? 0 : recording.loudness()
      if (paused || level === null || level > 0.02) heard = performance.now()
      if (bar.current) bar.current.style.transform = `scaleX(${level ?? 0})`
      setTime(clock(recording.elapsed()))
      setQuiet(performance.now() - heard > 8000)
      setTaken(recording.taken())
    }, 100)
    return () => clearInterval(tick)
  }, [recording, paused])
  return (
    <>
      {kind === 'video' && <video ref={video} className="mirror" autoPlay muted playsInline />}
      <p className="time" role="timer">{time}</p>
      <div className="loudness" aria-hidden="true"><div ref={bar} /></div>
      <p className="center" role="status">{paused ? t.tell.paused : taken ? t.tell.taken : quiet ? t.tell.quiet : t.tell.listening}</p>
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
  const here = useHere()
  useEffect(() => () => { live.current?.stop() }, [])
  useAwake(recording !== null)
  useEffect(() => {
    if (!recording) return
    const warn = (e: BeforeUnloadEvent) => e.preventDefault()
    addEventListener('beforeunload', warn)
    return () => removeEventListener('beforeunload', warn)
  }, [recording])
  const finished = (story: { id: string } | null) => {
    live.current = null
    setRecording(null)
    if (story) onStory(story.id)
    else setProblem(t.tell.emptyRecording)
  }
  return {
    recording, paused, problem, busy, error,
    start: (answer: { memory?: string; question: string | null; circle?: string; talk?: { opening: string | null; title: string }; hold?: boolean; title?: string; description?: string; said?: SaidForStory[]; branch?: string; link?: string }) => run(async () => {
      setProblem('')
      try {
        const r = await record(kind, user.id, user.speech_language, answer, (story, deviceFull) => {
          finished(story)
          if (story) setProblem(deviceFull ? t.tell.deviceFull : t.tell.interrupted)
        }, here)
        live.current = r
        setPaused(false)
        setRecording(r)
      } catch (e) {
        setProblem(reason(t, e, kind))
      }
    }),
    pause: () => { if (paused) recording!.resume(); else recording!.pause(); setPaused(!paused) },
    stop: () => run(async () => finished(await recording!.stop())),
  }
}

/**
 * The name and the description of a story that is already there. What is typed or dictated is saved by itself, also when the person
 * simply goes away, so the button only says that they are ready. `save` is for those who lead the person on before that.
 * `first` makes the story when there is something to save for the first time; before that the button has nothing to save.
 */
export function NameStory({ t, id, title: first = '', description: more = '', button, save, first: make, onDone }: { t: Text; id: string; title?: string; description?: string; button: string; save?: React.RefObject<(() => Promise<unknown>) | null>; first?: () => Promise<unknown>; onDone: () => void }) {
  const [title, setTitle] = useState(first)
  const [description, setDescription] = useState(more)
  const { busy, error, run } = useAction(t)
  const name: typeof nameStory = async (...x) => { await make?.(); return nameStory(...x) }
  const now = useRef({ title, description })
  now.current = { title: title.trim(), description: description.trim() }
  // What was written before the recording has gone with it.
  const kept = useRef({ title: first.trim(), description: more.trim() })
  const keep = async (said: SaidForStory[] = []) => {
    const { title, description } = now.current
    const before = kept.current
    const fresh = { title: title === before.title ? '' : title, description: description === before.description ? '' : description }
    if (!fresh.title && !fresh.description && !said.length) return
    kept.current = { title, description }
    try { await name(id, fresh.title, fresh.description, said) } catch (e) { kept.current = before; throw e }
  }
  const finish = () => { const said = saidForStory(); settleDictated(); return keep(said) }
  const last = useRef(finish)
  last.current = finish
  useEffect(() => {
    if (save) save.current = () => last.current()
    return () => { last.current().catch(() => {}) }
  }, [])
  useEffect(() => {
    const timer = setTimeout(() => { keep().catch(() => {}) }, 1000)
    return () => clearTimeout(timer)
  }, [title, description])
  return (
    <Form onSubmit={() => run(async () => { await finish(); onDone() })}>
      <label>{t.tell.name}<input name="title" maxLength={200} value={title} placeholder={t.tell.nameExample} onChange={(e) => setTitle(e.target.value)} /></label>
      <DictateButton t={t} place="title" home="memory:new:title" accept={(w, said) => name(id, (w ?? now.current.title).slice(0, 200), '', said)} compact hasText={Boolean(title.trim())} onText={(w, m) => setTitle((prev) => applyDictated(prev, w, m).slice(0, 200))} />
      <label>{t.memories.aboutStory}<textarea name="description" maxLength={5000} rows={3} value={description} placeholder={t.memories.aboutStoryPlaceholder} onChange={(e) => setDescription(e.target.value)} /></label>
      <DictateButton t={t} place="description" home="memory:new:description" accept={(w, said) => name(id, '', (w ?? now.current.description).slice(0, 5000), said)} hasText={Boolean(description.trim())} onText={(w, m) => setDescription((prev) => applyDictated(prev, w, m).slice(0, 5000))} />
      <p className="hint after" style={{ marginBottom: '1rem' }}>{t.tell.nameHint}</p>
      <Problem>{error}</Problem>
      <div className="big">
        <button className="main" disabled={busy || Boolean(make && !title.trim() && !description.trim())}>{button}</button>
      </div>
    </Form>
  )
}

/** `answer.branch`: the answer stays where the question is and also begins a story of its own. `link`: the story from which the person has come to tell a new one. */
export function Tell({ t, user, onUser, kind, answer, link, onDone }: { t: Text; user: User; onUser: (u: User) => void; kind: Kind; link?: string; answer?: { memory?: string; branch?: boolean; aboutTitle?: string; question: { id: string; text: string; voice?: { duration_ms: number } | null } | null; from?: { id: string; name: string; ai: boolean }; shared: boolean }; onDone: (memory?: string) => void }) {
  const [finished, setFinished] = useState<string | null>(null)
  const [title, setTitle] = useState('')
  const [description, setDescription] = useState('')
  const { recording, paused, problem, start, stop, pause, ...voice } = useVoice(t, user, kind, setFinished)
  const naming = useRef<(() => Promise<unknown>) | null>(null)
  const { arrived, problem: sending } = useStories()
  const memory = finished ? arrived[finished] : undefined
  const [helper] = useAssistant(answer?.memory ? undefined : memory?.id)
  const [offered, setOffered] = useState<boolean | null>(null)
  const e = t.memories.entry
  const own = !answer || answer.branch
  const [near, setNear] = useState<Memory | null>(null)
  useEffect(() => { if (link) api<{ memory: Memory }>('GET', `/memories/${link}`).then((r) => setNear(r.memory), () => {}) }, [link])
  const leave = () => onDone(answer?.branch || link ? memory?.id ?? answer?.memory ?? link : helper?.allowed ? memory?.id : undefined)

  const questionCard = answer?.question ? (
    <section className="page-block pastel pastel-coral reply-card">
      <div className="entry-head">
        <span className="entry-tag">{answer.from ? e.askedYou : e.wantedToTell}</span>
        <span className="entry-pill">{answer.question.voice ? e.askedByVoice : e.writtenAsText}</span>
      </div>
      {answer.from && (
        <p className="q-who">
          <b>{answer.from.name}</b>{answer.from.ai && ` (${t.ai.ai})`} {t.people.asks}
          {answer.aboutTitle && <> {t.people.about} «{answer.aboutTitle}»</>}:
        </p>
      )}
      <p className="reply-question">{answer.question.text || t.people.spoken}</p>
      {answer.question.voice && !recording && (
        <>
          {answer.question.text && <p className="q-voice-hint">{e.transcribedBy}</p>}
          <AskVoice t={t} ask={answer.question.id} ms={answer.question.voice.duration_ms} big />
        </>
      )}
    </section>
  ) : null

  if (finished) {
    const here = Boolean(memory)
    return (
      <section className="card tell-card">
        <h1>{t.tell.thanks}</h1>
        <div className="page-blocks">
          <section className="page-block pastel pastel-mint">
            <Problem>{problem}</Problem>
            <p role="status" className={here ? 'good' : ''} style={{ marginBottom: 0 }}>{here ? (answer?.shared || offered ? t.people.savedShared : t.tell.saved) : sending ? delayed(t, sending) : t.tell.sending}</p>
            {answer?.memory && !own && <div className="big" style={{ marginTop: '1rem' }}><button className="main" onClick={() => onDone(answer.memory)}>{t.assistant.toStory}</button></div>}
          </section>
          {(own || !answer?.memory) && (
            <>
              {memory && answer?.from && !own && offered === null && <OfferToShare t={t} memory={memory.id} person={answer.from} onAnswer={setOffered} />}
              {memory && (own || !answer?.from || offered !== null) && helper?.available && !helper.asked_before && <Invite t={t} memory={memory.id} onAnswer={async (s) => { if (s.allowed) { await naming.current?.(); onDone(memory.id) } }} />}
              <section className="page-block pastel pastel-cream">
                <NameStory t={t} id={finished} title={title} description={description} save={naming} button={t.tell.done} onDone={leave} />
              </section>
            </>
          )}
        </div>
      </section>
    )
  }

  if (recording) {
    return (
      <section className="card tell-card">
        <div className="page-blocks">
          {questionCard}
          <section className="page-block pastel pastel-mint">
            {title.trim() && <h2>{title.trim()}</h2>}
            <Live t={t} recording={recording} paused={paused} kind={kind} />
            <Problem>{problem || voice.error}</Problem>
            <div className="big">
              <button className="main" disabled={voice.busy} onClick={stop}>{t.tell.finish}</button>
              <button className="quiet" onClick={pause}>{paused ? t.tell.resume : t.tell.pause}</button>
            </div>
          </section>
        </div>
      </section>
    )
  }

  return (
    <section className="card tell-card">
      <h1>{answer?.branch ? t.branches.answerNew : link ? t.branches.newTitle : answer?.question ? (kind === 'video' ? t.people.onVideo : t.assistant.answer) : answer?.memory ? t.assistant.more : kind === 'video' ? t.tell.video : t.tell.audio}</h1>

      <div className="page-blocks">
        {questionCard}

        {near && <section className="page-block pastel pastel-lavender"><p style={{ marginBottom: 0 }}>{t.branches.willLink} <b>«{near.title || t.memories.untitled}»</b>.</p></section>}
        {own && (
          <section className="page-block pastel pastel-cream">
            <label>{t.tell.name}<input name="title" maxLength={200} value={title} placeholder={t.tell.nameExample} onChange={(e) => setTitle(e.target.value)} /></label>
            <DictateButton t={t} place="title" home="memory:new:title" compact hasText={Boolean(title.trim())} onText={(w, m) => setTitle((prev) => applyDictated(prev, w, m).slice(0, 200))} />
            <label>{t.memories.aboutStory}<textarea name="description" maxLength={5000} rows={3} value={description} placeholder={t.memories.aboutStoryPlaceholder} onChange={(e) => setDescription(e.target.value)} /></label>
            <DictateButton t={t} place="description" home="memory:new:description" hasText={Boolean(description.trim())} onText={(w, m) => setDescription((prev) => applyDictated(prev, w, m).slice(0, 5000))} />
            <p className="hint after" style={{ marginBottom: 0 }}>{t.tell.nameHint}</p>
          </section>
        )}

        {!answer?.memory && (
          <section className="page-block pastel pastel-sky tell-lang">
            <SpeechChoice t={t} user={user} onUser={onUser} />
          </section>
        )}

        <section className="page-block pastel pastel-mint">
          <div className="reply-notes">
            <p>{t.tell.lead}</p>
            {answer?.branch ? <p>{t.branches.bothPlaces}</p> : answer?.shared && <p className="hint after">{t.people.addsToShared}</p>}
            <p className="hint after">{t.tell.together}</p>
          </div>
          <SpaceLeft t={t} />
          <Problem>{problem || voice.error}</Problem>
          <div className="big">
            <button
              className="speak-go"
              disabled={voice.busy}
              onClick={() => {
                const said = own ? saidForStory() : []
                settleDictated()
                start({
                  memory: answer?.memory,
                  question: answer?.question?.id ?? null,
                  ...(answer?.branch ? { branch: crypto.randomUUID() } : {}),
                  ...(link ? { link } : {}),
                  ...(!own ? {} : { title: title.trim() || undefined, description: description.trim() || undefined, said }),
                })
              }}
            >
              {t.tell.start}
            </button>
            <button className="link" onClick={() => onDone(answer?.memory ?? link)}>{t.tell.back}</button>
          </div>
        </section>
      </div>
    </section>
  )
}

/** An addition to the story. The questions of the assistant are only in a conversation with it. */
export function Answer({ t, user, onUser, memory, onDone }: { t: Text; user: User; onUser: (u: User) => void; memory: string; onDone: (memory?: string) => void }) {
  const [state, setState] = useState<{ question: null; shared: boolean } | null>(null)
  useEffect(() => {
    api<{ memory: Memory }>('GET', `/memories/${memory}`)
      .then((m) => setState({ question: null, shared: Boolean(m.memory.access?.people) }), () => setState({ question: null, shared: false }))
  }, [memory])
  return !state ? null : <Tell t={t} user={user} onUser={onUser} kind="audio" answer={{ memory, ...state }} onDone={onDone} />
}
