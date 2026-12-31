import type { Language } from '../db.ts'
import { wordsOf, type Speech } from './speech.ts'

/**
 * The questions are written by people. The model only chooses the one that suits the story best, among those
 * whose subject the person has mentioned. So nobody hears a clumsy or invented question.
 *
 * The first text lists the words that show the subject was mentioned: `*` stands for any ending, `_` for a space.
 */
type Question = [clues: string, ask: string]

const ru: Question[] = [
  ['мама мамы маме маму мамой мамин* мать матери матерью', 'Какой была ваша мама? Что она любила?'],
  ['отец отца отцу отцом папа папы папе папу папой папин*', 'Каким человеком был ваш отец?'],
  ['родители родителей родителями родителям', 'Как познакомились ваши родители?'],
  ['бабушк* бабуля бабули бабулей', 'Какой вам запомнилась бабушка?'],
  ['дедушк* дед деда деду дедом', 'Каким вам запомнился дедушка?'],
  ['сестра сестры сестре сестру сестрой сестрён* сестрен*', 'Чем вы любили заниматься вместе с сестрой?'],
  ['брат брата брату братом братик* братишк*', 'Чем вы любили заниматься вместе с братом?'],
  ['муж мужа мужем мужу', 'Как вы познакомились с мужем?'],
  ['жена жену жены женой жене', 'Как вы познакомились с женой?'],
  ['свадьб*', 'Какой вам запомнилась та свадьба?'],
  ['мой_сын моего_сына сынок сыночек сынишка', 'Каким был ваш сын в детстве?'],
  ['моя_дочь мою_дочь дочка дочку дочери доченька', 'Какой была ваша дочка в детстве?'],
  ['внук* внучк* внучат*', 'Что вы любите делать вместе с внуками?'],
  ['подруг* друзья друзей друзьями дружил* дружб* мой_друг моего_друга моим_другом с_другом', 'Как началась ваша дружба?'],
  ['школ* учительниц* учитель учителя учителем', 'Кого из учителей вы вспоминаете с теплом?'],
  ['сосед* соседк*', 'Какими были ваши соседи?'],
  ['дом дома доме дому домик* изба избе избу квартир* комнат*', 'Что было видно из окна вашего дома?'],
  ['сад сада саду садом яблон* огород* клумб*', 'Что ещё росло в саду? Кто за ним ухаживал?'],
  ['река реки реке реку рекой речк* озеро озера озере пруд пруда пруду', 'Как проходил летний день у воды?'],
  ['море моря морю морем', 'Каким вам запомнилось море?'],
  ['лес леса лесу лесом гриб* ягод*', 'Каким был лес, в который вы ходили?'],
  ['зима зимы зиме зиму зимой снег снега снегом снегу мороз* лыжи лыжах санки санках каток катке', 'Как вы любили проводить зимние дни?'],
  ['лето лета летом каникул*', 'Какое лето запомнилось вам больше других?'],
  ['праздник* новый_год рождеств* пасх* ёлка ёлку ёлке ёлки именин*', 'Как в вашей семье готовились к праздникам?'],
  ['пирог* пироги пекла пекли варень* блин* варила варили', 'Какое блюдо из детства вы помните до сих пор?'],
  ['играли играл играла игрушк* кукл* в_мяч', 'В какие игры вы играли в детстве?'],
  ['книг* читал* библиотек*', 'Какая книга вам особенно полюбилась?'],
  ['песн* пели пела пел гармон* музык* танц* гитар* баян*', 'Какие песни вы тогда пели?'],
  ['я_работал я_работала моя_работа моей_работе мою_работу работать на_пенси*', 'Что вам нравилось в вашей работе?'],
  ['институт* университет* училищ* техникум* студен* учиться', 'Каким было ваше студенческое время?'],
  ['поезд* путешеств* уехал уехала уехали переехал*', 'Что вы чувствовали, когда отправлялись в путь?'],
  ['деревн* село селе хутор* станиц*', 'Какой вам запомнилась ваша деревня?'],
  ['город города городе ленинград* петербург* москв* киев* минск*', 'Какие места в городе вы любили больше всего?'],
  ['собак* кошк* котён* котен* щен* лошад* корова корову коровы конь коня', 'Какими были ваши животные? Как их звали?'],
  ['письмо письма письмах писем открытк*', 'О чём вы писали в письмах?'],
  ['мечта мечты мечту мечтал*', 'О чём вы тогда мечтали больше всего?'],
  ['', 'Кто тогда был рядом с вами?'],
  ['', 'Что вы тогда чувствовали?'],
  ['', 'Что в этой истории вам особенно дорого?'],
]

const en: Question[] = [
  ['mother mothers mom mum mama mommy mummy', 'What was your mother like? What did she love?'],
  ['father fathers dad daddy papa', 'What kind of person was your father?'],
  ['parents', 'How did your parents meet?'],
  ['grandmother* grandma* granny nana', 'How do you remember your grandmother?'],
  ['grandfather* grandpa* granddad*', 'How do you remember your grandfather?'],
  ['sister sisters', 'What did you like to do together with your sister?'],
  ['brother brothers', 'What did you like to do together with your brother?'],
  ['husband husbands', 'How did you meet your husband?'],
  ['wife', 'How did you meet your wife?'],
  ['wedding*', 'How do you remember that wedding?'],
  ['my_son our_son', 'What was your son like as a child?'],
  ['my_daughter our_daughter', 'What was your daughter like as a child?'],
  ['grandson* granddaughter* grandchild*', 'What do you like to do together with your grandchildren?'],
  ['friend friends friendship', 'How did your friendship begin?'],
  ['school* teacher*', 'Which teacher do you remember warmly?'],
  ['neighbour* neighbor*', 'What were your neighbours like?'],
  ['house home cottage apartment room', 'What could you see from the window of your home?'],
  ['garden* orchard* apple*', 'What else grew in the garden? Who looked after it?'],
  ['river rivers lake lakes pond creek', 'What was a summer day by the water like?'],
  ['sea ocean beach seaside', 'How do you remember the sea?'],
  ['forest woods mushroom* berries', 'What was the forest like where you used to walk?'],
  ['winter* snow snowy sled* skiing skates', 'How did you like to spend winter days?'],
  ['summer* holidays vacation', 'Which summer do you remember more than others?'],
  ['christmas easter new_year birthday* celebrat*', 'How did your family get ready for celebrations?'],
  ['pie pies baked baking cooked cooking jam pancakes', 'Which dish from your childhood do you still remember?'],
  ['played toy toys doll dolls', 'What games did you play as a child?'],
  ['book books library reading', 'Which book did you come to love most?'],
  ['song songs sang sing singing music dance* dancing guitar piano', 'What songs did you sing back then?'],
  ['i_worked my_job my_work retired', 'What did you like about your work?'],
  ['university college student students studied', 'What were your student years like?'],
  ['train trains journey travel* moved', 'What did you feel when you set out?'],
  ['village villages countryside', 'How do you remember your village?'],
  ['city town london', 'Which places in the city did you love most?'],
  ['dog dogs cat cats horse horses cow cows puppy kitten', 'What were your animals like? What were their names?'],
  ['letter letters postcard*', 'What did you write about in your letters?'],
  ['dream dreams dreamed dreamt', 'What did you dream of most of all back then?'],
  ['', 'Who was with you at that time?'],
  ['', 'What did you feel then?'],
  ['', 'What in this story is especially dear to you?'],
]
export const QUESTIONS: Record<Language, Question[]> = { ru, en }

export const plain = (v: string) => v.toLowerCase().replaceAll('ё', 'е')
export const pattern = (clue: string) => new RegExp(`(?<!\\p{L})${plain(clue).replaceAll('_', '\\s+').replace('*', '\\p{L}*')}(?!\\p{L})`, 'gu')

/** Questions about what was mentioned, the latest first: an answer has just been about it. General ones are for a story without clues. */
export function fitting(speech: Speech, story: string, asked: string[]): string[] {
  const own = wordsOf(speech)
  if (own) return own.more.filter((q) => !asked.includes(q))
  const language = speech as Language
  const said = plain(story)
  const left = QUESTIONS[language].filter(([, ask]) => !asked.includes(ask))
  const place = (clues: string) => Math.max(-1, ...clues.split(' ').filter(Boolean).flatMap((c) => [...said.matchAll(pattern(c))].map((m) => m.index)))
  const near = left.map(([clues, ask]) => ({ ask, at: place(clues) })).filter((q) => q.at >= 0).sort((a, b) => b.at - a.at)
  return near.length ? near.map((q) => q.ask) : left.filter(([clues]) => !clues).map(([, ask]) => ask)
}
