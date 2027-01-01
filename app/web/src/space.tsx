import { useEffect, useRef, useState } from 'react'
import { api } from './api.ts'
import { HOUR, timeLeft } from './room.ts'
import type { Text } from './text.ts'

const NEARLY_FULL = 0.8
type Space = { used: number; all: number }

const size = (t: Text, bytes: number) => {
  const mb = bytes / 1024 ** 2, gb = mb >= 1000
  return `${new Intl.NumberFormat(t.space.locale, { maximumFractionDigits: gb ? 1 : 0 }).format(gb ? mb / 1024 : Math.ceil(mb))} ${gb ? t.space.gb : t.space.mb}`
}
const gone = (s: Space) => s.all - s.used < HOUR / 60

function useSpace() {
  const [space, setSpace] = useState<Space | null>(null)
  useEffect(() => {
    let here = true
    api<{ user: { used_bytes: number; quota_bytes: number } }>('GET', '/me').then(({ user }) => { if (here) setSpace({ used: user.used_bytes, all: user.quota_bytes }) }, () => {})
    return () => { here = false }
  }, [])
  return space
}

/** In Settings only: a counter in front of everybody would make people save their words. */
export function SpaceSetting({ t }: { t: Text }) {
  const space = useSpace()
  const box = useRef<HTMLElement>(null)
  useEffect(() => {
    if (!space || location.hash !== '#/settings/space') return
    // The blocks above are still loading and would push this one away.
    const timer = setTimeout(() => box.current?.scrollIntoView({ block: 'center' }), 400)
    return () => clearTimeout(timer)
  }, [space])
  if (!space) return null
  const part = space.all ? Math.min(1, space.used / space.all) : 1
  return (
    <section ref={box} className="page-block pastel pastel-mint">
      <h2>{t.space.title}</h2>
      <p>{gone(space) ? t.space.full : <>{t.space.fits} <b>{timeLeft(t, space.all - space.used)}</b> {t.space.ofStories}</>}</p>
      <div className={`space-bar${part >= NEARLY_FULL ? ' nearly' : ''}`} aria-hidden="true"><i style={{ width: `${part * 100}%` }} /></div>
      <p className="hint after">{t.space.used} {size(t, space.used)} {t.space.of} {size(t, space.all)}. {t.space.what}</p>
    </section>
  )
}

/** Before a recording, and only when there is not much space left. */
export function SpaceLeft({ t }: { t: Text }) {
  const space = useSpace()
  if (!space || space.used < space.all * NEARLY_FULL) return null
  return <p className="panel" role="status">{gone(space) ? t.space.fullBefore : <>{t.space.left} <b>{timeLeft(t, space.all - space.used)}</b> {t.space.ofStories}</>} <ToSpace t={t} /></p>
}
export const ToSpace = ({ t }: { t: Text }) => <a className="link" href="#/settings/space">{t.space.title}</a>
