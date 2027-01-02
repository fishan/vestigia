import type { ClientSession } from 'mongodb'
import { z } from 'zod'
import { newId, newToken, sha256 } from './crypto.ts'
import type { Agent, Memory } from './db.ts'
import { record, userChain } from './events.ts'
import { ApiError, isConfirmed, type Core, type Member, type Route } from './http.ts'
import { openMemory } from './memories.ts'

/**
 * A person's own AI: Claude, ChatGPT, Le Chat, or any other that speaks MCP. It sees only the stories the person has
 * opened to it, reads their text, and may leave questions. It cannot publish, delete, share, or change anything.
 */
const id = z.uuid()
const missing = () => new ApiError('not_found', 'Not found.')

/** Whose service it is. The name an application gives itself proves nothing; the address the person returns to does. */
const OWNERS: [host: RegExp, company: string][] = [
  [/(^|\.)claude\.(ai|com)$/, 'Anthropic'],
  [/(^|\.)(chatgpt|openai)\.com$/, 'OpenAI'],
  [/(^|\.)mistral\.ai$/, 'Mistral AI'],
  [/(^|\.)(grok\.com|x\.ai)$/, 'xAI'],
  [/(^|\.)(google|googleapis)\.com$/, 'Google'],
  [/(^|\.)perplexity\.ai$/, 'Perplexity'],
]
export const isLoopback = (host: string) => ['localhost', '127.0.0.1', '[::1]'].includes(host)
export const companyOf = (host: string) => OWNERS.find(([pattern]) => pattern.test(host))?.[1] ?? null

const liveAgents = (s: Core, userId: string) => s.db.agents.find({ user_id: userId, expires_at: null }).sort({ created_at: 1 }).toArray()
/** Later than anything that exists at this moment, so a story that was closed cannot count as a new one. */
const fromNowOn = (s: Core) => newId(s.now().getTime() + 1)
/** New stories are those begun after the permission was given; identifiers go in order of time. */
export const seesMemory = (a: Agent, memoryId: string) => a.memories.includes(memoryId) || Boolean(a.fresh_from && memoryId > a.fresh_from)

export async function agentsOf(s: Core, userId: string) {
  return (await liveAgents(s, userId)).map((a) => ({
    id: a._id, name: a.name, host: a.host, company: companyOf(a.host), here: isLoopback(a.host),
    memories: a.memories, fresh_from: a.fresh_from, created_at: a.created_at, last_at: a.last_at,
  }))
}
const settingsOf = async (s: Member) => ({ address: `${s.config.origin}/mcp`, skill: `${s.config.origin}/SKILL.md`, items: await agentsOf(s, s.auth.user._id) })
export const agentsFor = async (s: Core, memory: Memory) => (await liveAgents(s, memory.owner_id)).map((a) => ({ id: a._id, name: a.name, open: seesMemory(a, memory._id) }))

export const chosen = z.strictObject({ memories: z.array(id).max(5000), fresh: z.boolean() })
export async function checkChoice(s: Member, choice: z.infer<typeof chosen>) {
  const own = await s.db.memories.find({ _id: { $in: choice.memories }, owner_id: s.auth.user._id, status: 'saved' }, { projection: { _id: 1 } }).toArray()
  return own.map((m) => m._id)
}
const event = (s: Member, tx: ClientSession, type: string, agent: Agent, data = {}) =>
  record(s.db, tx, { chain: userChain(s.auth.user._id), type, actor: { kind: 'user', id: s.auth.user._id }, subject: { kind: 'agent', id: agent._id }, data: { agent: agent.name, ...data }, at: s.now() })

/** Nothing of it stays, and its keys stop working at once. */
export async function removeAgents(s: Core, tx: ClientSession | undefined, ids: string[]) {
  await s.db.agents.deleteMany({ _id: { $in: ids } }, { session: tx })
  await s.db.agentKeys.deleteMany({ agent_id: { $in: ids } }, { session: tx })
  await s.db.asks.deleteMany({ from: { $in: ids }, answer: null }, { session: tx })
}

async function mine(s: Member) {
  const parsed = id.safeParse(s.req.params.id)
  const agent = parsed.success && (await s.db.agents.findOne({ _id: parsed.data, user_id: s.auth.user._id, expires_at: null }))
  if (!agent) throw missing()
  return agent
}

/** Closing one story while new ones are open: from now on they are listed one by one. */
async function without(s: Core, tx: ClientSession, agent: Agent, memoryId: string) {
  const memories = agent.memories.filter((m) => m !== memoryId)
  if (!agent.fresh_from || memoryId <= agent.fresh_from) return { memories, fresh_from: agent.fresh_from }
  const later = await s.db.memories.find({ owner_id: agent.user_id, _id: { $gt: agent.fresh_from, $ne: memoryId } }, { projection: { _id: 1 }, session: tx }).toArray()
  return { memories: [...new Set([...memories, ...later.map((m) => m._id)])], fresh_from: fromNowOn(s) }
}
/** A story that begins with an old recording is not news for an AI to which the recording was closed. */
export async function keepFromAgents(s: Core, tx: ClientSession, memory: Memory, from: Memory) {
  for (const agent of await s.db.agents.find({ user_id: memory.owner_id, fresh_from: { $type: 'string' } }, { session: tx }).toArray()) {
    if (!seesMemory(agent, from._id) && seesMemory(agent, memory._id)) await s.db.agents.updateOne({ _id: agent._id }, { $set: await without(s, tx, agent, memory._id) }, { session: tx })
  }
}

/** To whom a recording would be opened by being put from one story into another: the AIs that read only the second, and the links that lead to it. */
export async function readersOf(s: Core, from: Memory, to: Memory) {
  const agents = (await liveAgents(s, to.owner_id)).filter((a) => seesMemory(a, to._id) && !seesMemory(a, from._id)).map((a) => a.name)
  const links = await s.db.readings.countDocuments({ user_id: to.owner_id, expires_at: { $gt: s.now() }, $and: [{ memories: to._id }, { memories: { $ne: from._id } }] })
  return { agents, links }
}

async function changeOne(s: Member, allow: boolean) {
  const agent = await mine(s)
  const memory = await openMemory(s, s.req.params.memory)
  await s.db.transaction(async (tx) => {
    const change = allow ? { memories: [...agent.memories.filter((m) => m !== memory._id), memory._id] } : await without(s, tx, agent, memory._id)
    await s.db.agents.updateOne({ _id: agent._id }, { $set: change }, { session: tx })
    await event(s, tx, allow ? 'AgentSees' : 'AgentSeesNot', agent, { memory: memory._id })
  })
  return { agents: await agentsFor(s, memory) }
}

export const agentRoutes: Route[] = [
  {
    method: 'get', path: '/agents', who: 'member',
    async run(s) {
      return settingsOf(s)
    },
  },
  {
    // What the screen of consent shows. The request was made by the service the person came from.
    method: 'get', path: '/agents/requests/:id', who: 'member',
    async run(s) {
      const request = await s.db.agentRequests.findOne({ _id: String(s.req.params.id), expires_at: { $gt: s.now() } })
      if (!request) throw missing()
      return { name: request.name, host: request.host, company: companyOf(request.host), here: isLoopback(request.host) }
    },
  },
  {
    method: 'post', path: '/agents/requests/:id', who: 'member',
    async run(s) {
      const body = z.union([z.strictObject({ refuse: z.literal(true) }), chosen]).parse(s.req.body)
      // An AI reads the stories from far away and for a long time. Saying no needs nothing.
      if (!('refuse' in body) && !isConfirmed(s)) throw new ApiError('confirmation_required', 'Please confirm that it is you.')
      const request = await s.db.agentRequests.findOneAndDelete({ _id: String(s.req.params.id), expires_at: { $gt: s.now() } })
      if (!request) throw missing()
      const back = new URL(request.redirect_uri)
      if (request.state !== null) back.searchParams.set('state', request.state)
      back.searchParams.set('iss', s.config.origin)
      if ('refuse' in body) {
        back.searchParams.set('error', 'access_denied')
        return { url: back.href }
      }
      const at = s.now()
      const code = newToken()
      const agent: Agent = {
        _id: newId(at.getTime()), user_id: s.auth.user._id, client_id: request.client_id, name: request.name, host: request.host,
        memories: await checkChoice(s, body), fresh_from: body.fresh ? fromNowOn(s) : null, created_at: at, last_at: null,
        // It becomes a real connection when the service comes for its keys.
        expires_at: new Date(at.getTime() + 10 * 60_000),
      }
      await s.db.transaction(async (tx) => {
        await s.db.agents.insertOne(agent, { session: tx })
        await s.db.agentKeys.insertOne({ _id: sha256(code), agent_id: agent._id, kind: 'code', used_at: null, redirect_uri: request.redirect_uri, challenge: request.challenge, expires_at: new Date(at.getTime() + 5 * 60_000) }, { session: tx })
        await event(s, tx, 'AgentInvited', agent, { host: agent.host, stories: agent.memories.length, fresh: body.fresh })
      })
      back.searchParams.set('code', code)
      return { url: back.href }
    },
  },
  {
    method: 'put', path: '/agents/:id', who: 'confirmed',
    async run(s) {
      const agent = await mine(s)
      const body = chosen.parse(s.req.body)
      const memories = await checkChoice(s, body)
      await s.db.transaction(async (tx) => {
        await s.db.agents.updateOne({ _id: agent._id }, { $set: { memories, fresh_from: body.fresh ? fromNowOn(s) : null } }, { session: tx })
        await event(s, tx, 'AgentChanged', agent, { stories: memories.length, fresh: body.fresh })
      })
      return settingsOf(s)
    },
  },
  {
    method: 'delete', path: '/agents/:id', who: 'member',
    async run(s) {
      const agent = await mine(s)
      await s.db.transaction(async (tx) => {
        await removeAgents(s, tx, [agent._id])
        await event(s, tx, 'AgentRemoved', agent)
      })
      return settingsOf(s)
    },
  },
  { method: 'put', path: '/agents/:id/memories/:memory', who: 'confirmed', run: (s) => changeOne(s, true) },
  { method: 'delete', path: '/agents/:id/memories/:memory', who: 'member', run: (s) => changeOne(s, false) },
]
