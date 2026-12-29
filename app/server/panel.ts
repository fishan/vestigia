import type { ClientSession } from 'mongodb'
import { z } from 'zod'
import { record, STAFF, userChain } from './events.ts'
import { ApiError, limit, type Member, type Route } from './http.ts'
import { panelLetter } from './mail.ts'

/**
 * The door of the operator panel, and the two logs that everything done there goes to. See docs/en/ADMIN.md.
 * The panel is blind: nothing here or in admin.ts can open a key, a recording, or a text.
 */
const MINUTE = 60_000
const HOUR = 60 * MINUTE
/** The person has shown that it is them within this time: to come in, to change anything, and to open a document. */
export const FRESH_MS = 30 * MINUTE
/** Without a request for so long the panel closes. */
export const IDLE_MS = HOUR

export const reason = z.string().trim().min(3).max(300)

/** Writes down what a member of the staff has done: for the staff, and for the person it was done to. */
export async function act(s: Member, tx: ClientSession, type: string, person: string | null, data: Record<string, unknown>) {
  const me = s.auth.user._id
  const event = { type, actor: { kind: 'admin' as const, id: me }, subject: { kind: 'user', id: person ?? me }, data, at: s.now() }
  await record(s.db, tx, { chain: STAFF, ...event })
  await record(s.db, tx, { chain: userChain(person ?? me), ...event })
}

type Kind = 'enter' | 'look' | 'act'
/** Every route of the panel is made here, so none of them can forget to ask who is there. */
export function staff(method: Route['method'], path: string, least: 'moderator' | 'admin', kind: Kind, run: (s: Member) => Promise<unknown>): Route {
  return {
    method, path: `/admin${path}`, who: 'member',
    async run(s) {
      const { user, session } = s.auth
      if (user.role !== 'admin' && user.role !== least) throw new ApiError('staff_only', 'This is only for those who look after the server.')
      await limit(s, 'panel', user._id, 600, HOUR)
      const now = s.now().getTime()
      if (kind !== 'look') {
        await limit(s, 'panel-act', user._id, 120, HOUR)
        if (now - session.confirmed_at.getTime() > FRESH_MS) throw new ApiError('confirmation_required', 'Please confirm that it is you.')
      }
      if (kind !== 'enter') {
        if (!session.panel_at || now - session.panel_at.getTime() > IDLE_MS) throw new ApiError('panel_closed', 'The panel has closed. Please enter again.')
        await s.db.sessions.updateOne({ _id: session._id }, { $set: { panel_at: s.now() } })
      }
      return run(s)
    },
  }
}

/** The first time on a device the person gets a letter, so that a thief cannot come in unnoticed. */
export async function enter(s: Member) {
  const { user, session } = s.auth
  const before = await s.db.transaction(async (tx) => {
    const was = await s.db.sessions.findOneAndUpdate({ _id: session._id }, { $set: { panel_at: s.now() } }, { session: tx })
    await act(s, tx, 'PanelOpened', null, { device: session.device })
    return was?.panel_at
  })
  if (!before && user.email) {
    await s.mailer({ to: user.email, ...panelLetter(user.language, session.device, s.now(), s.config.origin) }).catch((e) => console.error('A letter about the panel was not sent:', e instanceof Error ? e.message : 'unknown error'))
  }
  return { role: user.role }
}
