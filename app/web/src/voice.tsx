import { useState } from 'react'
import { clock } from './tell.tsx'
import type { Text } from './text.ts'

/** The voice from which a text was written down. The player appears only when somebody wants to listen. */
export function Voice({ t, src, ms, label, big = false }: { t: Text; src: string; ms: number | null; label?: string; big?: boolean }) {
  const [open, setOpen] = useState(false)
  return open ? <audio className="player" controls autoPlay src={src} /> : (
    <button type="button" className={big ? 'quiet hear' : 'link voice'} onClick={() => setOpen(true)}><span aria-hidden="true">▶</span> {label ?? t.talk.listen}{ms ? ` · ${clock(ms)}` : ''}</button>
  )
}
export const voiceOf = (memory: string, media: string) => `/api/v1/memories/${memory}/media/${media}`

/** A question asked with the voice can be heard as it was asked. */
export const AskVoice = ({ t, ask, ms = null, big }: { t: Text; ask: string; ms?: number | null; big?: boolean }) => <Voice t={t} src={`/api/v1/asks/${ask}/voice`} ms={ms} label={t.people.hearQuestion} big={big} />
