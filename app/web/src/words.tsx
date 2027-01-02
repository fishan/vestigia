import { useRef, useState, type ReactNode } from 'react'
import { api, type Assistant, type Words } from './api.ts'
import { applyDictated, DictateButton, settleDictated, useSought } from './notes.tsx'
import { Form, Problem, useAction } from './parts.tsx'
import { SaidBy } from './said.tsx'
import { clock } from './tell.tsx'
import type { Text } from './text.ts'
import { Player, type Recording } from './voice.tsx'

type Fix = { version: number; onChange: (s: Assistant) => void }
/**
 * A recording with its text underneath, for those who find it easier to read than to listen. A text can be very long,
 * so it waits behind a large button. Only the author gets `fix`. `onKnown`: the person has begun to listen or to read.
 */
export function Recorded({ t, memory, file, words, onKnown, fix, beside }: { t: Text; memory: string; file: Recording; words?: Words | null; onKnown?: () => void; fix?: Fix; /** Another button in the same row. */ beside?: ReactNode }) {
  const [at, setAt] = useState<{ ms: number } | null>(null)
  const [open, setOpen] = useState(false)
  const [draft, setDraft] = useState<{ version: number; texts: string[] } | null>(null)
  const top = useRef<HTMLDivElement>(null)
  const { busy, error, run } = useAction(t)
  const said = words?.segments.map((s, i) => ({ ...s, i })).filter((s) => s.text) ?? []
  const field = (i: number) => `words.${file.id}.${i}`
  const flip = () => { if (!open) onKnown?.(); else { setDraft(null); setAt(null) } setOpen(!open) }
  // The text has gone, and the person must not be left somewhere far below.
  const close = () => { flip(); requestAnimationFrame(() => top.current?.scrollIntoView({ block: 'center' })) }
  useSought(`words.${file.id}`, () => { setOpen(true); setDraft((cur) => cur ?? { version: fix!.version, texts: words!.segments.map((s) => s.text) }) }, Boolean(fix && words))
  const save = () => run(async () => {
    const next = await api<Assistant>('PUT', `/memories/${memory}/transcript`, { media_id: file.id, version: draft!.version, texts: draft!.texts })
    settleDictated(undefined, (home) => home.includes(`:words.${file.id}.`))
    fix!.onChange(next)
    setDraft(null)
  })
  const readable = Boolean(words && (said.length > 0 || (fix && words.segments.length > 0)))
  return (
    <>
      {/* After a tap on a moment the player stays in sight. */}
      <div className={at ? 'beside' : undefined}><Player t={t} memory={memory} file={file} onPlay={onKnown} at={at} /></div>
      {words && !said.length && !fix && <p>{t.assistant.noWords}</p>}
      {(readable || beside) && (
        <div className="words">
          <div className="side-by-side" ref={top}>
            {readable && <button type="button" className="quiet" aria-expanded={open} onClick={flip}>{open ? t.assistant.hideWords : t.assistant.readWords}</button>}
            {beside}
          </div>
          {open && words && (
            <div className="transcript">
              {!words.corrected && <p className="hint after">{t.assistant.wordsHint}</p>}
              {draft ? (
                <Form onSubmit={save}>
                  {draft.texts.map((text, i) => (
                    <div key={i}>
                      <textarea className="said" aria-label={`${t.assistant.passage} ${i + 1}`} maxLength={5000} rows={Math.ceil(text.length / 30) + 1} value={text}
                        onChange={(e) => setDraft({ ...draft, texts: draft.texts.map((x, n) => (n === i ? e.target.value : x)) })} />
                      <DictateButton t={t} place={`words.${file.id}.${i}.passage`} home={`memory:${memory}:${field(i)}`} hasText={Boolean(text.trim())} disabled={busy} onText={(w, m) => setDraft((cur) => (cur ? { ...cur, texts: cur.texts.map((x, n) => (n === i ? applyDictated(x, w, m).slice(0, 5000) : x)) } : cur))} />
                    </div>
                  ))}
                  <Problem>{error}</Problem>
                  <div className="big"><button className="main" disabled={busy}>{t.profile.save}</button><button type="button" className="link" onClick={() => setDraft(null)}>{t.confirm.cancel}</button></div>
                </Form>
              ) : (
                <>
                  {said.map((s) => (
                    <div key={s.start_ms} className="passage">
                      {file.kind === 'audio' && said.length > 1 && <button type="button" className="link" aria-label={`${t.listening.from} ${clock(s.start_ms)}`} onClick={() => setAt({ ms: s.start_ms })}>▶ {clock(s.start_ms)}</button>}
                      <p className="said">{s.text} <SaidBy t={t} beside={`memory:${memory}`} field={field(s.i)} /></p>
                    </div>
                  ))}
                  {fix && <p><button type="button" className="link" onClick={() => setDraft({ version: fix.version, texts: words.segments.map((s) => s.text) })}>{t.assistant.fixWords}</button></p>}
                  {said.length > 3 && <div className="big"><button type="button" className="quiet" onClick={close}>{t.assistant.hideWords}</button></div>}
                </>
              )}
            </div>
          )}
        </div>
      )}
    </>
  )
}
