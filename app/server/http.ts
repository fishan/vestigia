import { isIPv6 } from 'node:net'
import express, { type NextFunction, type Request, type Response } from 'express'
import { ZodError } from 'zod'
import type { Config } from './config.ts'
import { hmac, newId, sha256 } from './crypto.ts'
import type { Db, Session, User } from './db.ts'
import type { Mailer } from './mail.ts'
import { mishap } from './mishap.ts'
import type { Providers } from './providers.ts'
import type { Push } from './push.ts'
import type { Storage } from './storage.ts'
import { tally } from './tally.ts'

const STATUS = {
  invalid_request: 400,
  no_contacts: 400,
  secret_known: 400,
  hint_tells: 400,
  no_text: 400,
  photo_kind: 400,
  recording_too_short: 400,
  video_off: 403,
  sign_in_required: 401,
  wrong_code: 401,
  wrong_card: 401,
  wrong_secret: 401,
  confirmation_required: 403,
  staff_only: 403,
  panel_closed: 403,
  account_blocked: 403,
  secret_needed: 403,
  invite_needed: 403,
  no_more_reports: 403,
  wrong_origin: 403,
  not_found: 404,
  version_conflict: 409,
  email_taken: 409,
  last_method: 409,
  card_first: 409,
  alive_first: 409,
  agreement_changed: 409,
  others_speak: 409,
  circle_full: 409,
  too_many_notes: 409,
  too_many_photos: 409,
  too_many_links: 409,
  language_unknown: 409,
  too_early: 409,
  invite_used: 409,
  friend_card_old: 409,
  part_differs: 409,
  parts_missing: 409,
  quota_exceeded: 413,
  photo_size: 413,
  hash_mismatch: 422,
  enough_questions: 429,
  enough_today: 429,
  too_many_requests: 429,
  too_many_secrets: 429,
  letter_not_sent: 502,
  provider_unavailable: 502,
} as const

export class ApiError extends Error {
  code: keyof typeof STATUS
  constructor(code: keyof typeof STATUS, message: string) {
    super(message)
    this.code = code
  }
}

/** What is enough for work that nobody is waiting for in a browser. */
export type Core = { db: Db; storage: Storage; config: Config; now: () => Date }
export type Services = Core & { mailer: Mailer; providers: Providers; push: Push }
export type Guest = Services & { req: Request; res: Response; auth: { user: User; session: Session } | null }
export type Member = Guest & { auth: { user: User; session: Session } }

export const CONFIRMATION_MS = 10 * 60_000
const DAY_MS = 24 * 3_600_000
/** Counted from the last visit. */
export const SESSION_MS = 180 * DAY_MS

export const isConfirmed = (s: Member) => s.now().getTime() - s.auth.session.confirmed_at.getTime() <= CONFIRMATION_MS

/** Every route must say who may call it. There is no default that lets a request through. */
export type Route =
  | { method: 'get' | 'post' | 'put' | 'patch' | 'delete'; path: string; who: 'anyone'; run: (c: Guest) => Promise<unknown> }
  | { method: 'get' | 'post' | 'put' | 'patch' | 'delete'; path: string; who: 'member' | 'confirmed'; /** Also for those whom the operator has blocked: to be told, to take the archive away, and to leave. */ blocked?: true; run: (c: Member) => Promise<unknown> }

export const sessionCookie = (c: Config) => (c.production ? '__Host-session' : 'session')

export function setCookie(s: Pick<Services, 'config'>, res: Response, name: string, value: string, maxAge: number) {
  res.cookie(name, value, { httpOnly: true, secure: s.config.production, sameSite: 'lax', path: '/', maxAge })
}

export function readCookie(req: Request, name: string) {
  for (const part of (req.headers.cookie ?? '').split(';')) {
    const at = part.indexOf('=')
    if (part.slice(0, at).trim() === name) return part.slice(at + 1).trim()
  }
  return null
}

async function whoIs(s: Services, req: Request, res: Response): Promise<Guest['auth']> {
  const token = readCookie(req, sessionCookie(s.config))
  if (!token) return null
  const session = await s.db.sessions.findOne({ token_hash: sha256(token), expires_at: { $gt: s.now() } })
  const user = session && (await s.db.users.findOne({ _id: session.user_id }))
  if (!user) return null
  // A device in regular use stays signed in, so that people rarely have to look for a code.
  const expires = new Date(s.now().getTime() + SESSION_MS)
  if (expires.getTime() - session.expires_at.getTime() > DAY_MS) {
    await s.db.sessions.updateOne({ _id: session._id }, { $set: { expires_at: expires } })
    setCookie(s, res, sessionCookie(s.config), token, SESSION_MS)
  }
  return { user, session }
}

/**
 * Where a request comes from, for counting attempts. One home or one rented server gets a whole block of IPv6 addresses,
 * the first half of the address is theirs, the second half they choose freely. So that half is not counted.
 */
export function addressOf(req: Request) {
  const ip = (req.ip ?? '').replace(/^::ffff:(?=\d+\.)/i, '').replace(/%.*$/, '')
  if (!isIPv6(ip)) return ip
  const [head = '', tail] = ip.toLowerCase().split('::')
  const left = head ? head.split(':') : []
  const right = tail ? tail.split(':') : []
  const groups = tail === undefined ? left : [...left, ...Array(Math.max(0, 8 - left.length - right.length)).fill('0'), ...right]
  return `${groups.slice(0, 4).map((g) => g.padStart(4, '0')).join(':')}::/64`
}

/** Counts attempts in a fixed window. Keys are hashed so that addresses are not stored. */
export async function countAttempt(s: Services, name: string, key: string, windowMs: number) {
  const now = s.now().getTime()
  const start = Math.floor(now / windowMs) * windowMs
  const _id = hmac(s.config.secret, `${name}:${key}:${start}`)
  const entry = await s.db.limits.findOneAndUpdate(
    { _id },
    { $inc: { count: 1 }, $setOnInsert: { expires_at: new Date(start + windowMs) } },
    { upsert: true, returnDocument: 'after' },
  )
  /** `forget` is for places where only mistakes count. The attempt is counted first, so that many at once do not slip through. */
  return { count: entry!.count, forget: () => s.db.limits.updateOne({ _id }, { $inc: { count: -1 } }) }
}

export async function limit(s: Services, name: string, key: string, max: number, windowMs: number) {
  const attempt = await countAttempt(s, name, key, windowMs)
  if (attempt.count > max) {
    await tally(s, `refused:${name}`)
    throw new ApiError('too_many_requests', 'Too many attempts. Please try again later.')
  }
  return attempt
}

export function createApi(services: Services, routes: Route[]) {
  const { config } = services
  const api = express.Router()

  api.use((req, res, next) => {
    res.locals.requestId = newId()
    res.set({ 'Cache-Control': 'no-store', 'X-Content-Type-Options': 'nosniff' })
    const started = performance.now()
    res.on('finish', () => {
      // Only the route template is logged: no addresses, names, or identifiers.
      if (config.production) {
        const path = (req.route as { path?: string } | undefined)?.path ?? 'unknown'
        console.log(JSON.stringify({ id: res.locals.requestId, method: req.method, path, status: res.statusCode, ms: Math.round(performance.now() - started) }))
      }
    })
    if (!['GET', 'HEAD'].includes(req.method) && ![config.origin, config.phoneOrigin ?? config.origin].includes(req.headers.origin ?? '')) {
      throw new ApiError('wrong_origin', 'This request came from another site.')
    }
    next()
  })
  api.use(express.json({ limit: '64kb' }))

  for (const route of routes) {
    api[route.method](route.path, async (req, res) => {
      const auth = await whoIs(services, req, res)
      const context = { ...services, req, res, auth }
      let result: unknown
      if (route.who === 'anyone') {
        result = await route.run(context)
      } else {
        if (!auth) throw new ApiError('sign_in_required', 'Please sign in.')
        if (auth.user.blocked_at && !route.blocked) throw new ApiError('account_blocked', 'This account is blocked. The archive can still be downloaded.')
        if (route.who === 'confirmed' && !isConfirmed({ ...context, auth })) {
          throw new ApiError('confirmation_required', 'Please confirm that it is you.')
        }
        result = await route.run({ ...context, auth })
      }
      if (!res.headersSent) res.json(result ?? { ok: true })
    })
  }

  api.use(() => {
    throw new ApiError('not_found', 'Not found.')
  })

  api.use((error: unknown, _req: Request, res: Response, next: NextFunction) => {
    if (res.headersSent) return next(error)
    let known: ApiError
    if (error instanceof ApiError) known = error
    else if (error instanceof ZodError) known = new ApiError('invalid_request', `Please check: ${[...new Set(error.issues.map((i) => i.path.join('.')))].join(', ')}`)
    else if (error instanceof Error && 'type' in error && String(error.type).startsWith('entity.')) known = new ApiError('invalid_request', 'The request could not be read.')
    else {
      console.error(res.locals.requestId, mishap(error, true))
      res.status(500).json({ error: { code: 'internal', message: 'Something went wrong on our side.', request_id: res.locals.requestId } })
      return
    }
    res.status(STATUS[known.code]).json({ error: { code: known.code, message: known.message, request_id: res.locals.requestId } })
  })
  return api
}
