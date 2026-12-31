import { z } from 'zod'
import { pattern, plain } from './ai/questions.ts'
import { heard } from './assistant.ts'
import type { Language, Memory } from './db.ts'
import type { Core, Member, Route } from './http.ts'
import { keyOf, openMemory } from './memories.ts'
import { open } from './vault.ts'

/**
 * A theme is a word by which the author finds a story again. It opens the story to nobody and is shown to nobody else:
 * for giving stories to people there are collections. Themes are kept as words, not as numbers of a list,
 * so that they can still be read when this program is gone.
 */
export const MAX_THEMES = 12
const same = (a: string, b: string) => plain(a) === plain(b)
export const uniqueThemes = (list: string[]) => list.filter((x, i) => list.findIndex((y) => same(x, y)) === i)
export const themesInput = z.array(z.string().max(80).transform((x) => x.replace(/\s+/g, ' ').trim()).pipe(z.string().min(1).max(40))).max(MAX_THEMES * 2).transform(uniqueThemes).pipe(z.array(z.string()).max(MAX_THEMES))
export const themesOf = (s: Core, m: Memory): string[] => (m.themes_sealed ? (open(keyOf(s, m), 'themes', m.themes_sealed) as string[]) : [])

/** Every theme once, the most used first. */
export function countThemes(lists: string[][]) {
  const all = new Map<string, { name: string; count: number }>()
  for (const name of lists.flat()) all.set(plain(name), { name: all.get(plain(name))?.name ?? name, count: (all.get(plain(name))?.count ?? 0) + 1 })
  return [...all.values()].sort((a, b) => b.count - a.count || a.name.localeCompare(b.name))
}

/** Ready themes, and the words that show that a story is about them; written like the clues in ai/questions.ts. */
const READY: { [L in Language]: [name: string, clues: string] }[] = [
  { ru: ['Детство', 'детств* маленьким маленькой игрушк* кукл* детский_сад детском_саду санки санках'], en: ['Childhood', 'childhood kindergarten toy toys doll dolls as_a_child was_little was_small'] },
  { ru: ['Родители', 'мама мамы маме маму мамой мамин* мать матери матерью отец отца отцу отцом папа папы папе папу папой папин* родители родителей родителями родителям'], en: ['Parents', 'mother mothers mom mum mama mommy mummy father fathers dad daddy papa parents'] },
  { ru: ['Бабушки и дедушки', 'бабушк* бабуля бабули бабулей дедушк* дед деда деду дедом прабабушк* прадед*'], en: ['Grandparents', 'grandmother* grandma* granny nana grandfather* grandpa* granddad* grandparents'] },
  { ru: ['Братья и сёстры', 'сестра сестры сестре сестру сестрой сестрен* брат брата брату братом братья братик* братишк*'], en: ['Brothers and sisters', 'sister sisters brother brothers'] },
  { ru: ['Наш дом', 'дом дома доме дому домик* изба избе избу двор двора дворе квартир* окно окна окном печка печку печке'], en: ['Our home', 'house home cottage apartment yard window stove'] },
  { ru: ['Учёба', 'школ* учитель учителя учителем учительниц* урок* институт* университет* училищ* техникум* студен*'], en: ['School and study', 'school* teacher* lesson* university college student students studied'] },
  { ru: ['Работа', 'работа работу работе работы работой работал* завод* фабрик* професси* коллег* на_пенси*'], en: ['Work', 'work worked job factory profession colleague* retired'] },
  { ru: ['Друзья', 'подруг* друзья друзей друзьями дружил* дружб* мой_друг моего_друга моим_другом с_другом сосед*'], en: ['Friends', 'friend friends friendship neighbour* neighbor*'] },
  { ru: ['Любовь и семья', 'муж мужа мужем мужу жена жену жены женой жене свадьб* поженились влюбил* любовь любви невест* жених*'], en: ['Love and family', 'husband husbands wife wedding* married fell_in_love bride groom'] },
  { ru: ['Дети и внуки', 'сын сына сыну сыном сынок сынишка дочь дочери дочка дочку доченька внук* внучк* внучат* правнук* правнучк*'], en: ['Children and grandchildren', 'son sons daughter daughters grandson* granddaughter* grandchild*'] },
  { ru: ['Праздники', 'праздник* новый_год новым_годом рождеств* пасх* елка елку елке елки именин* день_рождения'], en: ['Holidays', 'christmas easter new_year birthday* celebrat*'] },
  { ru: ['Природа', 'река реки реке реку рекой речк* озеро озера озере море моря морю лес леса лесу лесом гриб* ягод* сад сада саду садом огород* рыбалк*'], en: ['Nature', 'river rivers lake lakes sea forest woods mushroom* berries garden* orchard* fishing'] },
  { ru: ['Путешествия', 'поезд поезда поезде поездом поездк* путешеств* экспедици* самолет*'], en: ['Travels', 'train trains journey travel* trip expedition plane'] },
  { ru: ['Песни и книги', 'песн* пели пела музык* гитар* гармон* баян* танц* книг* библиотек* театр*'], en: ['Songs and books', 'song songs sang singing music guitar piano dance* book books library theatre theater'] },
  { ru: ['Мечты', 'мечта мечты мечту мечтал* мечтаю'], en: ['Dreams', 'dream dreams dreamed dreamt'] },
  { ru: ['Напутствия', 'напутств* завещаю желаю пожелан* совет советую берегите помните'], en: ['Advice for life', 'advice i_wish_you remember_that take_care_of'] },
]

/** What a story seems to be about. Only words are looked for, so it takes no time and no model; the author decides. */
export function guessThemes(story: { language: string; text: string }, language: Language) {
  if (story.language !== 'ru' && story.language !== 'en') return []
  const spoken = story.language
  const said = plain(story.text)
  return READY.map((x) => ({ name: x[language][0], hits: x[spoken][1].split(' ').reduce((n, clue) => n + [...said.matchAll(pattern(clue))].length, 0) }))
    .filter((x) => x.hits).sort((a, b) => b.hits - a.hits).slice(0, 4).map((x) => x.name)
}

async function choices(s: Member) {
  const memory = await openMemory(s, s.req.params.id)
  const me = s.auth.user
  const [others, said] = await Promise.all([
    s.db.memories.find({ owner_id: me._id, status: 'saved', themes_sealed: { $type: 'string' } }).toArray(),
    heard(s, memory),
  ])
  const text = [memory.title, memory.description, ...said.flatMap((h) => h.segments.map((x) => x.text))].join('\n')
  return {
    themes: themesOf(s, memory),
    /** Used before, the most used first; then those that are ready for everybody. */
    choices: uniqueThemes([...countThemes(others.map((m) => themesOf(s, m))).map((x) => x.name), ...READY.map((x) => x[me.language][0])]),
    suggested: guessThemes({ language: memory.language, text }, me.language),
  }
}

export const themeRoutes: Route[] = [{ method: 'get', path: '/memories/:id/themes', who: 'member', run: choices }]
