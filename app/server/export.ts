import { Readable } from 'node:stream'
import { pipeline } from 'node:stream/promises'
import { computeTreeLayout, ME_ID } from '../web/src/treeLayout.ts'
import { treeSvg } from '../web/src/treePicture.ts'
import { aboutKey, aboutOf, avatarsOf, greetingPath, photosOf, treeOf } from './about.ts'
import { donationsOf, heard, thoughtsOf } from './assistant.ts'
import type { Ask, Language, MediaFile, Note } from './db.ts'
import { record, userChain } from './events.ts'
import { legacyOf } from './legacy.ts'
import { limit, type Member, type Route } from './http.ts'
import { EXTENSIONS, keyOf, memoryPhotosOf, participantsOf, whenOf } from './memories.ts'
import { lineOf, mediaKey, originalPath, partIn, questionOf } from './recordings.ts'
import { mishap } from './mishap.ts'
import { themesOf } from './themes.ts'
import { askKey, askPath, askWords, peopleOf } from './people.ts'
import { noteKey, notePath, noteText } from './notes.ts'
import { getFile, open } from './vault.ts'
import { zip, type Entry } from './zip.ts'

const DAY = 24 * 3_600_000
const SAY = {
  ru: {
    title: 'Архив Vestigia', of: 'Архив', made: 'Скачан', page: 'ОТКРОЙТЕ МЕНЯ.html', stories: 'Рассказы', questions: 'Вопросы', about: 'О себе', untitled: 'Рассказ без названия', question: 'Вопрос', toMe: 'Вопросы вам', fromMe: 'Ваши вопросы', byVoice: 'вопрос голосом', text: 'рассказ.txt', also: 'Этот разговор есть и в рассказе', linked: 'Связан с рассказами', voice: 'голос', guess: 'записано программой, возможны ошибки',
    circle: 'Из совместного воспоминания', greeting: 'приветствие', photo: 'фото', tree: 'Древо рода', treePage: 'Большая картинка: нажмите, чтобы открыть её целиком', people: 'Близкие люди', together: 'В рассказе участвуют', themes: 'Темы', since: 'на связи с',
    notes: 'Заметки голосом', noteOf: { memory: 'О рассказе', collection: 'О коллекции', person: 'О близком человеке', legacy: 'Слова хранителю архива', dictate: 'Надиктованная строка' },
    collections: 'Коллекции', readme: 'ПРОЧТИТЕ.txt', broken: 'НЕ УДАЛОСЬ ПРОЧИТАТЬ.txt',
    lines: ['Это весь ваш архив Vestigia: рассказы, голоса, тексты, вопросы близких, сведения о вас, древо рода и ваши заметки о близких.', '', 'Распакуйте архив и откройте файл «ОТКРОЙТЕ МЕНЯ.html»: он работает без интернета, в любом браузере.', 'Записи голоса лежат в папке «Рассказы» точно такими, какими их сохранила Vestigia. Вопросы голосом лежат в папке «Вопросы», ваше приветствие, фотографии и большая картинка древа рода в папке «О себе», а описания, подписи и заметки, сказанные голосом, в папке «Заметки голосом».', '', 'archive.json: те же сведения для программ. Для каждой записи там указана контрольная сумма SHA-256.', '', 'Недавно удалённых рассказов здесь нет. Рассказы ваших близких и их голоса в совместных воспоминаниях остаются у них.', 'Файлы не зашифрованы. Храните их там, где доверяете.'],
    kinds: { born: 'Место рождения', parents: 'Родители', grew: 'Детство', lived: 'Места жизни', family: 'Семья', studied: 'Учёба', worked: 'Работа', served: 'Служба', languages: 'Языки', loves: 'Любимые занятия', travelled: 'Путешествия', proud: 'Чем горжусь', dream: 'Мечта', other: 'Ещё о себе' },
    roles: {
      great_great_grandparent: 'Прапрабабушка или прапрадедушка',
      great_grandparent: 'Прабабушка или прадедушка',
      grandparent: 'Бабушка или дедушка',
      grand_uncle_aunt: 'Брат или сестра дедушки / бабушки',
      parent: 'Мама или папа',
      aunt_uncle: 'Тётя или дядя',
      in_law_parent: 'Родители супруга / супруги',
      spouse: 'Супруг или супруга',
      sibling: 'Брат или сестра',
      cousin: 'Двоюродный брат или сестра',
      in_law_peer: 'Свойственник (зять, невестка, шурин)',
      child: 'Сын или дочь',
      nephew_niece: 'Племянник или племянница',
      in_law_child: 'Супруг(а) ребёнка',
      grandchild: 'Внук или внучка',
      great_grandchild: 'Правнук или правнучка',
      other: 'Родные и друзья',
    },
  },
  en: {
    title: 'Vestigia archive', of: 'Archive of', made: 'Downloaded', page: 'OPEN ME.html', stories: 'Stories', questions: 'Questions', about: 'About me', untitled: 'Untitled story', question: 'Question', toMe: 'Questions to you', fromMe: 'Your questions', byVoice: 'asked with the voice', also: 'This conversation is also in the story', linked: 'Linked with the stories', text: 'story.txt', voice: 'voice', guess: 'written down by a program, there may be mistakes',
    circle: 'From a shared memory', greeting: 'greeting', photo: 'photo', tree: 'Family tree', treePage: 'A large picture: press it to open the whole', people: 'People close to you', together: 'In this story', themes: 'Themes', since: 'connected since',
    notes: 'Spoken notes', noteOf: { memory: 'About a story', collection: 'About a collection', person: 'About someone close', legacy: 'Words for the keeper of the archive', dictate: 'A dictated line' },
    collections: 'Collections', readme: 'READ ME.txt', broken: 'COULD NOT BE READ.txt',
    lines: ['This is your whole Vestigia archive: stories, voices, texts, questions from those close to you, what you have told about yourself, your family tree, and your notes about those close to you.', '', 'Unpack the archive and open "OPEN ME.html": it works without the internet, in any browser.', 'The recordings are in the folder "Stories", exactly as Vestigia keeps them. Questions asked with the voice are in "Questions", your greeting, photographs, and a large picture of the family tree are in "About me", and descriptions, captions, and notes said with your voice are in "Spoken notes".', '', 'archive.json has the same for programs, with a SHA-256 checksum for every recording.', '', 'Stories deleted recently are not here. The stories of people close to you, and their voices in shared memories, stay with them.', 'The files are not encrypted. Keep them in a place you trust.'],
    kinds: { born: 'Place of birth', parents: 'Parents', grew: 'Childhood', lived: 'Places lived in', family: 'Family', studied: 'Studies', worked: 'Work', served: 'Service', languages: 'Languages', loves: 'Favourite things to do', travelled: 'Travels', proud: 'What I am proud of', dream: 'Dream', other: 'More about me' },
    roles: {
      great_great_grandparent: 'Great-great-grandparent',
      great_grandparent: 'Great-grandparent',
      grandparent: 'Grandparent',
      grand_uncle_aunt: 'Great-aunt or great-uncle',
      parent: 'Mother or father',
      aunt_uncle: 'Aunt or uncle',
      in_law_parent: 'Parent-in-law',
      spouse: 'Husband or wife',
      sibling: 'Brother or sister',
      cousin: 'Cousin',
      in_law_peer: 'Brother- or sister-in-law',
      child: 'Son or daughter',
      nephew_niece: 'Nephew or niece',
      in_law_child: 'Son- or daughter-in-law',
      grandchild: 'Grandchild',
      great_grandchild: 'Great-grandchild',
      other: 'Family and friends',
    },
  },
} satisfies Record<Language, object>

const extension = (mime: string) => EXTENSIONS[mime.split('/')[1]!] ?? 'bin'
/** Whatever any computer accepts as the name of a folder. */
const safe = (v: string) => v.replace(/[\\/:*?"<>|\p{Cc}]+/gu, ' ').replace(/\s+/g, ' ').trim().slice(0, 60).replace(/[. ]+$/, '')
const html = (v: string) => v.replace(/[&<>"]/g, (c) => `&#${c.charCodeAt(0)};`)
const link = (path: string) => path.split('/').map(encodeURIComponent).join('/')

const STYLE = 'body{font:20px/1.5 system-ui,sans-serif;color:#211c4b;max-width:46rem;margin:0 auto;padding:1.5rem}h1{font-size:2.2rem;line-height:1.1}h2{margin-top:3rem;border-top:3px solid #ffce3a;padding-top:1rem}article{margin:2.5rem 0}h3{font-size:1.5rem;margin:0}small,.hint{color:#55517a}audio,video{width:100%;margin:.6rem 0}.q{font-weight:700;margin:1.2rem 0 0}li{margin:.4rem 0}.photos{display:grid;grid-template-columns:repeat(auto-fill,minmax(13rem,1fr));gap:1rem;margin:1rem 0}figure{margin:0}figure img{width:100%;height:auto;border-radius:.6rem;display:block}.tree img{width:100%;height:auto;border:1px solid #dcd9ea;border-radius:.6rem;display:block}figcaption{font-size:.92rem;color:#55517a;margin-top:.3rem}'

/** Everything that belongs to the person, gathered before the first byte is sent. */
async function gather(s: Member) {
  const { user } = s.auth
  const me = user._id
  const t = SAY[user.language]
  const day = (at: Date) => at.toISOString().slice(0, 10)
  const long = (at: Date) => new Intl.DateTimeFormat(user.language, { dateStyle: 'long' }).format(at)
  const [memories, asks, about, events, collected, tree, close, self, circles, notes, aboutPhotos] = await Promise.all([
    s.db.memories.find({ owner_id: me, status: 'saved' }).sort({ recorded_at: 1, _id: 1 }).toArray(),
    s.db.asks.find({ $or: [{ from: me }, { to: me }] }).sort({ _id: 1 }).toArray(),
    aboutOf(s, me),
    s.db.events.find({ chain: userChain(me) }).sort({ seq: 1 }).toArray(),
    s.db.collections.find({ owner_id: me }).sort({ _id: 1 }).toArray(),
    treeOf(s, me), peopleOf(s, me), s.db.abouts.findOne({ _id: me }), s.db.circles.find({ 'people.id': me }).sort({ _id: 1 }).toArray(), s.db.notes.find({ owner_id: me }).sort({ _id: 1 }).toArray(), photosOf(s, me),
  ])
  const others = [...new Set([...asks.flatMap((a) => [a.from, a.to]), ...memories.flatMap((m) => m.access.people?.map((p) => p.id) ?? []), ...collected.flatMap((c) => c.people), ...tree.flatMap((r) => r.person_ids), ...circles.flatMap((c) => c.people.map((p) => p.id))])]
  const [users, agents] = await Promise.all([
    s.db.users.find({ _id: { $in: others } }, { projection: { display_name: 1 } }).toArray(),
    s.db.agents.find({ _id: { $in: others }, user_id: me }, { projection: { name: 1 } }).toArray(),
  ])
  const nameOf = (id: string) => users.find((u) => u._id === id)?.display_name ?? agents.find((a) => a._id === id)?.name ?? ''

  const files: Entry[] = []
  const taken = new Set<string>()
  const voiceAt = new Map<string, string>()
  const greeting = self?.greeting ? { file: `${t.about}/${t.greeting}.${extension(self.greeting.mime)}`, mime: self.greeting.mime, size: self.greeting.size, duration_ms: self.greeting.duration_ms, sha256: self.greeting.sha256 } : null
  if (self && greeting) files.push({ name: greeting.file, size: greeting.size, open: () => getFile(s.storage, aboutKey(s, self), greetingPath(self), greeting.size) })
  const photos = (self?.photos ?? []).map((p, i) => {
    const view = aboutPhotos.find((x) => x.id === p.id)
    const file = `${t.about}/${t.photo}-${i + 1}.${extension(p.mime)}`
    if (self) files.push({ name: file, size: p.size, open: () => getFile(s.storage, aboutKey(s, self), p.path, p.size) })
    return { id: p.id, file, mime: p.mime, size: p.size, sha256: p.sha256, main: p.main, caption: view?.caption ?? '', year: view?.year ?? '', created_at: p.created_at }
  })
  const noteFile = (n: Note) => `${t.notes}/${day(n.created_at)} ${n._id.slice(-6)}.${extension(n.mime)}`
  /** The voices that stay beside a text are heard beside it. What has found no place on the page is listed at the end of it. `fact.*` means all that begin so. */
  const placed = new Set<string>()
  const said = (at: NonNullable<Note['home']>['at'], of: string | null, ...fields: string[]) => notes.filter((n) => n.home?.at === at && (of === null || n.home.of === of) && fields.some((f) => (f.endsWith('*') ? n.home!.field.startsWith(f.slice(0, -1)) : f === n.home!.field))).map((n) => `${placed.add(n._id) && ''}<audio controls preload="none" src="${link(noteFile(n))}"></audio>`).join('')
  const stories = []
  const parts: string[] = []
  for (const m of memories) {
    const key = keyOf(s, m)
    const media = await lineOf(s, m._id)
    const [transcripts, insight, texts, donations] = await Promise.all([
      s.db.transcripts.find({ media_id: { $in: media.map((f) => f._id) } }).sort({ version: 1 }).toArray(),
      s.db.insights.findOne({ _id: m._id }), heard(s, m), donationsOf(s, m),
    ])
    const title = m.title || t.untitled
    const participants = participantsOf(s, m).map((p) => p.name)
    const circle = circles.find((c) => c._id === m.circle)
    const themes = themesOf(s, m)
    const together = [...(circle ? [`${t.circle} «${circle.title}»: ${circle.people.map((p) => nameOf(p.id)).join(', ')}`] : []), ...(participants.length ? [`${t.together}: ${participants.join(', ')}`] : []), ...(themes.length ? [`${t.themes}: ${themes.join(', ')}`] : [])]
    const base = `${t.stories}/${day(m.recorded_at)} ${safe(title) || t.untitled}`
    let folder = base
    for (let n = 2; taken.has(folder.toLowerCase()); n++) folder = `${base} (${n})`
    taken.add(folder.toLowerCase())
    // A recording that is in several stories lies in the folder of the first of them, and the others lead there.
    const fresh = media.filter((f) => !voiceAt.has(f._id))
    for (const f of fresh) voiceAt.set(f._id, `${folder}/${t.voice}-${partIn(f, m._id)}.${extension(f.mime)}`)
    const path = (f: MediaFile) => voiceAt.get(f._id)!
    const linked = memories.filter((x) => m.linked?.includes(x._id))
    const also = (f: MediaFile) => memories.filter((x) => x._id !== m._id && f.stories.some((y) => y.id === x._id))
    const wordsOf = (f: MediaFile) => texts.find((x) => x.media_id === f._id)?.segments.map((x) => x.text).join(' ') ?? ''
    files.push(...fresh.map((f) => ({ name: path(f), size: f.size, open: () => getFile(s.storage, mediaKey(s, f), originalPath(f), f.size) })))
    const storyPhotoViews = memoryPhotosOf(s, m)
    const storyPhotos = (m.photos ?? []).map((p, idx) => {
      const view = storyPhotoViews.find((x) => x.id === p.id)
      const file = `${folder}/${t.photo}-${idx + 1}.${extension(p.mime)}`
      files.push({ name: file, size: p.size, open: () => getFile(s.storage, key, p.path, p.size) })
      return { id: p.id, file, mime: p.mime, size: p.size, sha256: p.sha256, caption: view?.caption ?? '', year: view?.year ?? '', created_at: p.created_at }
    })
    const storyPhotosHtml = storyPhotos.length ? `<div class="photos">${storyPhotos.map((p) => `<figure><img src="${link(p.file)}" alt="${html(p.caption || title)}">${p.caption || p.year ? `<figcaption>${html([p.year, p.caption].filter(Boolean).join(' · '))}</figcaption>` : ''}${said('memory', m._id, `photo.${p.id}.caption`, `photo.${p.id}.year`)}</figure>`).join('')}</div>` : ''
    if (texts.length) files.push({ name: `${folder}/${t.text}`, data: Buffer.from(`\uFEFF${[title, ...(whenOf(s, m) ? [whenOf(s, m)] : []), long(m.recorded_at), ...together, ...media.flatMap((f) => [...(questionOf(s, f) ? [`\r\n${t.question}: ${questionOf(s, f)}`] : ['']), wordsOf(f)]), '', `(${t.guess})`].join('\r\n')}\r\n`) })
    const thoughts = thoughtsOf(s, m, insight)
    stories.push({
      id: m._id, title: m.title, when: whenOf(s, m), description: m.description, participants, themes, linked: linked.map((x) => x._id), conversation: circle?._id ?? null, language: m.language, recorded_at: m.recorded_at, created_at: m.created_at,
      open_to: m.access.people?.map((p) => ({ name: nameOf(p.id), heard_at: p.heard_at })) ?? [], donated: donations, facts: thoughts.facts, photos: storyPhotos,
      recordings: media.map((f) => ({
        file: path(f), mime: f.mime, size: f.size, duration_ms: f.duration_ms, sha256: f.sha256, question: questionOf(s, f), also_in: also(f).map((x) => x._id),
        transcripts: transcripts.filter((x) => x.media_id === f._id).map((x) => ({ kind: x.kind, version: x.version, engine: x.engine, created_at: x.created_at, segments: open(mediaKey(s, f), x._id, x.sealed) })),
      })),
    })
    parts.push(`<article id="${m._id}"><h3>${html(title)}</h3><small>${html([whenOf(s, m), long(m.recorded_at)].filter(Boolean).join(' · '))}</small>${said('memory', m._id, 'title', 'when')}${together.map((x) => `<p>${html(x)}</p>`).join('')}${said('memory', m._id, 'participant', 'theme', 'fact.*')}${m.description ? `<p>${html(m.description)}</p>` : ''}${said('memory', m._id, 'description')}${storyPhotosHtml}${media.map((f) => `${questionOf(s, f) ? `<p class="q">${html(questionOf(s, f)!)}</p>` : ''}<${f.kind} controls preload="none" src="${link(path(f))}"></${f.kind}><p>${html(wordsOf(f))}</p>${said('memory', null, `words.${f._id}.*`)}${also(f).length ? `<p>${t.also}: ${also(f).map((x) => `<a href="#${x._id}">${html(x.title || t.untitled)}</a>`).join(', ')}</p>` : ''}`).join('')}${linked.length ? `<p>${t.linked}: ${linked.map((x) => `<a href="#${x._id}">${html(x.title || t.untitled)}</a>`).join(', ')}</p>` : ''}</article>`)
  }

  const spoken = (a: Ask) => (a.voice ? `${t.questions}/${day(a.created_at)} ${a._id.slice(-6)}.${extension(a.voice.mime)}` : null)
  for (const a of asks) if (a.voice) files.push({ name: spoken(a)!, size: a.voice.size, open: () => getFile(s.storage, askKey(s, a), askPath(a), a.voice!.size) })
  const showAsk = (a: Ask, other: string) => ({ person: nameOf(other), text: askWords(s, a), file: spoken(a), sha256: a.voice?.sha256 ?? null, asked_at: a.created_at, answered: a.from === me && a.to !== me ? undefined : a.answer !== null })
  const questions = { to_me: asks.filter((a) => a.to === me).map((a) => showAsk(a, a.from)), from_me: asks.filter((a) => a.from === me && a.to !== me).map((a) => showAsk(a, a.to)) }
  const listed = (title: string, list: ReturnType<typeof showAsk>[]) => (list.length ? `<h2>${title}</h2><ul>${list.map((q) => `<li>${q.person ? `${html(q.person)}: ` : ''}<b>${html(q.text || t.byVoice)}</b>${q.file ? `<audio controls preload="none" src="${link(q.file)}"></audio>` : ''}</li>`).join('')}</ul>` : '')

  const collections = collected.map((c) => ({ id: c._id, title: c.title, description: c.description ?? '', open_to: c.people.map(nameOf), stories: c.memory_ids.filter((x) => memories.some((m) => m._id === x)) }))
  const grouped = collections.length ? `<h2>${t.collections}</h2>${collections.map((c) => `<h3>${html(c.title)}</h3>${said('collection', c.id, 'title')}${c.description ? `<p>${html(c.description)}</p>` : ''}<ul>${c.stories.map((x) => `<li><a href="#${x}">${html(memories.find((m) => m._id === x)!.title || t.untitled)}</a></li>`).join('')}</ul>`).join('')}` : ''

  // Somebody close gives a face to their card only while they show it to this person.
  const avatars = await avatarsOf(s, close.map((p) => p.id))
  const faces = new Map<string, string>()
  const face = async (card: string, person: string, photo: string | undefined) => {
    const of = photo && (await s.db.abouts.findOne({ _id: person })), p = of && of.photos?.find((x) => x.id === photo)
    if (!of || !p) return
    try {
      const pieces: Buffer[] = []
      for await (const piece of getFile(s.storage, aboutKey(s, of), p.path, p.size)) pieces.push(piece)
      faces.set(card, `data:${p.mime};base64,${Buffer.concat(pieces).toString('base64')}`)
    } catch { /* The first letters of the name stand there instead. */ }
  }
  if (tree.length) {
    await face(ME_ID, me, (self?.photos?.find((p) => p.main) ?? self?.photos?.[0])?.id)
    for (const r of tree) { const person = r.person_ids.find((x) => avatars.has(x)); if (person) await face(r.id, person, avatars.get(person)) }
  }
  const byId = new Map(tree.map((r) => [r.id, r]))
  const picture = tree.length ? `${t.about}/${t.tree}.svg` : null
  if (picture) {
    files.push({ name: picture, data: Buffer.from(treeSvg({
      layout: computeTreeLayout(tree), title: `${t.tree} · ${user.display_name}`, footer: `Vestigia · ${long(s.now())}`,
      nameOf: (id) => (id === ME_ID ? user.display_name : byId.get(id)?.name ?? ''), roleOf: (id) => { const r = byId.get(id); return r ? r.label || t.roles[r.role] : '' },
      yearsOf: (id) => byId.get(id)?.years ?? '', photoOf: (id) => faces.get(id), noteOf: (id) => byId.get(id)?.note ?? '',
    })) })
  }
  const relatives = tree.map(({ person_ids, ...r }) => ({ ...r, close: person_ids.map(nameOf).filter(Boolean).join(', ') || null }))
  const people = close.map((p) => ({ name: p.name, since: p.since, note: p.note }))
  const line = (name: string, small: string[], note: string, voices = '') => `<li><b>${html(name)}</b><br><small>${html(small.filter(Boolean).join(' · '))}</small>${note ? `<br>${html(note)}` : ''}${voices}</li>`
  const greeted = greeting ? `<audio controls preload="none" src="${link(greeting.file)}"></audio>` : ''
  const photoGallery = photos.length ? `<div class="photos">${photos.map((p) => `<figure><img src="${link(p.file)}" alt="${html(p.caption || user.display_name)}">${p.caption || p.year ? `<figcaption>${html([p.year, p.caption].filter(Boolean).join(' · '))}</figcaption>` : ''}${said('self', me, `photo.${p.id}.caption`, `photo.${p.id}.year`)}</figure>`).join('')}</div>` : ''
  const family = `${relatives.length ? `<h2>${t.tree}</h2><p class="tree"><a href="${link(picture!)}"><img src="${link(picture!)}" alt="${t.tree}"></a><small>${t.treePage}</small></p><ul>${relatives.map((r) => line(r.name, [r.label || t.roles[r.role], r.years], r.note, said('tree', me, `${r.id}.name`, `${r.id}.label`, `${r.id}.years`, `${r.id}.note`))).join('')}</ul>` : ''}${people.length ? `<h2>${t.people}</h2><ul>${people.map((p) => line(p.name, [`${t.since} ${long(p.since)}`], p.note)).join('')}</ul>` : ''}`

  // Voices that were never written down, or are to remain voices.
  const spokenNotes = notes.map((n) => {
    const about = n.kind === 'memory' ? memories.find((m) => m._id === n.of)?.title : n.kind === 'collection' ? collected.find((c) => c._id === n.of)?.title : n.kind === 'person' ? close.find((p) => n.of.includes(p.id))?.name : ''
    const file = noteFile(n)
    files.push({ name: file, size: n.size, open: () => getFile(s.storage, noteKey(s, n), notePath(n), n.size) })
    return { id: n._id, kind: n.kind, about: about ?? '', file, mime: n.mime, size: n.size, duration_ms: n.duration_ms, sha256: n.sha256, beside: n.home ? { what: n.home.at, id: n.home.at === 'memory' || n.home.at === 'collection' ? n.home.of : null, field: n.home.field } : null, text: noteText(s, n)?.after ?? '', recorded_at: n.created_at }
  })
  const saidAloud = (loose = spokenNotes.filter((n) => !placed.has(n.id))) => loose.length ? `<h2>${t.notes}</h2><ul>${loose.map((n) => `<li>${html(t.noteOf[n.kind])}${n.about ? `: <b>${html(n.about)}</b>` : ''}${n.text ? `<br>${html(n.text)}` : ''}<audio controls preload="none" src="${link(n.file)}"></audio></li>`).join('')}</ul>` : ''

  const wishes = await legacyOf(s, me)
  const json = {
    format: 'vestigia-archive', version: 1, made_at: s.now(), source: 'https://github.com/fishan/vestigia',
    person: { display_name: user.display_name, name: user.name, email: user.email, language: user.language, speech_language: user.speech_language ?? user.language, joined_at: user.created_at, about, greeting, photos, tree_picture: picture, tree: relatives },
    close_people: people,
    wishes: { ...wishes, keepers: wishes.keepers.map((k) => ({ name: k.name, contact: k.contact, answer: k.answer })) },
    stories, collections, spoken_notes: spokenNotes, conversations: circles.map((c) => ({ id: c._id, title: c.title, began_at: c.created_at, people: c.people.map((p) => nameOf(p.id)) })), questions, events: events.map((e) => ({ type: e.type, at: e.at, data: e.data })),
  }
  const page = `<!doctype html><html lang="${user.language}"><meta charset="utf-8"><meta name="viewport" content="width=device-width"><title>${t.title}</title><style>${STYLE}</style><h1>${t.of} ${user.language === 'ru' ? '«' : ''}${html(user.display_name)}${user.language === 'ru' ? '»' : ''}</h1><p class="hint">${t.made}: ${html(long(s.now()))}</p>${about.length || greeted || photoGallery ? `<h2>${t.about}</h2>${said('self', me, 'name', 'full')}${photoGallery}${greeted}<ul>${about.map((x) => `<li><small>${t.kinds[x.kind]}${x.when ? ` · ${html(x.when)}` : ''}</small><br>${html(x.text)}${x.id ? said('self', me, `line.${x.id}.text`, `line.${x.id}.when`) : ''}</li>`).join('')}</ul>` : ''}${family}${grouped}${saidAloud()}<h2>${t.stories}: ${stories.length}</h2>${parts.join('')}${listed(t.toMe, questions.to_me)}${listed(t.fromMe, questions.from_me)}</html>\n`
  const first: Entry[] = [
    { name: t.readme, data: Buffer.from(`\uFEFF${t.lines.join('\r\n')}\r\n`) },
    { name: t.page, data: Buffer.from(page) },
    { name: 'archive.json', data: Buffer.from(JSON.stringify(json, null, 2)) },
  ]
  return { entries: [...first, ...files], broken: t.broken }
}

export const exportRoutes: Route[] = [
  {
    // Nobody is held here: everything can be taken away at any time, for nothing, in a form that needs no Vestigia.
    // It is a whole life in one file, so whoever picks up an open telephone must not get it.
    method: 'get', path: '/me/export', who: 'confirmed', blocked: true,
    async run(s) {
      const me = s.auth.user._id
      await limit(s, 'export', me, 20, DAY)
      const { entries, broken } = await gather(s)
      await s.db.transaction((tx) => record(s.db, tx, { chain: userChain(me), type: 'ArchiveTaken', actor: { kind: 'user', id: me }, subject: { kind: 'user', id: me }, at: s.now() }))
      const lost: string[] = []
      async function* all() {
        yield* entries
        if (lost.length) yield { name: broken, data: Buffer.from(`\uFEFF${lost.join('\r\n')}\r\n`) }
      }
      s.res.set({ 'Content-Type': 'application/zip', 'Cache-Control': 'private, no-store', 'Cross-Origin-Resource-Policy': 'same-origin', 'Content-Disposition': `attachment; filename="vestigia-archive-${s.now().toISOString().slice(0, 10)}.zip"` })
      try {
        // Without the length in advance a download that was cut off is still noticed by the browser.
        await pipeline(Readable.from(zip(all(), s.now(), (name) => { lost.push(name); console.error('A recording could not be read for an archive') })), s.res)
      } catch (error) {
        if ((error as NodeJS.ErrnoException).code !== 'ERR_STREAM_PREMATURE_CLOSE') console.error('An archive was not sent:', mishap(error))
        s.res.destroy()
      }
    },
  },
]
