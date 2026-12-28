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
