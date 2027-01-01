import { z } from 'zod'
import { hmac, newId } from './crypto.ts'
import type { Feedback, Idea, TesterNote } from './db.ts'
import { ApiError, limit, type Member, type Route } from './http.ts'
import { staff } from './panel.ts'

const HOUR = 3_600_000
const DAY = 24 * HOUR

const isTester = (s: Member) => Boolean(s.auth.user.tester || s.auth.user.role === 'admin')
function mustBeTester(s: Member) {
  if (!isTester(s)) throw new ApiError('staff_only', 'This page is only for testers right now.')
}

/** Strips UUIDs and parameters so a feedback report never leaks which private story or person the tester had open. */
function cleanPlace(raw: string): string {
  const part = raw.trim().replace(/^#?\/?/, '').split('?')[0] ?? ''
  const top = part.split('/')[0] ?? ''
  return /^[a-z-]{1,24}$/.test(top) ? top : 'home'
}

const voteHash = (secret: string, ideaId: string, userId: string) => hmac(secret, `vote:${ideaId}:${userId}`)

const showIdea = (x: Idea, secret?: string, userId?: string) => ({
  id: x._id,
  title: x.title,
  description: x.description,
  status: x.status,
  votes: x.voters.length,
  ...(secret && userId ? { voted: x.voters.includes(voteHash(secret, x._id, userId)) } : {}),
  at: x.at,
})

const showFeedback = (x: Feedback) => ({
  id: x._id, kind: x.kind, text: x.text, place: x.place, device: x.device, status: x.status, at: x.at,
})

const showNotice = (x: TesterNote) => ({ id: x._id, text: x.text, at: x.at })

async function adminBoard(s: Member) {
  const [feedback, ideas, notices] = await Promise.all([
    s.db.feedbacks.find().sort({ _id: -1 }).limit(100).toArray(),
    s.db.ideas.find().sort({ _id: -1 }).limit(100).toArray(),
    s.db.testerNotes.find().sort({ _id: -1 }).limit(20).toArray(),
  ])
  return {
    feedback: feedback.map(showFeedback),
    ideas: ideas.map((x) => showIdea(x)),
    notices: notices.map(showNotice),
    open_count: feedback.filter((f) => f.status === 'new').length,
  }
}

export const feedbackRoutes: Route[] = [
  // ---- General member contact form (from the Home page "Write to us" block; blind & text-only, no emails)
  {
    method: 'post', path: '/contact', who: 'member',
    async run(s) {
      await limit(s, 'contact', s.auth.user._id, 10, DAY)
      const body = z.strictObject({
        text: z.string().trim().min(5).max(2000),
        device: z.enum(['phone', 'desktop']).default('desktop'),
      }).parse(s.req.body)
      const at = s.now()
      const doc: Feedback = {
        _id: newId(at.getTime()),
        kind: 'idea',
        text: body.text,
        place: 'contact',
        device: body.device,
        status: 'new',
        at,
      }
      await s.db.feedbacks.insertOne(doc)
      return { ok: true }
    },
  },
  // ---- Tester routes (anonymous feedback, improvement proposals, developer notices)
  {
    // Blind & anonymous: stores ZERO user_id and ZERO audio (voice dictation transcribes and deletes audio before this).
    method: 'post', path: '/feedback', who: 'member',
    async run(s) {
      mustBeTester(s)
      await limit(s, 'feedback', s.auth.user._id, 20, DAY)
      const body = z.strictObject({
        kind: z.enum(['bug', 'idea']).default('bug'),
        text: z.string().trim().min(5).max(2000),
        place: z.string().max(120).default('home'),
        device: z.enum(['phone', 'desktop']).default('desktop'),
      }).parse(s.req.body)
      const at = s.now()
      const doc: Feedback = {
        _id: newId(at.getTime()),
        kind: body.kind,
        text: body.text,
        place: cleanPlace(body.place),
        device: body.device,
        status: 'new',
        at,
      }
      await s.db.feedbacks.insertOne(doc)
      return { ok: true }
    },
  },
  {
    method: 'get', path: '/ideas', who: 'member',
    async run(s) {
      mustBeTester(s)
      const list = await s.db.ideas.find().sort({ _id: -1 }).limit(100).toArray()
      return { items: list.map((x) => showIdea(x, s.config.secret, s.auth.user._id)) }
    },
  },
  {
    method: 'post', path: '/ideas/:id/vote', who: 'member',
    async run(s) {
      mustBeTester(s)
      await limit(s, 'vote', s.auth.user._id, 60, HOUR)
      const _id = z.uuid().parse(s.req.params.id)
      const existing = await s.db.ideas.findOne({ _id })
      if (!existing) throw new ApiError('not_found', 'Not found.')
      const mark = voteHash(s.config.secret, _id, s.auth.user._id)
      const has = existing.voters.includes(mark)
      const updated = (await s.db.ideas.findOneAndUpdate(
        { _id },
        has ? { $pull: { voters: mark } } : { $addToSet: { voters: mark } },
        { returnDocument: 'after' },
      ))!
      return { idea: showIdea(updated, s.config.secret, s.auth.user._id) }
    },
  },
  {
    method: 'get', path: '/tester/notices', who: 'member',
    async run(s) {
      if (!isTester(s)) return { items: [] }
      const me = s.auth.user._id
      const list = await s.db.testerNotes.find({ dismissed_by: { $ne: me } }).sort({ _id: -1 }).limit(5).toArray()
      return { items: list.map(showNotice) }
    },
  },
  {
    method: 'post', path: '/tester/notices/:id/dismiss', who: 'member',
    async run(s) {
      mustBeTester(s)
      const _id = z.uuid().parse(s.req.params.id)
      await s.db.testerNotes.updateOne({ _id }, { $addToSet: { dismissed_by: s.auth.user._id } })
      return { ok: true }
    },
  },

  // ---- Admin panel routes (blind triage, publishing proposals, messaging testers inside the app)
  staff('get', '/feedback', 'admin', 'look', adminBoard),
  staff('put', '/feedback/:id', 'admin', 'act', async (s) => {
    const _id = z.uuid().parse(s.req.params.id)
    const { status } = z.strictObject({ status: z.enum(['new', 'done', 'promoted']) }).parse(s.req.body)
    const r = await s.db.feedbacks.updateOne({ _id }, { $set: { status } })
    if (!r.matchedCount) throw new ApiError('not_found', 'Not found.')
    return adminBoard(s)
  }),
  staff('delete', '/feedback/:id', 'admin', 'act', async (s) => {
    const _id = z.uuid().parse(s.req.params.id)
    await s.db.feedbacks.deleteOne({ _id })
    return adminBoard(s)
  }),
  staff('post', '/ideas', 'admin', 'act', async (s) => {
    const body = z.strictObject({
      title: z.string().trim().min(3).max(160),
      description: z.string().trim().max(1000).default(''),
      feedback_id: z.uuid().optional(),
    }).parse(s.req.body)
    const at = s.now()
    await s.db.ideas.insertOne({ _id: newId(at.getTime()), title: body.title, description: body.description, status: 'open', voters: [], at })
    if (body.feedback_id) await s.db.feedbacks.updateOne({ _id: body.feedback_id }, { $set: { status: 'promoted' } })
    return adminBoard(s)
  }),
  staff('put', '/ideas/:id', 'admin', 'act', async (s) => {
    const _id = z.uuid().parse(s.req.params.id)
    const body = z.strictObject({
      title: z.string().trim().min(3).max(160).optional(),
      description: z.string().trim().max(1000).optional(),
      status: z.enum(['open', 'working', 'done']).optional(),
    }).parse(s.req.body)
    const r = await s.db.ideas.updateOne({ _id }, { $set: body })
    if (!r.matchedCount) throw new ApiError('not_found', 'Not found.')
    return adminBoard(s)
  }),
  staff('delete', '/ideas/:id', 'admin', 'act', async (s) => {
    const _id = z.uuid().parse(s.req.params.id)
    await s.db.ideas.deleteOne({ _id })
    return adminBoard(s)
  }),
  staff('post', '/tester/notices', 'admin', 'act', async (s) => {
    const { text } = z.strictObject({ text: z.string().trim().min(3).max(1000) }).parse(s.req.body)
    const at = s.now()
    await s.db.testerNotes.insertOne({ _id: newId(at.getTime()), text, at, dismissed_by: [] })
    return adminBoard(s)
  }),
  staff('delete', '/tester/notices/:id', 'admin', 'act', async (s) => {
    const _id = z.uuid().parse(s.req.params.id)
    await s.db.testerNotes.deleteOne({ _id })
    return adminBoard(s)
  }),
]
