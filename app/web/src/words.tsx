import { useState } from 'react'
import { api, type Assistant, type Words } from './api.ts'
import { Form, Problem, useAction } from './parts.tsx'
import { clock } from './tell.tsx'
import type { Text } from './text.ts'
import { Player, type Recording } from './voice.tsx'

/** A long text does not push everything else off the page until somebody begins to read it. */
const FIRST = 600
const REST = 250

type Fix = { version: number; onChange: (s: Assistant) => void }
/** A recording with its text underneath, for those who find it easier to read than to listen. Only the author gets `fix`. */
export function Recorded({ t, memory, file, words, onPlay, fix }: { t: Text; memory: string; file: Recording; words?: Words | null; onPlay?: () => void; fix?: Fix }) {
  const [at, setAt] = useState<{ ms: number } | null>(null)
  const [whole, setWhole] = useState(false)
  const [draft, setDraft] = useState<{ version: number; texts: string[] } | null>(null)
  const { busy, error, run } = useAction(t)
  const said = words?.segments.filter((s) => s.text) ?? []
  // Whole passages only, and never a button for the sake of one more line.
  let length = 0
  const enough = said.findIndex((s) => (length += s.text.length) >= FIRST) + 1 || said.length
  const hidden = !whole && said.slice(enough).reduce((sum, s) => sum + s.text.length, 0) > REST
  const save = () => run(async () => {
    fix!.onChange(await api<Assistant>('PUT', `/memories/${memory}/transcript`, { media_id: file.id, version: draft!.version, texts: draft!.texts }))
    setDraft(null)
  })
  return (
    <>
      {/* After a tap on a moment the player stays in sight. */}
      <div className={at ? 'beside' : undefined}><Player t={t} memory={memory} file={file} onPlay={onPlay} at={at} /></div>
      {words && (
        <div className="words">
          {!said.length ? <p>{t.assistant.noWords}</p> : !words.corrected && <p className="hint after">{t.assistant.wordsHint}</p>}
          {draft ? (
            <Form onSubmit={save}>
              {draft.texts.map((text, i) => (
                <textarea key={i} aria-label={`${t.assistant.passage} ${i + 1}`} maxLength={5000} rows={Math.ceil(text.length / 36) + 1} value={text}
                  onChange={(e) => setDraft({ ...draft, texts: draft.texts.map((x, n) => (n === i ? e.target.value : x)) })} />
              ))}
              <Problem>{error}</Problem>
              <p className="row"><button className="main" disabled={busy}>{t.profile.save}</button><button type="button" className="link" onClick={() => setDraft(null)}>{t.confirm.cancel}</button></p>
            </Form>
          ) : (
            <>
              {(hidden ? said.slice(0, enough) : said).map((s) => (
                <p key={s.start_ms}>{file.kind === 'audio' && said.length > 1 && <button type="button" className="link moment" aria-label={`${t.listening.from} ${clock(s.start_ms)}`} onClick={() => setAt({ ms: s.start_ms })}>▶ {clock(s.start_ms)}</button>}<span>{s.text}</span></p>
              ))}
              {hidden && <p><button type="button" className="quiet" onClick={() => setWhole(true)}>{t.assistant.readOn}</button></p>}
              {fix && words.segments.length > 0 && <button type="button" className="link" onClick={() => setDraft({ version: fix.version, texts: words.segments.map((s) => s.text) })}>{t.assistant.fixWords}</button>}
            </>
          )}
        </div>
      )}
    </>
  )
}
