import { useState } from 'react'
import { clock } from './tell.tsx'
import type { Text } from './text.ts'

/** The voice from which a text was written down. The player appears only when somebody wants to listen. */
export function Voice({ t, memory, media }: { t: Text; memory: string; media: { id: string; duration_ms: number | null } }) {
  const [open, setOpen] = useState(false)
  return open ? <audio className="player" controls autoPlay src={`/api/v1/memories/${memory}/media/${media.id}`} /> : (
    <button type="button" className="link voice" onClick={() => setOpen(true)}><span aria-hidden="true">▶</span> {t.talk.listen}{media.duration_ms ? ` · ${clock(media.duration_ms)}` : ''}</button>
  )
}
