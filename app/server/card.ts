import { randomInt } from 'node:crypto'

/** The last digit follows from the others (the Luhn rule), as on bank cards, so most slips of the pen are noticed. */
function checkDigit(digits: string) {
  let sum = 0
  for (let i = 0; i < digits.length; i++) {
    const n = Number(digits[digits.length - 1 - i]) * (i % 2 === 0 ? 2 : 1)
    sum += n > 9 ? n - 9 : n
  }
  return String((10 - (sum % 10)) % 10)
}

/** 15 random digits: too many to guess when attempts are limited, few enough to copy by hand. */
export function newCardNumber() {
  const digits = Array.from({ length: 15 }, () => randomInt(10)).join('')
  return digits + checkDigit(digits)
}

export const isCardNumber = (v: string) => /^\d{16}$/.test(v) && checkDigit(v.slice(0, 15)) === v[15]
