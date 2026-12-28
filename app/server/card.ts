import { randomBytes, randomInt } from 'node:crypto'

/** The last digit follows from the others (the Luhn rule), as on bank cards, so most slips of the pen are noticed. */
function checkDigit(digits: string) {
  let sum = 0
  for (let i = 0; i < digits.length; i++) {
    const n = Number(digits[digits.length - 1 - i]) * (i % 2 === 0 ? 2 : 1)
    sum += n > 9 ? n - 9 : n
  }
  return String((10 - (sum % 10)) % 10)
}

/**
 * `token` is in the QR code and cannot be guessed at all.
 * `number` is for people who copy the card by hand. It is as short as it can be while attempts are strictly limited.
 */
export function newCard() {
  const digits = Array.from({ length: 11 }, () => randomInt(10)).join('')
  return { token: randomBytes(16).toString('base64url'), number: digits + checkDigit(digits) }
}
export type CardSecrets = ReturnType<typeof newCard>

export const isCardNumber = (v: string) => /^\d{12}$/.test(v) && checkDigit(v.slice(0, 11)) === v[11]

/** Capital letters, accents, hyphens, and "ё" typed as "е" make no difference. */
const words = (v: string) => v.normalize('NFKD').replace(/\p{Mn}/gu, '').toLowerCase().split(/[^\p{L}\p{N}\p{M}]+/u).filter(Boolean)

/**
 * People may type a part of their name ("Maria" for "Maria Petrova") or more than they once wrote ("Maria Petrova" for "Maria").
 * A list of different names does not fit, so one attempt cannot try many of them.
 */
export function sameName(typed: string, own: string) {
  const a = words(typed), b = words(own)
  if (!a.length || !b.length) return false
  return a.every((w) => b.includes(w)) || b.every((w, i) => a[i] === w)
}

/** A secret name has to be right as a whole, but spaces, hyphens, and capital letters do not matter. */
export const plain = (v: string) => words(v).join('')
