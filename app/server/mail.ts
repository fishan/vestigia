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

/** Somebody has told us that this person is no longer alive. */
export function aliveLetter(language: Language, name: string, address: string): Omit<Mail, 'to'> {
  return language === 'ru'
    ? {
        subject: 'Всё ли у вас хорошо? Vestigia',
        text: `Здравствуйте, ${name}!\n\nХранитель вашего архива сообщил нам, что вас больше нет. Если это ошибка, мы очень рады. Откройте ${address} и нажмите «Я жив(а), всё хорошо»: этого достаточно, и всё останется как было.\n\nПока вы не ответите, никто ничего не узнает из вашего архива и ничего не удалит.\n\nМы никогда не просим в письмах коды, деньги и документы.`,
      }
    : {
        subject: 'Are you well? Vestigia',
        text: `Hello, ${name},\n\nThe keeper of your archive has told us that you are no longer alive. If that is a mistake, we are very glad. Open ${address} and press “I am alive and well”: that is enough, and everything will stay as it was.\n\nUntil you answer, nobody will learn anything from your archive or delete anything in it.\n\nWe never ask for codes, money, or documents in letters.`,
      }
}

/** To those who look after the server, when their panel is opened on a device for the first time. */
export function panelLetter(language: Language, device: string, at: Date, address: string): Omit<Mail, 'to'> {
  const when = new Intl.DateTimeFormat(language, { dateStyle: 'long', timeStyle: 'short', timeZone: 'UTC' }).format(at)
  return language === 'ru'
    ? {
        subject: 'Вход в панель оператора Vestigia с нового устройства',
        text: `С вашим аккаунтом вошли в панель оператора с нового устройства: ${device}, ${when} (UTC).\n\nЕсли это вы, делать ничего не нужно. Если нет, откройте ${address}, в настройках завершите чужой вход и проверьте свои способы входа.`,
      }
    : {
        subject: 'The operator panel of Vestigia was opened on a new device',
        text: `Your account has entered the operator panel on a new device: ${device}, ${when} (UTC).\n\nIf it was you, there is nothing to do. If not, open ${address}, end the unknown session in the settings, and check your ways to sign in.`,
      }
}

export function codeLetter(language: Language, code: string): Omit<Mail, 'to'> {
  return language === 'ru'
    ? {
        subject: `${code} — ваш код для Vestigia`,
        text: `Ваш код: ${code}\n\nОн действует 10 минут. Введите его на том же устройстве и в том же браузере, где вы его попросили. Никому его не сообщайте: мы никогда не спрашиваем код по телефону или в письме.\n\nЕсли вы не запрашивали код, просто удалите это письмо.`,
      }
    : {
        subject: `${code} is your Vestigia code`,
        text: `Your code: ${code}\n\nIt is valid for 10 minutes. Enter it on the same device and in the same browser where you asked for it. Do not share it with anyone: we never ask for it by phone or email.\n\nIf you did not request a code, simply delete this email.`,
      }
}
