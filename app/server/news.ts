import type { ClientSession } from 'mongodb'
import { z } from 'zod'
import { newId, sha256 } from './crypto.ts'
import { waitingFor } from './farewell.ts'
import type { Language, News, Sign } from './db.ts'
import { ApiError, type Core, type Member, type Route, type Services } from './http.ts'
import { mishap } from './mishap.ts'
import { isPushAddress } from './push.ts'

/** What has come from people close to the person. Shown in the application and, if they agreed, on the locked screen. */
const KEPT_MS = 90 * 24 * 3_600_000
const MAX_DEVICES = 20

const FACES: Record<Sign, string> = { heart: '❤️', hug: '🤗', smile: '😊', flowers: '💐', bravo: '👏', thanks: '🙏' }

/** On a locked screen others may read this, so there are no questions and no titles in it. */
const SAY: Record<Language, Record<Exclude<News['kind'], 'notice'> | 'answer' | 'check', string>> = {
  ru: { question: 'новый вопрос для вас', story: 'для вас открыт рассказ', collection: 'для вас открыта коллекция рассказов', circle: 'приглашает вас вспомнить вместе', circle_reply: 'новый голос в совместном воспоминании', circle_question: 'вопрос для вас в совместном воспоминании', answer: 'ответ на ваш вопрос', friend: 'просьба подружиться', friends: 'теперь вы среди близких друг друга', heard: 'ваш рассказ прослушали или прочитали', sign: 'за ваш рассказ', keeper: 'просьба стать хранителем архива', keeper_yes: 'согласие стать хранителем вашего архива', keeper_no: 'не получится быть хранителем вашего архива', keeper_free: 'Место хранителя вашего архива свободно. Загляните в «Архив на будущее».', death: 'Пожалуйста, откройте Vestigia и скажите, что у вас всё хорошо.', alive: 'всё хорошо. Сообщение было ошибкой', death_document: 'нужен другой документ', death_checked: 'документ проверен. Спасибо за вашу заботу', report: 'Пришло сообщение о смерти. Документ можно будет открыть через 30 дней.', check: 'Документ о смерти ждёт вашей проверки.', card: 'Кто-то показал вашу карточку и ждёт входа. Проверьте, вы ли это.' },
  en: { question: 'a new question for you', story: 'a story has been opened to you', collection: 'a collection of stories has been opened to you', circle: 'invites you to remember together', circle_reply: 'a new voice in a shared memory', circle_question: 'a question for you in a shared memory', answer: 'an answer to your question', friend: 'a request to be friends', friends: 'you are now close people here', heard: 'your story has been heard or read', sign: 'for your story', keeper: 'a request to be the keeper of an archive', keeper_yes: 'agrees to be the keeper of your archive', keeper_no: 'cannot be the keeper of your archive', keeper_free: 'The place of the keeper of your archive is free. Please look at “The archive in the future”.', death: 'Please open Vestigia and tell us that you are well.', alive: 'all is well. The message was a mistake', death_document: 'another document is needed', death_checked: 'the document has been checked. Thank you for your care', report: 'A report of a death has come. Its document can be opened after 30 days.', check: 'A document of a death is waiting for you to check it.', card: 'Somebody has shown your card and is waiting to sign in. Please check whether it is you.' },
}

export async function tell(s: Core, tx: ClientSession | undefined, to: string, kind: News['kind'], from: string | null, subject: string | null = null, sign?: Sign) {
  const at = s.now()
  await s.db.news.insertOne({ _id: newId(at.getTime()), to, kind, from, subject, ...(sign ? { sign } : {}), seen: false, expires_at: new Date(at.getTime() + KEPT_MS) }, { session: tx })
}

/** What was taken back is no longer news. */
export const untell = (s: Core, tx: ClientSession | undefined, which: Partial<Pick<News, 'to' | 'kind' | 'from' | 'subject'>>) => s.db.news.deleteMany(which, { session: tx })

/** Called when the change is already saved. Nobody waits for it, and its failures do not matter to the one who wrote. */
export function knock(s: Services, to: string) {
  const work = async () => {
    for (const device of await s.db.devices.find({ user_id: to }).toArray()) {
      // Whoever has signed out here must not get someone else's news.
      const here = await s.db.sessions.countDocuments({ _id: device.session_id, expires_at: { $gt: s.now() } })
      if (!here || (await s.push.knock(device.endpoint).catch(complain)) === 'gone') await s.db.devices.deleteOne({ _id: device._id })
    }
  }
  const complain = (error: unknown) => { console.error('A notification was not sent:', mishap(error)) }
  void work().catch(complain)
}

async function newsOf(s: Member) {
  const { _id: me, language, role } = s.auth.user
  const list = await s.db.news.find({ to: me, seen: false, expires_at: { $gt: s.now() } }).sort({ _id: -1 }).limit(50).toArray()
  // A question about a story leads to that story.
  const asks = await s.db.asks.find({ _id: { $in: list.filter((n) => n.kind === 'question').flatMap((n) => n.subject ?? []) }, to: me }, { projection: { about: 1 } }).toArray()
  const [answers, users, memories, collections, circles] = await Promise.all([
    s.db.asks.distinct('answer', { from: me, answer: { $in: list.flatMap((n) => n.subject ?? []) } }),
    s.db.users.find({ _id: { $in: list.flatMap((n) => n.from ?? []) } }, { projection: { display_name: 1 } }).toArray(),
    s.db.memories.find({ _id: { $in: [...list.map((n) => n.subject), ...asks.map((a) => a.about)].filter((x) => x !== null) }, status: 'saved', $or: [{ owner_id: me }, { 'access.people.id': me }] }, { projection: { title: 1 } }).toArray(),
    s.db.collections.find({ _id: { $in: list.filter((n) => n.kind === 'collection').flatMap((n) => n.subject ?? []) }, people: me }, { projection: { title: 1 } }).toArray(),
    s.db.circles.find({ _id: { $in: list.filter((n) => n.kind.startsWith('circle')).flatMap((n) => n.subject ?? []) }, 'people.id': me }, { projection: { title: 1 } }).toArray(),
  ])
  const items = list.flatMap((n) => {
    const person = users.find((u) => u._id === n.from)
    const about = n.kind === 'question' ? asks.find((a) => a._id === n.subject)?.about : n.subject
    const memory = memories.find((m) => m._id === about)
    const collection = collections.find((c) => c._id === n.subject)
    const circle = n.kind.startsWith('circle') ? circles.find((c) => c._id === n.subject) : undefined
    const what = n.kind === 'story' && answers.includes(n.subject) ? 'answer' : n.kind
    if ((n.from && !person) || (what === 'notice' && !n.said) || ((['story', 'heard', 'sign'].includes(n.kind)) && !memory) || (n.kind === 'collection' && !collection) || (n.kind.startsWith('circle') && !circle) || (n.kind === 'report' && role === 'participant')) return []
    const said = what === 'notice' ? n.said![language] : SAY[language][what]
    return [{ id: n._id, kind: n.kind, who: person?.display_name ?? null, text: person ? `${person.display_name}: ${n.sign ? `${FACES[n.sign]} ` : ''}${said}` : said, memory: memory ? { id: memory._id, title: memory.title } : null, collection: collection ? { id: collection._id, title: collection.title } : null, circle: circle ? { id: circle._id, title: circle.title } : null }]
  })
  const urgent = (kind: News['kind']) => (kind === 'death' ? 0 : kind === 'notice' ? 1 : 2)
  items.sort((a, b) => urgent(a.kind) - urgent(b.kind))
  if (role === 'participant') return { items }
  // It is not marked as seen: it goes away when the person has decided.
  const checks = (await waitingFor(s, me)).map((d) => ({ id: d._id, kind: 'check' as const, who: null, text: SAY[language].check, memory: null, collection: null, circle: null }))
  // Only a question whether the person is alive is more urgent.
  return { items: [...items.filter((n) => n.kind === 'death'), ...checks, ...items.filter((n) => n.kind !== 'death')] }
}

const address = z.object({ endpoint: z.string().max(1000).refine(isPushAddress) })

export const newsRoutes: Route[] = [
  { method: 'get', path: '/news', who: 'member', run: newsOf },
  {
    method: 'post', path: '/news/seen', who: 'member',
    async run(s) {
      const { ids } = z.object({ ids: z.array(z.uuid()).max(50) }).parse(s.req.body)
      await s.db.news.updateMany({ _id: { $in: ids }, to: s.auth.user._id }, { $set: { seen: true } })
      return newsOf(s)
    },
  },
  { method: 'get', path: '/devices', who: 'member', run: async (s) => ({ key: s.push.key }) },
  {
    // This device agrees to be knocked on.
    method: 'put', path: '/devices', who: 'member',
    async run(s) {
      const { endpoint } = address.parse(s.req.body)
      const _id = sha256(endpoint)
      const me = s.auth.user._id
      if ((await s.db.devices.countDocuments({ user_id: me, _id: { $ne: _id } })) >= MAX_DEVICES) throw new ApiError('too_many_requests', 'There are too many devices.')
      await s.db.devices.updateOne({ _id }, { $set: { user_id: me, session_id: s.auth.session._id, endpoint } }, { upsert: true })
    },
  },
  {
    method: 'delete', path: '/devices', who: 'member',
    async run(s) {
      await s.db.devices.deleteMany({ user_id: s.auth.user._id, session_id: s.auth.session._id })
    },
  },
]
