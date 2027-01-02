import { useEffect, useMemo, useRef, useState, type ReactNode } from 'react'
import { flushSync } from 'react-dom'
import type { Memory } from './api.ts'
import { useAwake } from './awake.ts'
import { voiceFor } from './talk.tsx'
import { clock } from './tell.tsx'
import type { Text } from './text.ts'
import { Deck, Icon, PLAY_EVENT, soundOf } from './voice.tsx'

type Step = { key: string; kind: 'story' | 'addition' | 'question' | 'answer'; who: string | null; /** What is asked. */ text: string; /** A question that was only written has no sound. */ src: string | null; ms: number | null; file: Memory['media'][number] | null }

/** The whole story in the order in which it grew: what was told, then each question and the answer to it. */
export function stepsOf(media: Memory['media'], speakerOf: (f: Memory['media'][number]) => { who: string | null; text: string }): Step[] {
  return media.filter((f) => f.kind === 'audio').flatMap((f, i) => {
    const asked = f.question || f.question_voice ? speakerOf(f) : null
    return [
      ...(asked ? [{ key: `${f.id}-question`, kind: 'question' as const, who: asked.who, text: asked.text, src: f.question_voice ? `/api/v1/asks/${f.question_voice}/voice` : null, ms: null, file: null }] : []),
      { key: f.id, kind: asked ? 'answer' as const : i ? 'addition' as const : 'story' as const, who: null, text: '', src: null, ms: f.listening?.duration_ms ?? f.duration_ms, file: f },
    ]
  })
}

/** Time to read a question that nobody can say aloud. */
const readingMs = (text: string) => Math.min(20_000, 2500 + text.length * 70)

/**
 * One button for the whole story: the recordings follow one another without another touch. The same player serves them all,
 * because phones let a page go on playing only in the player that the person has started.
 */
export function PlayAll({ t, memory, language, steps, onKnown, after }: { t: Text; memory: string; language: string; steps: Step[]; onKnown?: () => void; /** Shown when everything has been heard. */ after?: ReactNode }) {
  const [now, setNow] = useState<number | null>(null)
  const [silent, setSilent] = useState(false)
  const box = useRef<HTMLElement>(null)
  const e = t.playAll
  const on = now !== null && now < steps.length
  const step = on ? steps[now] : null
  useAwake(on)
  const total = useMemo(() => steps.reduce((sum, s) => sum + (s.ms ?? 0), 0), [steps])
  const sound = (s: Step) => (s.file ? soundOf(memory, s.file) : s.src ? { src: s.src, ms: s.ms, quiet: [], original: null } : null)
  const next = () => setNow((n) => (n === null ? null : n + 1))
  // The player keeps the last sound while a written question is being read.
  const last = useRef<NonNullable<ReturnType<typeof sound>> | null>(null)
  const [broken, setBroken] = useState<string[]>([])
  const own = step && sound(step)
  if (own) last.current = own
  const playing = last.current ?? steps.map(sound).find(Boolean)!
  const written = Boolean(step && !own)

  useEffect(() => {
    if (!step || own || silent) return
    const words = step.who ? `${step.who} ${t.people.asks}: ${step.text}` : step.text
    const voice = voiceFor(language)
    const player = box.current?.querySelector('audio')
    dispatchEvent(new CustomEvent(PLAY_EVENT, { detail: null }))
    let over = false
    let timer: ReturnType<typeof setTimeout>
    const go = (after: number) => { clearTimeout(timer); timer = setTimeout(() => { if (!over) { over = true; next() } }, after) }
    // Without a voice on the device the question stands here long enough to be read.
    go(readingMs(words))
    if (voice) {
      const said = new SpeechSynthesisUtterance(words)
      said.voice = voice
      said.lang = voice.lang
      said.rate = 0.9
      // Some devices promise to speak and stay silent; one that speaks may take longer than reading does.
      said.onstart = () => go(60_000)
      said.onend = () => { if (!over) go(500) }
      speechSynthesis.cancel()
      speechSynthesis.speak(said)
    }
    // The person has started something else on the page.
    const other = (event: Event) => { const from = (event as CustomEvent).detail; if (from && from !== player) { setSilent(true) } }
    addEventListener(PLAY_EVENT, other)
    return () => { over = true; clearTimeout(timer); removeEventListener(PLAY_EVENT, other); if (voice) speechSynthesis.cancel() }
  }, [now, silent, language])

  const begin = () => {
    last.current = null
    setSilent(false)
    setBroken([])
    flushSync(() => setNow(0))
    const player = box.current?.querySelector('audio')
    // Phones remember that the person has started this very player, and that they let the page speak.
    player?.play().then(() => { if (!sound(steps[0]!)) player.pause() }, () => {})
  }
  const end = () => { box.current?.querySelector('audio')?.pause(); setNow(null) }

  if (steps.length < 2) return null
  if (!step) {
    return (
      <section className="page-block pastel pastel-lavender play-all">
        <h2>{e.title}</h2>
        <p className="play-all-lead" role="status">{now === null ? <>{e.lead}{total > 0 && <> {e.lasts} <b>{clock(total)}</b>.</>}</> : e.done}</p>
        <button type="button" className="deck-key play" onClick={begin}><Icon kind="play" />{now === null ? e.play : e.again}</button>
        {now !== null && after}
      </section>
    )
  }
  const useOriginal = playing.original && broken.includes(playing.src)
  return (
    <section ref={box} className="page-block pastel pastel-lavender play-all">
      <div role="status">
        <p className="sub-kicker">{e.part} {now! + 1} {e.of} {steps.length}</p>
        <h2>{e.kinds[step.kind]}{step.who && ` · ${step.who}`}</h2>
        {step.text && <p className="q-text">{step.text}</p>}
      </div>
      <div hidden={written}>
        <Deck t={t} src={useOriginal ? playing.original! : playing.src} ms={playing.ms} quiet={useOriginal ? [] : playing.quiet} skipPauses={soundOf.skips()} chained={!written}
          onPlay={() => { if (step.file) onKnown?.() }}
          onEnded={() => { if (!written) next() }}
          onError={() => { if (written) return; if (playing.original && !useOriginal) setBroken([...broken, playing.src]); else next() }} />
      </div>
      <p className="row">
        {written && <button type="button" className="deck-key play" onClick={() => setSilent(!silent)}><Icon kind={silent ? 'play' : 'pause'} />{silent ? t.listening.play : t.listening.pause}</button>}
        {now! > 0 && <button type="button" className="quiet" onClick={() => { setSilent(false); setNow(now! - 1) }}>{e.back}</button>}
        {now! < steps.length - 1 && <button type="button" className="quiet" onClick={() => { setSilent(false); next() }}>{e.next}</button>}
        <button type="button" className="link" onClick={end}>{e.stop}</button>
      </p>
    </section>
  )
}
