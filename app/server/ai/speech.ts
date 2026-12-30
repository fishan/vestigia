/**
 * The languages people can tell their stories in. They do not depend on the language of the pages.
 * `ask`, `begin`, `more`, and `openings` are written by people and asked when the model has nothing suitable to say.
 */
type Words = { english: string; /** Parakeet does not know it, so Gemma itself has to listen. */ gemma?: true; ask: string; begin: string; more: string[]; openings: string[] }

const words = {
  de: {
    english: 'German', ask: 'Worüber möchten Sie sprechen?', begin: 'Womit würden Sie diese Geschichte beginnen?',
    more: ['Wer war damals bei Ihnen?', 'Wie ging es danach weiter?', 'Was ist Ihnen an dieser Geschichte besonders lieb?'],
    openings: ['Was ist Ihre allererste Erinnerung?', 'Wie waren Ihre Eltern, als Sie klein waren?', 'Was haben Sie als Kind gern gespielt?', 'Wie wurden in Ihrer Familie Feste gefeiert?', 'Wovon haben Sie in Ihrer Jugend geträumt?', 'Welchen Ort würden Sie Ihren Enkeln gern zeigen?'],
  },
  fr: {
    english: 'French', ask: 'De quoi aimeriez-vous parler ?', begin: 'Par quoi commenceriez-vous cette histoire ?',
    more: ['Qui était avec vous à ce moment-là ?', 'Que s’est-il passé ensuite ?', 'Qu’est-ce qui vous est le plus cher dans cette histoire ?'],
    openings: ['Quel est votre tout premier souvenir ?', 'Comment étaient vos parents quand vous étiez petit ?', 'À quoi jouiez-vous dans votre enfance ?', 'Comment fêtait-on les fêtes dans votre famille ?', 'De quoi rêviez-vous dans votre jeunesse ?', 'Quel lieu aimeriez-vous montrer à vos petits-enfants ?'],
  },
  es: {
    english: 'Spanish', ask: '¿De qué le gustaría hablar?', begin: '¿Por dónde empezaría esta historia?',
    more: ['¿Quién estaba con usted en aquel momento?', '¿Qué pasó después?', '¿Qué es lo que más aprecia de esta historia?'],
    openings: ['¿Cuál es su primer recuerdo?', '¿Cómo eran sus padres cuando usted era pequeño?', '¿A qué jugaba de niño?', '¿Cómo se celebraban las fiestas en su familia?', '¿Con qué soñaba en su juventud?', '¿Qué lugar le gustaría enseñar a sus nietos?'],
  },
  it: {
    english: 'Italian', ask: 'Di che cosa le piacerebbe parlare?', begin: 'Da dove comincerebbe questa storia?',
    more: ['Chi era con lei in quel momento?', 'Che cosa è successo dopo?', 'Che cosa le è più caro in questa storia?'],
    openings: ['Qual è il suo primissimo ricordo?', 'Com’erano i suoi genitori quando lei era piccolo?', 'A che cosa giocava da bambino?', 'Come si festeggiava nella sua famiglia?', 'Che cosa sognava in gioventù?', 'Quale luogo vorrebbe mostrare ai suoi nipoti?'],
  },
  pt: {
    english: 'Portuguese', ask: 'De que gostaria de falar?', begin: 'Por onde começaria esta história?',
    more: ['Quem estava consigo nessa altura?', 'O que aconteceu depois?', 'O que lhe é mais querido nesta história?'],
    openings: ['Qual é a sua primeira memória?', 'Como eram os seus pais quando era pequeno?', 'A que brincava em criança?', 'Como se celebravam as festas na sua família?', 'Com que sonhava na juventude?', 'Que lugar gostaria de mostrar aos seus netos?'],
  },
  nl: {
    english: 'Dutch', ask: 'Waarover wilt u praten?', begin: 'Waar zou u dit verhaal beginnen?',
    more: ['Wie was er toen bij u?', 'Hoe ging het daarna verder?', 'Wat is u in dit verhaal het dierbaarst?'],
    openings: ['Wat is uw allereerste herinnering?', 'Hoe waren uw ouders toen u klein was?', 'Welke spelletjes speelde u als kind?', 'Hoe werden de feestdagen in uw familie gevierd?', 'Waar droomde u van in uw jeugd?', 'Welke plek zou u uw kleinkinderen willen laten zien?'],
  },
  pl: {
    english: 'Polish', ask: 'O czym chciałoby się dziś porozmawiać?', begin: 'Od czego zaczyna się ta historia?',
    more: ['Kto był wtedy obok?', 'Co było dalej?', 'Co w tej historii jest najdroższe?'],
    openings: ['Jakie jest najwcześniejsze wspomnienie z dzieciństwa?', 'Jacy byli rodzice w tamtych czasach?', 'W co bawiły się wtedy dzieci?', 'Jak w rodzinie obchodzono święta?', 'O czym marzyło się w młodości?', 'Jakie miejsce warto pokazać wnukom?'],
  },
  uk: {
    english: 'Ukrainian', ask: 'Про що вам хочеться поговорити?', begin: 'З чого ви почали б цю розповідь?',
    more: ['Хто був тоді поруч із вами?', 'Що було далі?', 'Що в цій історії вам найдорожче?'],
    openings: ['Який ваш найперший спогад?', 'Якими були ваші батьки, коли ви були малими?', 'У які ігри ви гралися в дитинстві?', 'Як у вашій родині святкували свята?', 'Про що ви мріяли в молодості?', 'Яке місце ви хотіли б показати онукам?'],
  },
  ro: {
    english: 'Romanian', ask: 'Despre ce ați vrea să vorbim?', begin: 'Cu ce ați începe această poveste?',
    more: ['Cine era atunci lângă dumneavoastră?', 'Ce s-a întâmplat după aceea?', 'Ce vă este cel mai drag în această poveste?'],
    openings: ['Care este prima dumneavoastră amintire?', 'Cum erau părinții dumneavoastră când erați mic?', 'Ce jocuri jucați în copilărie?', 'Cum se sărbătorea în familia dumneavoastră?', 'La ce visați în tinerețe?', 'Ce loc ați vrea să le arătați nepoților?'],
  },
  sv: {
    english: 'Swedish', ask: 'Vad skulle du vilja prata om?', begin: 'Var skulle du börja den här berättelsen?',
    more: ['Vem var med dig då?', 'Vad hände sedan?', 'Vad i den här berättelsen är dig kärast?'],
    openings: ['Vilket är ditt allra första minne?', 'Hur var dina föräldrar när du var liten?', 'Vilka lekar lekte du som barn?', 'Hur firade ni högtider i din familj?', 'Vad drömde du om när du var ung?', 'Vilken plats skulle du vilja visa dina barnbarn?'],
  },
  da: {
    english: 'Danish', ask: 'Hvad har du lyst til at tale om?', begin: 'Hvor ville du begynde denne historie?',
    more: ['Hvem var sammen med dig dengang?', 'Hvad skete der bagefter?', 'Hvad i denne historie har du kærest?'],
    openings: ['Hvad er dit allerførste minde?', 'Hvordan var dine forældre, da du var lille?', 'Hvilke lege legede du som barn?', 'Hvordan holdt I højtider i din familie?', 'Hvad drømte du om i din ungdom?', 'Hvilket sted ville du gerne vise dine børnebørn?'],
  },
  nb: {
    english: 'Norwegian', gemma: true, ask: 'Hva har du lyst til å snakke om?', begin: 'Hvor ville du begynt denne historien?',
    more: ['Hvem var sammen med deg den gangen?', 'Hva skjedde etterpå?', 'Hva i denne historien er deg kjærest?'],
    openings: ['Hva er ditt aller første minne?', 'Hvordan var foreldrene dine da du var liten?', 'Hvilke leker lekte du som barn?', 'Hvordan feiret dere høytider i familien din?', 'Hva drømte du om i ungdommen?', 'Hvilket sted skulle du gjerne vist barnebarna dine?'],
  },
  fi: {
    english: 'Finnish', ask: 'Mistä haluaisit jutella?', begin: 'Mistä aloittaisit tämän tarinan?',
    more: ['Kuka oli silloin kanssasi?', 'Mitä sen jälkeen tapahtui?', 'Mikä tässä tarinassa on sinulle rakkainta?'],
    openings: ['Mikä on ihan ensimmäinen muistosi?', 'Millaisia vanhempasi olivat, kun olit pieni?', 'Mitä leikkejä leikit lapsena?', 'Miten perheessäsi juhlittiin?', 'Mistä unelmoit nuorena?', 'Minkä paikan haluaisit näyttää lapsenlapsillesi?'],
  },
  kk: {
    english: 'Kazakh', gemma: true, ask: 'Не туралы әңгімелескіңіз келеді?', begin: 'Бұл әңгімені неден бастар едіңіз?',
    more: ['Ол кезде қасыңызда кім болды?', 'Содан кейін не болды?', 'Осы әңгімеде сізге ең қымбаты не?'],
    openings: ['Ең алғашқы естелігіңіз қандай?', 'Сіз кішкентай кезде ата-анаңыз қандай еді?', 'Бала кезіңізде қандай ойындар ойнадыңыз?', 'Отбасыңызда мерекелерді қалай тойлайтын едіңіздер?', 'Жас кезіңізде нені армандадыңыз?', 'Немерелеріңізге қай жерді көрсеткіңіз келеді?'],
  },
} satisfies Record<string, Words>

/** `und` is any other language: the voice is kept and heard, but nobody here can write it down or talk about it yet. */
export type Speech = 'en' | 'ru' | 'und' | keyof typeof words
export const SPEECH = ['en', 'ru', ...Object.keys(words), 'und'] as [Speech, ...Speech[]]
/** Whether the assistant can be asked to listen at all. */
export const understands = (s: { config: { assistant: boolean } }, language: Speech) => s.config.assistant && language !== 'und'
/** For English and Russian there are longer lists of their own. */
export const wordsOf = (language: Speech): Words | null => (language in words ? (words as Record<string, Words>)[language]! : null)
export const englishName = (language: Speech) => wordsOf(language)?.english ?? (language === 'ru' ? 'Russian' : 'English')
/** What can be told here: the languages of Parakeet, and the others if Gemma is allowed to listen. */
export const speechHere = (ai: { gemmaListens: boolean }) => SPEECH.filter((l) => ai.gemmaListens || !wordsOf(l)?.gemma)
