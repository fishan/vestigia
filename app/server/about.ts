import { z } from 'zod'
import { record, userChain } from './events.ts'
import type { Core, Route } from './http.ts'
import { newKey, open, openKey, seal } from './vault.ts'

/** What people tell about themselves, line by line: only the lines they have chosen, with a time beside any of them. */
export const ABOUT = ['born', 'parents', 'grew', 'lived', 'family', 'studied', 'worked', 'served', 'languages', 'loves', 'travelled', 'proud', 'dream', 'other'] as const
export type AboutLine = { kind: (typeof ABOUT)[number]; text: string; when: string }

const page = z.strictObject({
  shown: z.boolean(),
  items: z.array(z.strictObject({ kind: z.enum(ABOUT), text: z.string().trim().min(1).max(500), when: z.string().trim().max(60).default('') })).max(60),
})

/** `forOthers`: nothing at all until the person has allowed it. */
export async function aboutOf(s: Core, userId: string, forOthers = false): Promise<AboutLine[]> {
  const about = await s.db.abouts.findOne({ _id: userId, ...(forOthers ? { shown: true } : {}) })
  return about ? (open(openKey(s.config.masterKey, userId, about.wrapped_key), 'about', about.sealed) as AboutLine[]) : []
}

export const aboutRoutes: Route[] = [
  {
    method: 'get', path: '/me/about', who: 'member',
    async run(s) {
      const me = s.auth.user._id
      return { shown: (await s.db.abouts.findOne({ _id: me }))?.shown ?? false, items: await aboutOf(s, me) }
    },
  },
  {
    method: 'put', path: '/me/about', who: 'member',
    async run(s) {
      const { shown, items } = page.parse(s.req.body)
      const me = s.auth.user._id
      const wrapped_key = newKey(s.config.masterKey, me)
      const sealed = seal(openKey(s.config.masterKey, me, wrapped_key), 'about', items)
      await s.db.transaction(async (tx) => {
        await s.db.abouts.replaceOne({ _id: me }, { shown, wrapped_key, sealed, updated_at: s.now() }, { upsert: true, session: tx })
        await record(s.db, tx, { chain: userChain(me), type: 'AboutChanged', actor: { kind: 'user', id: me }, subject: { kind: 'user', id: me }, data: { shown }, at: s.now() })
      })
      return { shown, items }
    },
  },
]
