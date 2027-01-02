import type { ClientSession, Collection } from 'mongodb'
import type { Db, MediaFile } from './db.ts'
import type { Core } from './http.ts'
import { open, openKey, wrapKey } from './vault.ts'

/**
 * A recording is a small conversation of its own: a question, if there was one, the voice that answers it, and its text. A story is
 * a line on which such conversations are strung, and one conversation may be on several lines. None of the stories is its owner:
 * the recording has its own key and its own place, and is erased only when no story holds it any more.
 */
type Held = Pick<MediaFile, 'stories'>
type Placed = Pick<MediaFile, '_id' | 'folder'>

/** Recordings made before 2027 lie in the folder of the story they were made for: a file cannot be read under another name. */
const placeOf = (f: Placed, what: 'original' | 'listening') => (f.folder ? `${f.folder}/${what}/${f._id}` : `voices/${f._id}/${what}`)
export const originalPath = (f: Placed) => placeOf(f, 'original')
export const listeningPath = (f: Placed) => placeOf(f, 'listening')
/** Everything that has to be erased together with a recording. */
export const pathsOf = (f: Placed) => (f.folder ? [originalPath(f), listeningPath(f)] : [`voices/${f._id}`])

export const mediaKey = (s: { config: { masterKey: Buffer } }, f: Pick<MediaFile, '_id' | 'wrapped_key'>) => openKey(s.config.masterKey, f._id, f.wrapped_key)
/** Which question a recording answers. */
export const questionOf = (s: Core, f: MediaFile) => (f.question_sealed ? open(mediaKey(s, f), f._id, f.question_sealed) as string : null)

/** The place of a recording in this story. */
export const partIn = (f: Held, memoryId: string) => f.stories.find((x) => x.id === memoryId)?.part ?? 0
/** The recordings of every one of these stories, each in its own order. */
export async function linesOf(s: Pick<Core, 'db'>, memoryIds: string[], tx?: ClientSession) {
  const wanted = new Set(memoryIds)
  const lines = new Map<string, MediaFile[]>(memoryIds.map((id) => [id, []]))
  for await (const f of s.db.media.find({ 'stories.id': { $in: memoryIds } }, { session: tx }).sort({ _id: 1 })) for (const { id } of f.stories) if (wanted.has(id)) lines.get(id)!.push(f)
  for (const [id, line] of lines) line.sort((a, b) => partIn(a, id) - partIn(b, id))
  return lines
}
export const lineOf = async (s: Pick<Core, 'db'>, memoryId: string, tx?: ClientSession) => (await linesOf(s, [memoryId], tx)).get(memoryId)!
/** The stories that share at least one recording with this one, and this one. */
export const withShared = async (s: Pick<Core, 'db'>, memoryId: string, tx?: ClientSession) => [...new Set([memoryId, ...(await lineOf(s, memoryId, tx)).flatMap((f) => f.stories.map((x) => x.id))])]
/** Which of these recordings stand in another story that is not deleted. */
export async function keptElsewhere(s: Pick<Core, 'db'>, line: MediaFile[], memoryId: string, tx?: ClientSession) {
  const others = line.flatMap((f) => f.stories.map((x) => x.id)).filter((x) => x !== memoryId)
  const saved = others.length ? await s.db.memories.find({ _id: { $in: others }, status: 'saved' }, { projection: { language: 1 }, session: tx }).toArray() : []
  return new Map(line.map((f) => [f._id, saved.filter((m) => f.stories.some((x) => x.id === m._id))]))
}
/** Which of these stories have a text. */
export async function withText(s: Pick<Core, 'db'>, memoryIds: string[]) {
  const lines = await linesOf(s, memoryIds)
  const written = new Set(await s.db.transcripts.distinct('media_id', { media_id: { $in: [...lines.values()].flat().map((f) => f._id) } }))
  return new Set(memoryIds.filter((id) => lines.get(id)!.some((f) => written.has(f._id))))
}

/**
 * Until 2027 a recording belonged to one story and was locked with its key. Now it gets its own copy of that key and the list of its
 * stories, and the files stay as they are. Every recording is changed in one step, so this can be stopped and repeated at any moment.
 */
export async function untie(db: Db, master: Buffer) {
  // The fields as they were: the types know only the new ones.
  const [media, transcripts] = [db.media, db.transcripts].map((c) => c as unknown as Collection<{ _id: string; [old: string]: unknown }>) as [Collection<{ _id: string }>, Collection<{ _id: string }>]
  let untied = 0
  for await (const f of db.media.find({ stories: { $exists: false } })) {
    const { memory_id, part } = f as unknown as { memory_id: string; part: number }
    const memory = await db.memories.findOne({ _id: memory_id }, { projection: { wrapped_key: 1 } })
    // Without its story there is no key either, and nobody can open it. It is left alone.
    if (!memory) continue
    const wrapped_key = wrapKey(master, f._id, openKey(master, memory_id, memory.wrapped_key))
    untied += (await media.updateOne({ _id: f._id, stories: { $exists: false } }, { $set: { stories: [{ id: memory_id, part }], folder: `memories/${memory_id}`, wrapped_key }, $unset: { memory_id: true, part: true } })).modifiedCount
  }
  // A text belongs to its recording, and through it to every story where the recording is.
  await transcripts.updateMany({ memory_id: { $exists: true } }, { $unset: { memory_id: true } })
  return untied
}
