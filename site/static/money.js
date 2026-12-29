/**
 * The open calculation behind the page "Where the money goes". Nothing here is a price: these are today's costs, rounded up.
 * The page shows the same numbers in words; test/money.test.mjs keeps the two together.
 */
export const RATES = {
  /** An hour of speech at 64 kbit/s, in gigabytes. */
  gbPerHour: 0.03,
  /** Two independent copies in cold storage, euros for a gigabyte a year. */
  cold: 0.04,
  /** From this reserve, euros for a gigabyte, the interest pays for cold storage. */
  self: 1.5,
  interest: 0.035,
  /** The part of every payment that goes to the person's own reserve. */
  share: 0.25,
  /** One free archive of 1 GB, euros a year, with backups and its part of the servers. */
  free: 2,
}
// Money is counted in cents, so that 0.1 + 0.2 does not come out as 0.30000000000000004.
const cents = (x) => Math.round(x * 100) / 100

/** `once`: everything is paid one time in advance; otherwise every month for `years`. */
export function plan({ hours, once, amount, years, family = 0, others = 0 }) {
  const gb = Math.round(hours * RATES.gbPerHour * 1000) / 1000
  const payments = once ? 1 : 12 * years
  const paid = amount * payments
  const threshold = cents(gb * RATES.self)
  const share = cents(paid * RATES.share)
  // Paid in advance: first the archive becomes self-sustaining, and only then the rest goes to the work.
  const reserve = once ? Math.min(paid, Math.max(share, threshold)) : share
  return {
    gb, payments, paid, threshold, reserve,
    byShare: reserve === share,
    work: cents(paid - reserve),
    horizon: reserve / (gb * RATES.cold),
    selfSustaining: reserve >= threshold,
    left: Math.max(0, cents(threshold - reserve)),
    familyHours: Math.floor(cents(family * payments) / RATES.self / RATES.gbPerHour),
    people: Math.floor((others * (once ? 1 : 12)) / RATES.free),
  }
}
