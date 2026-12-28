import type { Response } from 'express'
import { MongoServerError } from 'mongodb'
import { z } from 'zod'
import { hmac, newCode, newId, newToken, sameHash, sha256 } from './crypto.ts'
import { CATEGORIES, LANGUAGES, type Session, type User } from './db.ts'
import { record, userChain } from './events.ts'
import { ApiError, CONFIRMATION_MS, limit, sessionCookie, type Route, type Services } from './http.ts'
import { codeLetter } from './mail.ts'

const MINUTE = 60_000
const CODE_MS = 10 * MINUTE
const SESSION_MS = 30 * 24 * 60 * MINUTE
const MAX_ATTEMPTS = 5
const BASE_QUOTA = 10 * 1024 ** 3

const email = z.string().trim().toLowerCase().max(200).pipe(z.email())
const code = z.string().trim().regex(/^\d{6}$/)
const language = z.enum(LANGUAGES)

const showUser = (u: User) => ({
  id: u._id,
  email: u.email,
  name: u.name,
  display_name: u.display_name,
  language: u.language,
  identity_status: u.identity_status,
  archive_preferences: u.archive_preferences,
  governance_preferences: u.governance_preferences,
  quota_bytes: u.quota_bytes,
  used_bytes: u.used_bytes,
  version: u.version,
  created_at: u.created_at,
})

function deviceName(agent = '') {
  const browser = /Edg\//.test(agent) ? 'Edge' : /Firefox\//.test(agent) ? 'Firefox' : /Chrome\//.test(agent) ? 'Chrome' : /Safari\//.test(agent) ? 'Safari' : null
  const system = /Android/.test(agent) ? 'Android' : /iPhone|iPad/.test(agent) ? 'iOS' : /Windows/.test(agent) ? 'Windows' : /Mac OS/.test(agent) ? 'macOS' : /Linux/.test(agent) ? 'Linux' : null
  return [browser, system].filter(Boolean).join(', ') || 'unknown'
}

function setCookie(s: Services, res: Response, token: string, maxAge: number) {
  res.cookie(sessionCookie(s.config), token, { httpOnly: true, secure: s.config.production, sameSite: 'lax', path: '/', maxAge })
}

/** Checks a code and uses it up. Wrong, expired, and exhausted codes are indistinguishable. */
async function useCode(s: Services, address: string, value: string) {
  const wrong = new ApiError('wrong_code', 'The code is wrong or has expired.')
  const saved = await s.db.codes.findOneAndUpdate(
    { email: address, attempts: { $lt: MAX_ATTEMPTS }, expires_at: { $gt: s.now() } },
    { $inc: { attempts: 1 } },
  )
  if (!saved || !sameHash(saved.code_hash, hmac(s.config.secret, `${address}:${value}`))) throw wrong
  const { deletedCount } = await s.db.codes.deleteOne({ _id: saved._id })
  if (deletedCount !== 1) throw wrong
}

async function findOrCreateUser(s: Services, address: string, lang: User['language']) {
  const existing = await s.db.users.findOne({ email: address })
  if (existing) return { user: existing, isNew: false }
  const at = s.now()
  const user: User = {
    _id: newId(at.getTime()),
    email: address,
    name: null,
    display_name: '',
    language: lang,
    role: 'participant',
    identity_status: 'email',
    death_status: 'ALIVE',
    archive_preferences: { default_access: 'private', external_ai: false },
    governance_preferences: { mode: 'participant', categories: ['important'], email: 'off' },
    quota_bytes: BASE_QUOTA,
    used_bytes: 0,
    version: 1,
    created_at: at,
  }
  try {
    await s.db.transaction(async (tx) => {
      await s.db.users.insertOne(user, { session: tx })
      await record(s.db, tx, { chain: userChain(user._id), type: 'UserJoined', actor: { kind: 'user', id: user._id }, subject: { kind: 'user', id: user._id }, at })
    })
    return { user, isNew: true }
  } catch (error) {
    // The same person signed in on two devices at the same moment.
    const other = error instanceof MongoServerError && error.code === 11000 && (await s.db.users.findOne({ email: address }))
    if (!other) throw error
    return { user: other, isNew: false }
  }
}

const profileChange = z
  .strictObject({
    display_name: z.string().trim().min(1).max(80),
    name: z.string().trim().max(120).nullable().transform((v) => v || null),
    language,
    archive_preferences: z.strictObject({ default_access: z.literal('private'), external_ai: z.boolean() }),
    governance_preferences: z.strictObject({
      mode: z.enum(['observer', 'participant', 'active']),
      categories: z.array(z.enum(CATEGORIES)).transform((v) => [...new Set(v)]),
      email: z.enum(['off', 'important', 'weekly']),
    }),
  })
  .partial()

export const routes: Route[] = [
  {
    method: 'post', path: '/auth/code', who: 'anyone',
    async run(s) {
      const body = z.object({ email, language }).parse(s.req.body)
      await limit(s, 'code-address', s.req.ip ?? '', 30, 60 * MINUTE)
      await limit(s, 'code-minute', body.email, 2, MINUTE)
      await limit(s, 'code-hour', body.email, 6, 60 * MINUTE)
      const value = newCode()
      await s.db.codes.updateOne(
        { email: body.email },
        {
          $set: { code_hash: hmac(s.config.secret, `${body.email}:${value}`), attempts: 0, expires_at: new Date(s.now().getTime() + CODE_MS) },
          $setOnInsert: { _id: newId() },
        },
        { upsert: true },
      )
      try {
        await s.mailer({ to: body.email, ...codeLetter(body.language, value) })
      } catch (error) {
        console.error('Sign-in letter was not sent:', error instanceof Error ? error.message : 'unknown error')
        throw new ApiError('letter_not_sent', 'The letter could not be sent. Please try again later.')
      }
    },
  },
  {
    method: 'post', path: '/auth/verify', who: 'anyone',
    async run(s) {
      const body = z.object({ email, code, language }).parse(s.req.body)
      await limit(s, 'verify-address', s.req.ip ?? '', 60, 60 * MINUTE)
      await useCode(s, body.email, body.code)
      const { user, isNew } = await findOrCreateUser(s, body.email, body.language)
      const token = newToken()
      const at = s.now()
      const session: Session = {
        _id: newId(at.getTime()),
        token_hash: sha256(token),
        user_id: user._id,
        device: deviceName(s.req.headers['user-agent']),
        confirmed_at: at,
        created_at: at,
        expires_at: new Date(at.getTime() + SESSION_MS),
      }
      await s.db.transaction(async (tx) => {
        await s.db.sessions.insertOne(session, { session: tx })
        await record(s.db, tx, { chain: userChain(user._id), type: 'SignedIn', actor: { kind: 'user', id: user._id }, subject: { kind: 'session', id: session._id }, data: { device: session.device }, at })
      })
      setCookie(s, s.res, token, SESSION_MS)
      return { user: showUser(user), is_new: isNew }
    },
  },
  {
    method: 'post', path: '/auth/confirm', who: 'member',
    async run(s) {
      const body = z.object({ code }).parse(s.req.body)
      await useCode(s, s.auth.user.email, body.code)
      const at = s.now()
      await s.db.sessions.updateOne({ _id: s.auth.session._id }, { $set: { confirmed_at: at } })
      return { confirmed_until: new Date(at.getTime() + CONFIRMATION_MS) }
    },
  },
  {
    method: 'get', path: '/auth/sessions', who: 'member',
    async run(s) {
      const list = await s.db.sessions.find({ user_id: s.auth.user._id, expires_at: { $gt: s.now() } }).sort({ created_at: -1 }).toArray()
      return { items: list.map((x) => ({ id: x._id, device: x.device, created_at: x.created_at, expires_at: x.expires_at, current: x._id === s.auth.session._id })) }
    },
  },
  {
    method: 'delete', path: '/auth/sessions/:id', who: 'member',
    async run(s) {
      const id = s.req.params.id === 'current' ? s.auth.session._id : String(s.req.params.id)
      await s.db.transaction(async (tx) => {
        const { deletedCount } = await s.db.sessions.deleteOne({ _id: id, user_id: s.auth.user._id }, { session: tx })
        if (!deletedCount) throw new ApiError('not_found', 'Not found.')
        await record(s.db, tx, { chain: userChain(s.auth.user._id), type: 'SignedOut', actor: { kind: 'user', id: s.auth.user._id }, subject: { kind: 'session', id }, at: s.now() })
      })
      if (id === s.auth.session._id) setCookie(s, s.res, '', 0)
    },
  },
  {
    method: 'get', path: '/me', who: 'member',
    async run(s) {
      return { user: showUser(s.auth.user), confirmed_until: new Date(s.auth.session.confirmed_at.getTime() + CONFIRMATION_MS) }
    },
  },
  {
    method: 'patch', path: '/me', who: 'member',
    async run(s) {
      const { version } = z.object({ version: z.number().int() }).parse(s.req.body)
      const { version: _, ...rest } = s.req.body
      const change = profileChange.parse(rest)
      const user = await s.db.transaction(async (tx) => {
        const updated = await s.db.users.findOneAndUpdate(
          { _id: s.auth.user._id, version },
          { $set: change, $inc: { version: 1 } },
          { returnDocument: 'after', session: tx },
        )
        if (!updated) throw new ApiError('version_conflict', 'The profile was changed on another device. Please reload it.')
        await record(s.db, tx, { chain: userChain(updated._id), type: 'ProfileChanged', actor: { kind: 'user', id: updated._id }, subject: { kind: 'user', id: updated._id }, data: { fields: Object.keys(change).sort() }, at: s.now() })
        return updated
      })
      return { user: showUser(user) }
    },
  },
  {
    method: 'get', path: '/me/events', who: 'member',
    async run(s) {
      const q = z.object({ limit: z.coerce.number().int().min(1).max(100).default(20), cursor: z.coerce.number().int().positive().optional() }).parse(s.req.query)
      const list = await s.db.events
        .find({ chain: userChain(s.auth.user._id), ...(q.cursor ? { seq: { $lt: q.cursor } } : {}) })
        .sort({ seq: -1 })
        .limit(q.limit + 1)
        .toArray()
      const items = list.slice(0, q.limit)
      return {
        items: items.map((e) => ({ id: e._id, seq: e.seq, type: e.type, actor: e.actor.kind, data: e.data, at: e.at })),
        next_cursor: list.length > q.limit ? items.at(-1)!.seq : null,
      }
    },
  },
  {
    method: 'delete', path: '/me', who: 'confirmed',
    async run(s) {
      const id = s.auth.user._id
      await s.db.transaction(async (tx) => {
        await s.db.users.deleteOne({ _id: id }, { session: tx })
        await s.db.sessions.deleteMany({ user_id: id }, { session: tx })
        await s.db.codes.deleteMany({ email: s.auth.user.email }, { session: tx })
        await s.db.events.deleteMany({ chain: userChain(id) }, { session: tx })
        await s.db.chains.deleteOne({ _id: userChain(id) }, { session: tx })
      })
      setCookie(s, s.res, '', 0)
    },
  },
]
