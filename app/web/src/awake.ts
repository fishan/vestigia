import { useEffect } from 'react'

/** Keeps the screen from going dark while a person speaks: a telephone that falls asleep takes the microphone away. */
export function useAwake(on: boolean) {
  useEffect(() => {
    if (!on) return
    let over = false
    let lock: WakeLockSentinel | undefined
    const stay = () => {
      if (document.visibilityState !== 'visible') return
      navigator.wakeLock?.request('screen').then((l) => { if (over) l.release().catch(() => {}); else lock = l }, () => {})
    }
    stay()
    // The lock is lost whenever the page is left, so it is asked for again on coming back.
    document.addEventListener('visibilitychange', stay)
    return () => { over = true; document.removeEventListener('visibilitychange', stay); lock?.release().catch(() => {}) }
  }, [on])
}
