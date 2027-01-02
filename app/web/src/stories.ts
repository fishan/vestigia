// Stories on their way from this device to the archive. Every few seconds of a recording are written here first,
// so neither a dead battery nor a lost connection can take them away. They are removed only when the archive has everything.
import { useSyncExternalStore } from 'react'
import { api, ApiFailure, type Memory } from './api.ts'

/** SHA-256, as the server expects it beside everything that is sent. */
export const hashOf = async (data: ArrayBuffer) => [...new Uint8Array(await crypto.subtle.digest('SHA-256', data))].map((b) => b.toString(16).padStart(2, '0')).join('')

export type Kind = 'audio' | 'video'
export type Story = {
  id: string
  /** Sent to the server; changes only if the story has to be sent anew. */
  client_id: string
  user: string
  kind: Kind
  mime: string
  language: string
  recorded_at: string
  duration_ms: number
  parts: number
  finished: boolean
  title: string
  description?: string
  /** Held locally until the person chooses whether it is a new story or an addition to an existing one. */
  hold?: boolean
  /** For an answer or an addition: the memory it belongs to, and the question. */
  memory?: string
  question?: string | null
  /** The answer stays in the memory it belongs to and at the same time begins a story of its own, known by this number. */
  branch?: string
  /** A new story is linked with this one as soon as it is there. */
  link?: string
  /** The family conversation in which it is a reply. */
  circle?: string
  /** The beginning of a conversation: the question it began with and its subject. */
  talk?: { opening: string | null; title: string }
  /** The voices with which its title and description were said. */
  said?: SaidForStory[]
}
export type SaidForStory = { note: string; field: string; replace: boolean }
/** What could not be kept waits for the person where it was said; the story itself must not wait for it. */
const keepSaid = async (memory: string, said: SaidForStory[] = []) => { for (const { note, field, replace } of said) await api('PUT', `/notes/${note}/keep`, { at: 'memory', of: memory, field, replace }).catch((e) => { if (!(e instanceof ApiFailure)) throw e }) }
type Part = { story: string; n: number; data: ArrayBuffer }

const wait = <T>(r: IDBRequest<T>) => new Promise<T>((ok, no) => { r.onsuccess = () => ok(r.result); r.onerror = () => no(r.error) })
let opened: Promise<IDBDatabase> | null = null
function base() {
  opened ??= (() => {
    const r = indexedDB.open('vestigia', 1)
    r.onupgradeneeded = () => {
      r.result.createObjectStore('stories', { keyPath: 'id' })
      r.result.createObjectStore('parts', { keyPath: ['story', 'n'] })
    }
    return wait(r)
  })()
  opened.catch(() => { opened = null })
  return opened
}
async function change(work: (stories: IDBObjectStore, parts: IDBObjectStore) => void) {
  const tx = (await base()).transaction(['stories', 'parts'], 'readwrite')
  work(tx.objectStore('stories'), tx.objectStore('parts'))
  await new Promise<void>((ok, no) => { tx.oncomplete = () => ok(); tx.onabort = tx.onerror = () => no(tx.error) })
}
const allOf = (id: string) => IDBKeyRange.bound([id, 0], [id, Infinity])
const readStories = async () => wait<Story[]>((await base()).transaction('stories').objectStore('stories').getAll())
const readPart = async (id: string, n: number) => wait<Part | undefined>((await base()).transaction('parts').objectStore('parts').get([id, n]))

export async function keepStory(story: Story) {
  await change((stories) => stories.put(story))
  await refresh()
}
/** Removes an empty or silent recording locally before it is ever sent to the archive. */
export async function discardStory(id: string) {
  await change((stories, parts) => { stories.delete(id); parts.delete(allOf(id)) })
  await refresh()
}
/** The part and the note about it are written together, so they cannot disagree. */
export const keepPart = (story: Story, n: number, data: ArrayBuffer) =>
  change((stories, parts) => { parts.put({ story: story.id, n, data } satisfies Part); stories.put({ ...story, parts: n }) })
/** Removes a story unless the person has just given it a new name or description, which has to be sent first. */
async function forget(id: string, title: string, description = '', said = 0) {
  let gone = true
  await change((stories, parts) => {
    const r = stories.get(id)
    r.onsuccess = () => {
      if (r.result && ((r.result.title ?? '') !== title || (r.result.description ?? '') !== description || (r.result.said?.length ?? 0) > said)) { gone = false; return }
      stories.delete(id)
      parts.delete(allOf(id))
    }
  })
  return gone
}
/** For a deleted account: nothing of it stays on the device. */
export async function dropStories() {
  const mine = (await readStories()).filter((s) => s.user === user)
  await change((stories, parts) => { for (const s of mine) { stories.delete(s.id); parts.delete(allOf(s.id)) } })
}
async function update(id: string, edit: Partial<Story>) {
  let found = false
  await change((stories) => {
    const r = stories.get(id)
    r.onsuccess = () => { if (r.result) { found = true; stories.put({ ...r.result, ...edit }) } }
  })
  return found
}

// What the screens show.
type State = { stories: Story[]; problem: string | null; arrived: Record<string, Memory> }
let state: State = { stories: [], problem: null, arrived: {} }
const listeners = new Set<() => void>()
function show(next: Partial<State>) {
  state = { ...state, ...next }
  for (const l of listeners) l()
}
export const useStories = () => useSyncExternalStore((l) => { listeners.add(l); return () => listeners.delete(l) }, () => state)
let user: string | null = null
async function refresh() {
  const all = await readStories().catch(() => [])
  show({ stories: all.filter((s) => s.user === user) })
}

async function sendPart(upload: string, part: Part) {
  const hash = await hashOf(part.data)
  await api('PUT', `/uploads/${upload}/parts/${part.n}`, new Blob([part.data], { type: 'application/octet-stream' }), { 'X-Part-SHA256': hash })
}

/** While a tab is recording, it holds the lock named after the story. A free lock on an unfinished story means the recording was cut short. */
export const lockName = (id: string) => `vestigia-story-${id}`
const isAbandoned = (id: string) => navigator.locks.request(lockName(id), { ifAvailable: true }, async (lock) => Boolean(lock))

/** Uploads already opened on this page, so that every new part takes one request and not three. */
const open = new Map<string, { id: string; received: Set<number> }>()

async function send(story: Story) {
  if (!story.finished && (await isAbandoned(story.id))) {
    if (!story.parts) { await forget(story.id, story.title, story.description); return }
    await update(story.id, { finished: true })
    story = { ...story, finished: true }
  }
  if (story.hold || !story.parts) return
  if (story.finished && story.kind === 'audio') {
    let localBytes = 0
    for (let n = 1; n <= story.parts; n++) localBytes += (await readPart(story.id, n))?.data.byteLength ?? 0
    if (story.duration_ms < 2000 || localBytes < 512) { await discardStory(story.id); return }
  }
  let upload = open.get(story.client_id)
  let saved: Memory | null = null
  let there = 0
  let size = 0
  let media = ''
  if (!upload) {
    const created = story.memory ? null : await api<{ memory: Memory }>('POST', '/memories', { client_id: story.client_id, language: story.language, recorded_at: story.recorded_at, circle: story.circle }).catch((e) => {
      if (!story.circle || !(e instanceof ApiFailure) || e.code !== 'not_found') throw e
      return 'left' as const
    })
    if (created === 'left') {
      // The person is no longer in that conversation. The words are not lost: they stay in their own archive.
      await update(story.id, { circle: undefined })
      again = true
      return
    }
    const memory = created?.memory ?? null
    if (memory && memory.status !== 'draft') {
      saved = memory
      there = memory.media[0]?.size ?? 0
    } else {
      const to = memory?.id ?? story.memory!
      const begun = await api<{ id: string; received: number[]; done: boolean }>('POST', `/memories/${to}/uploads`, { kind: story.kind, mime: story.mime, client_id: story.client_id, question_id: story.question ?? null, talk: story.talk ?? null }).catch((e) => {
        if (!story.memory || !(e instanceof ApiFailure) || e.code !== 'not_found') throw e
        return null
      })
      if (!begun) {
        // The memory was deleted meanwhile. The words are not lost: they become a story of their own.
        await update(story.id, { memory: undefined })
        again = true
        return
      }
      media = begun.id
      if (begun.done) {
        saved = (await api<{ memory: Memory }>('GET', `/memories/${to}`)).memory
        there = saved.media.find((m) => m.id === begun.id)?.size ?? 0
      } else {
        upload = { id: begun.id, received: new Set(begun.received) }
        open.set(story.client_id, upload)
      }
    }
  }
  if (upload) {
    media = upload.id
    // If anything goes wrong, the next attempt first asks the server what it has.
    open.delete(story.client_id)
    for (let n = 1; n <= story.parts; n++) {
      if (upload.received.has(n)) continue
      const part = await readPart(story.id, n)
      if (!part) throw new ApiFailure('internal')
      await sendPart(upload.id, part)
      upload.received.add(n)
    }
    if (!story.finished) { open.set(story.client_id, upload); return }
    try {
      saved = (await api<{ memory: Memory }>('POST', `/uploads/${upload.id}/complete`, { parts: story.parts, duration_ms: Math.round(story.duration_ms) })).memory
    } catch (e) {
      if (e instanceof ApiFailure && e.code === 'recording_too_short') { await discardStory(story.id); return }
      throw e
    }
  } else {
    // The server may have finished the story by itself from fewer parts than we have here. Then the whole story is sent anew.
    for (let n = 1; n <= story.parts; n++) size += (await readPart(story.id, n))?.data.byteLength ?? 0
    if (size !== there) {
      await update(story.id, { client_id: crypto.randomUUID() })
      again = true
      return
    }
  }
  // Both can be repeated: the same branch and the same link are not made twice.
  if (story.branch && story.memory) {
    const begun = await api<{ memory: Memory }>('POST', `/memories/${saved!.id}/branches`, { client_id: story.branch, media }).catch((e) => {
      if (!(e instanceof ApiFailure) || e.code !== 'not_found') throw e
      return null
    })
    if (!begun) {
      // The old story was deleted in the meantime, so the new one stands on its own.
      await update(story.id, { memory: undefined, branch: undefined, client_id: crypto.randomUUID() })
      again = true
      return
    }
    saved = begun.memory
  }
  if (story.link && !story.memory) await api('PUT', `/memories/${saved!.id}/links/${story.link}`, {}).catch((e) => { if (!(e instanceof ApiFailure) || !['not_found', 'too_many_links'].includes(e.code)) throw e })
  let title: string
  let description: string
  let said = 0
  do {
    const cur = (await readStories()).find((s) => s.id === story.id)
    title = cur?.title ?? ''
    description = cur?.description ?? ''
    const patch: { version: number; title?: string; description?: string } = { version: saved!.version }
    if (title && title !== saved!.title) patch.title = title
    if (description && description !== (saved!.description ?? '')) patch.description = description
    if (patch.title !== undefined || patch.description !== undefined) saved = (await api<{ memory: Memory }>('PATCH', `/memories/${saved!.id}`, patch)).memory
    await keepSaid(saved!.id, cur?.said?.slice(said))
    said = cur?.said?.length ?? 0
  } while (!(await forget(story.id, title, description, said)))
  show({ arrived: { ...state.arrived, [story.id]: saved! } })
}

let running = false
let again = false
let timer = 0
let delay = 2000
/** Sends everything that waits. Only one tab does it at a time. */
export async function sendStories() {
  if (!user) return
  if (running) { again = true; return }
  running = true
  clearTimeout(timer)
  try {
    await navigator.locks.request('vestigia-sending', async () => {
      do {
        again = false
        for (const story of await readStories()) if (story.user === user) await send(story)
        await refresh()
      } while (again)
    })
    show({ problem: null })
    delay = 2000
  } catch (e) {
    const code = e instanceof ApiFailure ? e.code : 'internal'
    await refresh()
    show({ problem: code })
    if (code !== 'sign_in_required') {
      timer = window.setTimeout(sendStories, code === 'quota_exceeded' || code === 'enough_today' ? 60_000 : delay)
      delay = Math.min(delay * 2, 30_000)
    }
  } finally {
    running = false
  }
}
export function watchStories(id: string | null) {
  user = id
  clearTimeout(timer)
  show({ stories: [], problem: null, arrived: {} })
  if (id) { refresh(); sendStories() }
}
addEventListener('online', () => { delay = 2000; sendStories() })

/** Releases a held quick recording to the archive: either as a new story (with optional title/description) or as an addition. */
export async function placeStory(id: string, plan: { memory?: string; title?: string; description?: string; said?: SaidForStory[] }) {
  const ok = await update(id, {
    hold: false,
    memory: plan.memory,
    title: plan.title?.trim() ?? '',
    description: plan.description?.trim() ?? '',
    said: plan.said,
  })
  await refresh()
  if (ok) sendStories()
  return ok
}

/** Reads all locally stored parts of a recording into one playable Blob. */
export async function readStoryBlob(id: string, parts: number, mime: string) {
  const chunks: ArrayBuffer[] = []
  for (let n = 1; n <= parts; n++) {
    const part = await readPart(id, n)
    if (!part) return null
    chunks.push(part.data)
  }
  return chunks.length ? new Blob(chunks, { type: mime }) : null
}

/** A story that was made without a recording of its own, so that it can be named in the same way. */
export const storyIsThere = (memory: Memory, id: string) => show({ arrived: { ...state.arrived, [id]: memory } })

let naming: Promise<unknown> = Promise.resolve()
/** Works both before and after the story has reached the archive. One after another: two at once would be a conflict. */
export function nameStory(id: string, title: string, description = '', said: SaidForStory[] = []) {
  const done = naming.then(() => giveName(id, title, description, said))
  naming = done.catch(() => {})
  return done
}
async function giveName(id: string, title: string, description: string, said: SaidForStory[]) {
  if (!title && !description && !said.length) return
  const edit: Partial<Story> = {}
  if (title) edit.title = title
  if (description) edit.description = description
  const before = (await readStories().catch(() => [])).find((s) => s.id === id)?.said ?? []
  if (said.length) edit.said = [...before, ...said]
  const there = state.arrived[id]
  if (!there && (await update(id, edit))) return
  // It may have arrived while we were looking.
  const memory = state.arrived[id] ?? there
  if (memory) {
    const patch: { version: number; title?: string; description?: string } = { version: memory.version }
    if (title) patch.title = title
    if (description) patch.description = description
    if (title || description) show({ arrived: { ...state.arrived, [id]: (await api<{ memory: Memory }>('PATCH', `/memories/${memory.id}`, patch)).memory } })
    await keepSaid(memory.id, said)
  }
}
