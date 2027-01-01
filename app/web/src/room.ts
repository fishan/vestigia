import type { Text } from './text.ts'

/** An hour of a voice at 64 kbit/s, as recorder.ts asks for. */
export const HOUR = (64_000 / 8) * 3600
/** How much can still be told. Hours say more than gigabytes. Rounded down, so that nobody is promised too much. */
export function timeLeft(t: Pick<Text, 'space'>, bytes: number) {
  const hours = Math.max(0, bytes) / HOUR, long = hours >= 2
  const n = Math.floor(long ? hours : hours * 60)
  return `${n} ${(long ? t.space.hours : t.space.minutes)[new Intl.PluralRules(t.space.locale).select(n)]}`
}
