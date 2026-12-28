import type { Config } from './config.ts'
import type { Language } from './db.ts'

export type Mail = { to: string; subject: string; text: string }
export type Mailer = (mail: Mail) => Promise<void>

export function resendMailer(key: string, from: string): Mailer {
  return async ({ to, subject, text }) => {
    const reply = await fetch('https://api.resend.com/emails', {
      method: 'POST',
      headers: { Authorization: `Bearer ${key}`, 'Content-Type': 'application/json' },
      body: JSON.stringify({ from, to: [to], subject, text }),
      signal: AbortSignal.timeout(10_000),
    })
    if (!reply.ok) throw new Error(`Resend answered ${reply.status}`)
  }
}

/** Used only on a developer's computer: the letter is printed instead of being sent. */
export const consoleMailer: Mailer = async ({ to, subject, text }) => {
  console.log(`\n--- letter to ${to}: ${subject}\n${text}\n---\n`)
}

export const chooseMailer = (c: Config) => (c.resendKey ? resendMailer(c.resendKey, c.mailFrom) : consoleMailer)

export function codeLetter(language: Language, code: string): Omit<Mail, 'to'> {
  return language === 'ru'
    ? {
        subject: `${code} — ваш код для Vestigia`,
        text: `Ваш код: ${code}\n\nОн действует 10 минут. Никому его не сообщайте: мы никогда не спрашиваем код по телефону или в письме.\n\nЕсли вы не запрашивали код, просто удалите это письмо.`,
      }
    : {
        subject: `${code} is your Vestigia code`,
        text: `Your code: ${code}\n\nIt is valid for 10 minutes. Do not share it with anyone: we never ask for it by phone or email.\n\nIf you did not request a code, simply delete this email.`,
      }
}
