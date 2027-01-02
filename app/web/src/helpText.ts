/**
 * What each page explains about itself, right on the page. Only what is true today, in short sentences: a heading and its answer.
 * The words of buttons and section headings are the same as on the pages themselves.
 */
type Point = [about: string, words: string]
const topics = [
  'signIn', 'home', 'tell', 'answer', 'reply', 'talk', 'memories', 'stories', 'memory', 'heard',
  'language', 'circles', 'circle', 'people', 'person', 'ask', 'question', 'questions', 'about', 'life',
  'collections', 'legacy', 'settings', 'feedback', 'ideas', 'chat', 'farewell', 'admin',
] as const
export type Topic = (typeof topics)[number]
type Help = { title: string; close: string; of: Record<Topic, Point[]> }

export const helpEn: Help = {
  title: 'How it works', close: 'Got it',
  of: {
    signIn: [
      ['By email or a service', 'Enter your email and we will send a six-digit code, or sign in through one of the listed services. No password is needed.'],
      ['Without email', 'Press “Start without email” to get a “Paper card” with a pattern and 12 digits. Keep it safe, and you can always return with it.'],
      ['If you already have a card', 'Press “I have a card” and show it to the camera or enter the digits.'],
    ],
    home: [
      ['Quick start', 'Press “Start recording” and speak right away. When you stop, you can listen and choose whether it is a new story or an addition to an existing one.'],
      ['Nothing is missed', 'Questions waiting for your voice, unfinished conversations with the assistant, new answers, and fresh voices in shared memories appear right here.'],
      ['Who will hear it', 'Only you, until you open a story to someone yourself.'],
      ['If there is no internet', 'What you have said stays on this device and is sent to your archive as soon as there is a connection.'],
      ['Write to us', 'At the bottom of the page there is a “Write to us” form where you can write or speak a message directly to the developer.'],
    ],
    tell: [
      ['Title and description', 'You may write or dictate “What shall we call it?” and “What this story is about” before recording, or leave them empty and fill them in later.'],
      ['How to record', 'Press “Start recording” and speak. You can pause and continue at any time. When you have said everything, press “Finish”.'],
      ['Language of the story', 'Check “Language of the story” before starting so that your words are written down accurately.'],
      ['Where the story goes', 'Into your private archive. Only you hear it, until you open it to close people.'],
    ],
    answer: [
      ['Adding by voice', 'Press “Start recording” and speak as much as you like. Pauses and slips of the tongue are fine. When done, press “Finish”.'],
      ['What stays safe', 'Everything recorded before stays as it was: your new voice fragment joins it right below.'],
      ['If you change your mind', 'Press “Not now” to return without recording.'],
    ],
    reply: [
      ['How to answer', 'You can listen to the question above, then press “Start recording” and answer as you would speak to this person face to face. When finished, press “Finish”.'],
      ['Who will hear the answer', 'If the question is about a story already open to close people, they will hear the addition too. If it becomes a new story, you decide after recording whether to open it. “Answer with a new story” does both: the answer stays beside the question and begins a new story for the same people.'],
      ['Take your time', 'Pauses and slips of the tongue are fine. You can pause and continue at any moment.'],
      ['If now is not the time', 'Press “Not now”: the question will wait for you until you are ready.'],
    ],
    talk: [
      ['How it goes', 'Press “Start speaking”, name a subject, or write it below. The assistant listens, writes your words down, and asks the next question.'],
      ['Who asks', 'A program, not a person. It works on our own computers, and nothing is sent to other companies.'],
      ['If a question does not suit you', 'Ask for another one, or speak about what you want to.'],
      ['You can stop at any moment', 'Every answer is saved at once as part of your story. Press “That is all for today” and continue on any other day.'],
    ],
    memories: [
      ['Quick start', 'Press “Start recording” at the top to speak right away, then choose whether to save it as a new story or add it to an existing one.'],
      ['New story', '“Tell a story” opens a page with title and description fields. “Remember with the assistant” helps with gentle questions, and “Remember together” starts a shared family topic.'],
      ['My archive', '“Timeline of life” orders stories by year, “Collections” gathers them by theme, and “The archive in the future” keeps your wishes for heirs.'],
      ['Opened to me and My memories', '“Opened to me” holds stories shared by close people. “My memories” shows your latest stories, and “All my memories and search” opens the full list with search and statistics.'],
    ],
    stories: [
      ['Your stories at a glance', '“Your stories” at the top shows how many stories, hours of voice, questions, people, places, and years are in your archive.'],
      ['How to search', 'Write one word, or only its beginning, or press “Dictate”. The search looks through titles, years, themes, collections, and everything you have told. The recording of words dictated here is erased at once.'],
      ['Filters and themes', 'Choose only stories waiting for your answer, open to close people, or belonging to one theme. Stories “Without a theme” can be tagged right here under “Listeners, themes, collections”.'],
      ['Everything in one place', 'Each card shows length, questions, and listeners, and lets you open, add a voice part, or change access without leaving the list.'],
    ],
    memory: [
      ['The voice and the text', 'The voice is the main thing, and it never changes. Press “Read in words” to see or correct the text written down by the program.'],
      ['Listen to everything', 'If the story has questions or additions, press “Listen to everything”: the story, the questions, and the answers will follow one another by themselves. A question that was only written is read aloud by your device, if it can.'],
      ['What the colours mean', 'The story itself, answered questions from close people, assistant questions, and waiting questions each have their own colour shown in the legend at the top.'],
      ['Who may listen', 'Mark close people under “Who may listen”. They will hear the voice and see the text. Remove the mark, and the story closes for them.'],
      ['Story details', 'Under “Story details” you can change the title, year, description, themes, language, collections, and mark “Who else spoke in this story”. Under “Photographs for this story” you can attach up to 5 photographs with captions and years.'],
      ['Continue', 'At the top, under “Continue this story”, you can add another voice part or press “Remember with the assistant”. The assistant works only in that conversation and never in the story itself.'],
      ['Edit quickly', 'The pencil beside the title leads down to “Story details”. The button under the date shows who can listen and leads to “Who may listen”.'],
      ['A story out of a story', 'If an answer or an addition has become a story of its own, press “Make it a separate story” under it and record something or give it a name: only then does the story appear. The recording stays in its place, in a frame with the title and the description of the new story, and also begins that story. Nothing is copied.'],
      ['Into a ready story', 'On the page that “Make it a separate story” opens, you can also press “Choose a ready story”. The recording will be in both stories. “Take it out of this story” removes it from one of them, and it stays in the other.'],
      ['To answer with a new story', 'If a question deserves a whole story, press “Answer with a new story”. The answer will stand here beside the question and will also begin a story of its own.'],
      ['Something else has come to mind', 'Press “Begin a new story” under all the recordings. The new story will be linked with this one at once.'],
      ['Link ready stories', 'If two stories are about the same thing, press “Link with another story” under “Linked stories”, find the second one by any word, and press “Link”. There may be as many links as you like, and the stories themselves do not change. Close people see a link only if both stories are open to them. “Remove the link” erases nothing.'],
      ['Delete', 'A deleted story can be restored for two weeks. A conversation that is also in another story stays there.'],
    ],
    heard: [
      ['Whose story this is', 'It belongs to the person who tells it and has opened it to you. That person may close it at any time.'],
      ['How to listen', 'Press “Play” (▶). If reading is easier for you, press “Read in words” under the player. If the author attached photographs under “Photographs for this story”, tap any photo to view it full-screen.'],
      ['Listen to everything', 'If the story has questions or additions, press “Listen to everything”, and all parts will follow one another by themselves.'],
      ['Warmth and questions', 'The storyteller will see that you listened. Below the story you can “Thank the storyteller” or press “Ask about this story”.'],
    ],
    language: [
      ['What happens', 'The program listens to the story again in the language you have chosen, if you have let it write your words down. The old text stays until the new one is ready.'],
      ['What does not change', 'Your voice, the texts you have corrected, and the names, places, and dates you have confirmed.'],
      ['What goes away', 'Names, places, and years that the program has noted and you have not confirmed. It will look for them anew.'],
      ['If you choose “Another language”', 'The story stays as a voice, and close people hear it as before. The text a program wrote is removed, because it could not understand the words. The one you have corrected stays.'],
      ['Can I change it back?', 'Yes, on any day and as many times as you need.'],
    ],
    circles: [
      ['What this is', 'One topic for several close people. Everyone adds their voice whenever it suits them, without having to meet at the same time.'],
      ['How to begin', 'Write or dictate “What would you like to remember together?”, tick the close people, and press “Remember together”.'],
      ['Who hears it', 'Only the invited participants, and all of them hear one another.'],
      ['Whose recordings they are', 'Each person owns their own recordings. Everything you say stays in your archive, and only you can delete it.'],
    ],
    circle: [
      ['How to take part', 'Press “Add my voice” to tell what you remember, or “Ask somebody” to ask a participant a question.'],
      ['Questions', 'Everyone in the shared memory sees the question and hears the answer.'],
      ['If someone joins later', 'What you said before opens to a newcomer only if you agree.'],
      ['If you leave', 'Your recordings stay in your archive, and the others will no longer hear them here.'],
    ],
    people: [
      ['How to add close people', 'Use “Invite someone close” to send a personal link or QR code, or show your “Be friends with me” QR card to someone next to you.'],
      ['Your close people', 'Tap any person under “Your close people” to see their stories, open yours to them, or write a private note about who they are.'],
      ['Latest questions only', 'Only the newest waiting questions and fresh answers stand here so the page stays tidy. Press “Questions and answers” for the full history with search.'],
    ],
    person: [
      ['What is here', 'Everything you have opened to each other, their “About this close person” card and “Family tree” if shared, and all questions between you.'],
      ['Your note', 'Add or speak a short description under their name: only you see it.'],
      ['How to open a story', 'Tick stories under “Your stories”. Clear the tick, and the story closes for this person.'],
      ['If you remove this person', 'Under “Remove from close people” you can part ways. Everyone keeps their own stories.'],
    ],
    ask: [
      ['Ask with your voice', 'Press “Ask with my voice” to record a question of up to two minutes. You can listen to it before sending, and it is also transcribed to text.'],
      ['Or write it', 'You can type a question or dictate it under “Or write your question”, or pick an example below.'],
      ['When the answer comes', 'The person answers when it suits them, and the answer appears on your first page and in “Close people”.'],
    ],
    question: [
      ['What is on this page', 'The question at the top (with its voice player if asked aloud) and the answer below it.'],
      ['If there is no answer yet', 'If you asked it, you can wait or press “Put the question away”. If it was asked to you, press “Answer with your voice”.'],
      ['The whole story', '“Open the whole story” beside “Read in words” leads to the story where the answer is. While there is no answer, it leads to the story the question is about.'],
    ],
    questions: [
      ['Two tabs', 'Switch between “Questions for me” and “My questions” at the top. Coloured badges show how many new questions or new answers await you.'],
      ['Search and filters', 'Write or dictate a word under “Find a question”, filter by status, or tap the name of one close person.'],
      ['New events', 'Waiting incoming questions are marked “New question”, and replies you have not listened to yet are marked “New answer”.'],
    ],
    about: [
      ['Three tabs in one place', 'Switch between “About me”, “Timeline of life”, and “Family tree” right at the top without cluttering the menu.'],
      ['Your name, photographs, and greeting', 'Press “Change name” on your card, add up to 5 photographs under “Your photographs” with captions and years, and choose “Make main” so your portrait appears in “Close people” and “Family tree”. You can also record a “Voice greeting” and press “Dictate” in any field.'],
      ['Family tree', 'Switch between “Ancestors on top”, “Roots at bottom”, and “By generations”. Tap any person to see their parents, children, siblings, and spouses right around them, or press “+ Add relative” to grow the tree step by step. Spread two fingers on the screen to make the cards larger. Under “Show my tree”, tick close people to share it as a layer, save an image with “Save image”, or create a temporary link.'],
      ['If you dictated and left', 'If the field was empty, your words are saved there by themselves. Otherwise they are not lost: they wait under the field where you said them. Press “Insert” there, or “Delete the recording”. This page shows all of them under “What you have dictated and not saved yet”, and “Open that place” takes you to the right field.'],
      ['Who sees this page', 'Choose visibility under “Who sees this page”. The family tree has its own list of people, and the same place says who sees it. Press “View as close people see it” to preview it.'],
    ],
    life: [
      ['Where the years come from', 'From “When did it happen?” on each story page and from dates in “About me”. Tap any decade at the top to jump straight to it.'],
      ['People and places', 'Tap any name or place below to see every story where they appear.'],
      ['Stories without a year', 'They wait separately at the bottom: type or dictate a year, a decade, or your age such as “I was 8”.'],
    ],
    collections: [
      ['What a collection is', 'A themed book of stories, for example for grandchildren or about your home. One story can be in several collections at once.'],
      ['Who hears it', 'Anyone you tick under “Who may listen” hears every story in the collection, including stories added later.'],
      ['Settings and taking apart', 'Under “Collection settings” you can rename it or dictate a description. “Take the collection apart” keeps all your stories safe.'],
    ],
    legacy: [
      ['What this is for', 'Choose “The keeper of the archive” you trust and record your wishes for what should happen to your stories in the future.'],
      ['Words for the keeper', 'Write them or press “Dictate”. Only you can see them for now.'],
      ['Does anything open now?', 'No. Choosing a keeper opens no stories, and nothing happens automatically.'],
      ['Can I change my mind?', 'Yes, on any day. Only your last saved wishes count.'],
    ],
    settings: [
      ['Language and text', 'At the top under “Language and text”, set the language of the pages, the language you tell stories in, whether new stories are written down in words, and letters. Your name is edited on “About me”.'],
      ['Appearance', 'Under “Appearance”, pick one of six colour themes, text size, or press “Choose another font”. Changes apply immediately on this device.'],
      ['Ways to sign in', 'Keep at least two ways under “Ways to sign in” so you never lose access to your archive.'],
      ['Archive in the future', 'Under “The archive in the future: who inherits your memories”, choose a keeper and record your wishes for the future.'],
      ['Space in the archive', 'The block “Space in the archive” shows how many hours of stories will still fit. We will remind you before a recording when little is left.'],
      ['Take everything with you', 'Under “Take everything with you”, download your whole archive in one file at any time, free of charge.'],
      ['Advanced and technical settings', 'At the bottom before account deletion, open “Advanced and technical settings” for “My own AI”, “Where you are signed in”, and “What happened in your account”.'],
    ],
    feedback: [
      ['What the developer sees', 'Your message goes without your name, email, or stories.'],
      ['You can dictate it', 'Press “Dictate”, check the text above, and press “Send without my name”. While Vestigia is being developed, your voice goes with the text, and the developer may recognise you by it. Clear the tick “Send my voice too” to send only the text.'],
      ['What happens next', 'Bug reports are fixed directly, and ideas can be published on the “Improvement proposals” page so everyone in the test can vote on them.'],
    ],
    ideas: [
      ['What is on this page', 'Suggestions for making Vestigia easier and better, gathered during the closed test.'],
      ['How to vote', 'Press “I need this” on the ideas that matter most to you. Press again to take your vote back.'],
      ['Have your own idea?', 'Send it through “Message the developer” at the bottom of any page.'],
    ],
    chat: [
      ['What gets sent', 'Only the text of the stories you tick. Recordings of your voice always stay in Vestigia.'],
      ['Link or text', '“Make a link” creates a temporary link that works for 7 days. If your chat does not open links, choose “Give the text”.'],
      ['How to close access', 'Any active link can be closed right away under “Links that work now” at the bottom of this page.'],
    ],
    farewell: [
      ['What happens if you report', 'We write to the person themselves for a whole month. If it is a mistake, one press cancels everything.'],
      ['Checking the document', 'After a month, two trusted checkers verify the official document. Nothing in the archive opens or disappears automatically.'],
      ['If it was a mistake', 'You can withdraw your message right here at any time before verification.'],
    ],
    admin: [
      ['The panel is blind', 'Only totals, health metrics, and messages without names appear here: never emails or story contents. Only a message that its author dictated to the developer can be heard.'],
      ['Every action is logged', 'Account changes require a reason and are recorded both in the operator log and in the user’s own log.'],
    ],
  },
}

export const helpRu: Help = {
  title: 'Как это работает', close: 'Понятно',
  of: {
    signIn: [
      ['По почте или через сервис', 'Введите почту, и мы пришлём код из шести цифр, либо войдите через один из сервисов. Пароль не нужен.'],
      ['Без почты', 'Нажмите «Начать без почты», чтобы получить «Бумажная карточка» с узором и 12 цифрами. Сохраните её, и вы всегда сможете вернуться.'],
      ['Если карточка уже есть', 'Нажмите «У меня есть карточка» и покажите её камере или введите цифры.'],
    ],
    home: [
      ['Быстрое начало', 'Нажмите «Начать запись» и сразу говорите. После остановки можно послушать запись и выбрать, новый это рассказ или дополнение к существующему.'],
      ['Ничего не пропустите', 'Здесь появляются вопросы, ждущие вашего ответа, незаконченные беседы, новые ответы близких и свежее в совместных воспоминаниях.'],
      ['Кто это услышит', 'Только вы, пока сами не откроете рассказ кому-то ещё.'],
      ['Если нет интернета', 'Всё сказанное останется на этом устройстве и уйдёт в ваш архив, как только появится связь.'],
      ['Написать нам', 'Внизу страницы есть форма «Написать нам»: можно написать или продиктовать сообщение прямо разработчику.'],
    ],
    tell: [
      ['Название и описание', 'До начала записи можно написать или надиктовать «Как его назовём?» и «О чём этот рассказ», а можно оставить пустым и заполнить потом.'],
      ['Как записать', 'Нажмите «Начать запись» и говорите. Можно ставить паузу и продолжать. Когда всё сказано, нажмите «Закончить».'],
      ['Язык рассказа', 'Проверьте «Язык рассказа» перед началом, чтобы ваши слова записались правильно.'],
      ['Куда попадёт рассказ', 'В ваш личный архив. Его слышите только вы, пока не откроете близким.'],
    ],
    answer: [
      ['Дополнение голосом', 'Нажмите «Начать запись» и добавьте всё, что вспомнилось. Паузы и оговорки не страшны. Когда закончите, нажмите «Закончить».'],
      ['Прежние записи на месте', 'Всё сказанное раньше остаётся нетронутым: новый фрагмент встаёт сразу ниже в этом же рассказе.'],
      ['Если передумали', 'Нажмите «Не сейчас», чтобы вернуться без записи.'],
    ],
    reply: [
      ['Как ответить', 'Сначала можно послушать вопрос в плеере выше, затем нажмите «Начать запись» и отвечайте так, как сказали бы при встрече. Когда всё сказано, нажмите «Закончить».'],
      ['Кто услышит ответ', 'Если вопрос о рассказе, который уже открыт близким, они услышат и это дополнение. Если ответ станет новым рассказом, вы сами решите после записи, открывать ли его. «Ответить новым рассказом» делает и то и другое: ответ остаётся рядом с вопросом и начинает новый рассказ для тех же людей.'],
      ['Можно не торопиться', 'Паузы и оговорки не страшны. В любой момент можно нажать паузу и продолжить позже.'],
      ['Если сейчас неудобно', 'Нажмите «Не сейчас»: вопрос никуда не пропадёт и подождёт вас.'],
    ],
    talk: [
      ['Как идёт беседа', 'Нажмите «Начать говорить», назовите тему или напишите её ниже. Помощник слушает, записывает ваши слова и задаёт следующий вопрос.'],
      ['Кто спрашивает', 'Программа, а не человек. Она работает на наших компьютерах, и другим компаниям ничего не отправляется.'],
      ['Если вопрос не подходит', 'Попросите другой или говорите о том, о чём хочется.'],
      ['Остановиться можно в любую минуту', 'Каждый ответ сразу сохраняется как часть вашего рассказа. Нажмите «На сегодня всё» и продолжите в другой день.'],
    ],
    memories: [
      ['Быстрое начало', 'Вверху страницы нажмите «Начать запись» и сразу говорите, а после остановки решите, новый это рассказ или дополнение к старому.'],
      ['Новый рассказ', '«Рассказать историю» открывает запись с названием и описанием. «Вспомнить с помощником» помогает вопросами, а «Вспоминать вместе» открывает общую тему с близкими.'],
      ['Мой архив', '«Линия жизни» расставляет рассказы по годам, «Коллекции» собирают их по темам, а «Архив на будущее» хранит ваши пожелания для наследников.'],
      ['Открыто мне и Мои воспоминания', 'В блоке «Открыто мне» лежат рассказы близких, а в «Мои воспоминания» стоят ваши последние записи. Полный список со статистикой и поиском открывается кнопкой «Все мои воспоминания и поиск».'],
    ],
    stories: [
      ['Статистика вверху', 'Блок «Ваши рассказы» показывает, сколько рассказов, времени голоса, вопросов, людей, мест и лет собрано в архиве.'],
      ['Как искать', 'Напишите одно слово, его начало или нажмите «Продиктовать». Поиск смотрит названия, годы, темы, коллекции и всё, что вы рассказали. Запись слов, надиктованных здесь, сразу стирается.'],
      ['Фильтры и темы', 'Можно оставить только рассказы, ждущие ответа, открытые близким или по одной теме. Рассказам «Без темы» её можно дать прямо здесь: нажмите «Кому открыть, темы и коллекции».'],
      ['Всё под рукой', 'В каждой карточке видны длительность, вопросы и слушатели: можно сразу открыть рассказ, дополнить голосом или изменить доступ.'],
    ],
    memory: [
      ['Голос и текст', 'Главное здесь голос, и он не меняется никогда. Нажмите «Прочитать словами», чтобы увидеть или поправить текст, который записала программа.'],
      ['Прослушать всё', 'Если в рассказе есть вопросы или дополнения, нажмите «Прослушать всё»: рассказ, вопросы и ответы прозвучат друг за другом сами. Вопрос, который был только написан, прочитает вслух ваше устройство, если умеет.'],
      ['Что значат цвета', 'У самого рассказа, отвеченных вопросов близких, вопросов помощника и ждущих ответа свои цвета: подсказка стоит вверху страницы.'],
      ['Кто может слушать', 'Отметьте близких в разделе «Кто может слушать». Они услышат голос и увидят текст. Снимете отметку, и рассказ закроется.'],
      ['Детали рассказа', 'В блоке «Детали рассказа» меняются название, годы, описание, темы, язык, коллекции и отметка «Кто ещё участвовал в рассказе». В блоке «Фотографии к рассказу» можно приложить до 5 снимков с подписью и годом.'],
      ['Продолжить', 'Вверху, в блоке «Продолжить», можно дополнить рассказ или нажать «Вспомнить с помощником». Помощник работает только в этой беседе, в самом рассказе его нет.'],
      ['Быстро поправить', 'Карандаш рядом с названием ведёт вниз, к деталям рассказа. Кнопка под датой показывает, кому рассказ открыт, и ведёт к разделу «Кто может слушать».'],
      ['Рассказ из рассказа', 'Если ответ или дополнение превратились в целую историю, нажмите под ними «Сделать отдельным рассказом» и что-нибудь запишите или дайте ему название: только тогда рассказ появится. Запись останется на месте, в рамке с названием и описанием нового рассказа, и станет его началом. Ничего не копируется.'],
      ['В готовый рассказ', 'На странице, которую открывает «Сделать отдельным рассказом», можно нажать «Выбрать готовый рассказ». Запись будет стоять в обоих рассказах. «Убрать из этого рассказа» убирает её из одного, в другом она остаётся.'],
      ['Ответить новым рассказом', 'Если вопрос достоин целой истории, нажмите «Ответить новым рассказом». Ответ будет стоять здесь рядом с вопросом и станет началом отдельного рассказа.'],
      ['Вспомнилось что-то ещё', 'Нажмите «Начать новый рассказ» под всеми записями. Новый рассказ сразу будет связан с этим.'],
      ['Связать готовые рассказы', 'Если два рассказа об одном и том же, нажмите в блоке «Связанные рассказы» кнопку «Связать с другим рассказом», найдите второй по любому слову и нажмите «Связать». Связей может быть сколько угодно, рассказы при этом не меняются. Близкие увидят связь, только если им открыты оба рассказа. Кнопка «Убрать связь» ничего не стирает.'],
      ['Удалить', 'Удалённый рассказ можно вернуть в течение двух недель. Разговор, который есть и в другом рассказе, там и останется.'],
    ],
    heard: [
      ['Чей это рассказ', 'Он принадлежит тому, кто рассказывает и открыл его вам. Автор может закрыть его в любой день.'],
      ['Как слушать', 'Нажмите «Слушать» (▶). Если вам легче читать, нажмите «Прочитать словами» под плеером. Если автор приложил снимки в блоке «Фотографии к рассказу», нажмите на любое фото, чтобы открыть его крупно.'],
      ['Прослушать всё', 'Если в рассказе есть вопросы или дополнения, нажмите «Прослушать всё», и все части прозвучат друг за другом сами.'],
      ['Благодарность и вопросы', 'Рассказчик увидит, что вы послушали. Ниже можно «Поблагодарить за рассказ» или нажать «Спросить об этом рассказе».'],
    ],
    language: [
      ['Что произойдёт', 'Программа послушает рассказ заново, уже на выбранном языке, если вы разрешили записывать его словами. Прежний текст останется, пока не готов новый.'],
      ['Что не изменится', 'Ваш голос, тексты, которые вы исправили, а также имена, места и даты, которые вы подтвердили.'],
      ['Что исчезнет', 'Имена, места и годы, которые отметила программа, а вы не подтвердили. Она поищет их заново.'],
      ['Если выбрать «Другой язык»', 'Рассказ останется голосом, и близкие услышат его, как и раньше. Текст, который записала программа, уберётся: слов этого языка она не поняла. Исправленный вами останется.'],
      ['Можно ли вернуть как было?', 'Да, язык можно изменить в любой день и сколько угодно раз.'],
    ],
    circles: [
      ['Что это такое', 'Одна тема на нескольких близких. Каждый добавляет свой голос, когда ему удобно, собираться одновременно не нужно.'],
      ['Как начать', 'Напишите или надиктуйте «О чём хочется вспомнить вместе?», отметьте близких и нажмите «Вспоминать вместе».'],
      ['Кто это слышит', 'Только приглашённые участники, и все они слышат друг друга.'],
      ['Чьи это записи', 'Того, кто говорит. Сказанное вами хранится в вашем архиве, и удалить его можете только вы.'],
    ],
    circle: [
      ['Как участвовать', 'Нажмите «Добавить свой голос», чтобы рассказать своё, или «Задать вопрос», чтобы спросить кого-то из участников.'],
      ['Вопросы', 'Вопрос видят все участники, и ответ слышат тоже все.'],
      ['Если кто-то придёт позже', 'Сказанное вами раньше откроется новому участнику, только если вы согласны.'],
      ['Если выйти', 'Ваши записи останутся в вашем архиве, но другие больше не смогут их слушать здесь.'],
    ],
    people: [
      ['Как добавить близких', 'Нажмите «Пригласить близкого», чтобы отправить ссылку или показать QR-код, либо откройте карточку «Подружиться со мной».'],
      ['Ваши близкие', 'Нажмите на любого человека в списке «Ваши близкие», чтобы слушать его рассказы, открывать ему свои и оставить личную заметку о нём.'],
      ['Только свежие вопросы', 'Здесь показываются только самые свежие вопросы и новые ответы, чтобы страница не превращалась в длинную ленту. Вся история и поиск открываются по кнопке «Вопросы и ответы».'],
    ],
    person: [
      ['Что здесь собрано', 'Рассказы в разделе «Открыто мне», страница «О близком» и «Древо рода» (если человек их открыл), а также все вопросы между вами.'],
      ['Ваша заметка', 'Под именем можно написать или надиктовать короткое описание: его видите только вы.'],
      ['Как открыть рассказ', 'Отметьте нужные рассказы в разделе «Ваши рассказы». Снимете отметку, и рассказ закроется.'],
      ['Если убрать из близких', 'Внизу в блоке «Убрать из близких» можно прекратить обмен. У каждого останутся свои рассказы.'],
    ],
    ask: [
      ['Спросить голосом', 'Нажмите «Спросить голосом», чтобы записать вопрос до двух минут. Перед отправкой его можно послушать, а программа переведёт его в текст.'],
      ['Или написать', 'Можно ввести или надиктовать вопрос в блоке «Или напишите вопрос», либо выбрать готовый пример ниже. Если вопрос надиктован, близкий услышит и ваш голос.'],
      ['Когда придёт ответ', 'Человек ответит, когда ему будет удобно, и ответ появится на первой странице и в разделе «Близкие».'],
    ],
    question: [
      ['Что на этой странице', 'Сам вопрос сверху (сразу с плеером, если он задан голосом) и ответ на него ниже.'],
      ['Если ответа пока нет', 'Если спрашивали вы, можно подождать или нажать «Убрать вопрос». Если вопрос задали вам, нажмите «Ответить голосом».'],
      ['Весь рассказ', '«Открыть весь рассказ» рядом с «Прочитать словами» ведёт в рассказ, где стоит ответ. Пока ответа нет, кнопка ведёт в рассказ, о котором спросили.'],
    ],
    questions: [
      ['Две вкладки', 'Переключайтесь между «Вопросы ко мне» и «Мои вопросы» вверху страницы. Цветные бейджи сразу показывают, сколько новых вопросов или ответов ждут вас.'],
      ['Поиск и фильтры', 'Напишите или надиктуйте слово в строке «Найти вопрос», отберите по статусу или нажмите имя конкретного близкого.'],
      ['Бейджи нового', 'Новые входящие вопросы отмечены «Новый вопрос», а непрослушанные ответы близких отмечены «Новый ответ».'],
    ],
    about: [
      ['Три вкладки в одном месте', 'Переключайтесь между «О себе», «Линия жизни» и «Древо рода» прямо вверху страницы.'],
      ['Имя, фотографии и приветствие', 'Нажмите «Изменить имя» на визитке, загрузите до 5 снимков в блоке «Ваши фотографии» с подписью и годом и выберите «Сделать главным», чтобы портрет появился в списке «Близкие» и в «Древо рода». Также можно записать «Голосовое приветствие» и в любом поле нажать «Продиктовать».'],
      ['Древо рода', 'Переключайтесь между «Предки сверху», «Корни снизу» и «По поколениям». Нажмите на любого человека, чтобы сразу увидеть рядом его родителей, детей, братьев, сестёр и супругов, или нажмите «+ Добавить родственника», чтобы шаг за шагом растить древо. Раздвиньте два пальца на экране, чтобы карточки стали крупнее. В блоке «Показать моё древо» отметьте близких для показа и слоёв родни, сохраните схему кнопкой «Скачать картинку» или создайте временную ссылку.'],
      ['Если надиктовали и ушли', 'Если поле было пустым, ваши слова сохранятся в нём сами. Если нет, они не пропадут: они ждут под тем полем, где вы их сказали. Нажмите там «Вставить» или «Удалить запись». Все такие слова видны и здесь, в блоке «Вы надиктовали, но ещё не сохранили», а кнопка «Открыть это место» приведёт к нужному полю.'],
      ['Кто видит эту страницу', 'Настройте видимость в блоке «Кто видит эту страницу». У древа рода свой список близких, и здесь же написано, кто его видит. Нажмите «Посмотреть глазами близких», чтобы проверить, как всё выглядит.'],
    ],
    life: [
      ['Откуда берутся годы', 'Из строки «Когда это было?» на странице рассказа и из дат в «О себе». Нажмите на десятилетие вверху, чтобы быстро перейти к нему.'],
      ['Люди и места', 'Нажмите на любое имя или место ниже, чтобы увидеть все связанные рассказы.'],
      ['Рассказы без года', 'Они стоят отдельно внизу: напишите или надиктуйте год, десятилетие или возраст, например «мне было 8 лет».'],
    ],
    collections: [
      ['Что такое коллекция', 'Тематическая подборка рассказов, например для внуков или о доме. Один рассказ может входить в несколько коллекций.'],
      ['Кто её слышит', 'Кого вы отметите в разделе «Кто может слушать», тот услышит все рассказы коллекции и те, что вы добавите позже.'],
      ['Настройки и разбор', 'В блоке «Настройки коллекции» можно поменять название и надиктовать описание. При «Разобрать коллекцию» все рассказы остаются в вашем архиве.'],
    ],
    legacy: [
      ['Для чего это', 'Выберите «Хранитель архива», которому доверяете, и укажите пожелания, что делать с архивом в будущем.'],
      ['Слова хранителю', 'Напишите их или нажмите «Продиктовать». Пока их видите только вы.'],
      ['Откроется ли что-то сейчас?', 'Нет. Выбор хранителя ничего ему не открывает, и само собой ничего не происходит.'],
      ['Можно ли передумать?', 'Да, в любой день. Действуют только последние сохранённые пожелания.'],
    ],
    settings: [
      ['Язык и текст', 'Вверху в блоке «Язык и текст» задаются язык страниц, язык рассказов, записывать ли новые рассказы словами, и письма сообщества. Ваше имя меняется на странице «О себе».'],
      ['Внешний вид', 'В блоке «Внешний вид» выбираются одна из шести цветовых тем, размер текста или кнопка «Выбрать другой шрифт». Всё меняется сразу на этом устройстве.'],
      ['Способы входа', 'Лучше иметь хотя бы два способа в блоке «Способы входа», чтобы никогда не потерять доступ к архиву.'],
      ['Архив на будущее', 'В блоке «Архив на будущее: кому передать воспоминания» можно выбрать хранителя архива и записать пожелания на будущее.'],
      ['Место в архиве', 'Блок «Место в архиве» показывает, на сколько часов рассказов ещё хватит места. Когда его останется мало, мы напомним перед записью.'],
      ['Забрать всё с собой', 'В блоке «Забрать всё с собой» весь архив скачивается одним файлом в любое время и бесплатно.'],
      ['Дополнительные и технические настройки', 'Внизу перед удалением аккаунта скрыты «Моя нейросеть», «Где вы вошли» и «Что происходило в вашем аккаунте».'],
    ],
    feedback: [
      ['Что видит разработчик', 'Ваше сообщение приходит без вашего имени, почты и рассказов.'],
      ['Можно продиктовать', 'Нажмите «Продиктовать», проверьте текст и нажмите «Отправить без имени». Пока идёт разработка, вместе с текстом уходит и ваш голос, по нему вас могут узнать. Снимите отметку «Отправить и мой голос», и уйдёт только текст.'],
      ['Что будет дальше', 'Ошибки исправляются сразу, а удачные идеи разработчик выносит на страницу «Предложения по улучшению», чтобы за них могли проголосовать все участники теста.'],
    ],
    ideas: [
      ['Что это за страница', 'Здесь собраны идеи, как сделать Vestigia удобнее и лучше во время закрытого теста.'],
      ['Как голосовать', 'Нажмите «Мне это нужно» на тех предложениях, которые важны именно вам. Повторное нажатие снимает голос.'],
      ['Есть своя идея?', 'Пришлите её через кнопку «Сообщить разработчику» внизу любой страницы.'],
    ],
    chat: [
      ['Что передаётся чату', 'Только текст тех рассказов, которые вы сами отметили. Записи вашего голоса всегда остаются в Vestigia.'],
      ['Ссылка или текст', '«Сделать ссылку» создаёт временную ссылку на 7 дней. Если ваш чат не умеет открывать ссылки, выберите «Передать текст».'],
      ['Как закрыть доступ', 'Любую открытую ссылку можно закрыть в любую минуту в разделе «Действующие ссылки» внизу этой страницы.'],
    ],
    farewell: [
      ['Что происходит после сообщения', 'Мы месяц пишем самому человеку. Если это ошибка, он отменяет всё одним нажатием.'],
      ['Проверка документа', 'Спустя месяц два проверяющих смотрят официальный документ. Рассказы при этом сами собой не открываются и не исчезают.'],
      ['Если это ошибка', 'Отозвать своё сообщение можно прямо на этой странице в любой момент до подтверждения.'],
    ],
    admin: [
      ['Панель слепая', 'Здесь видны только общие числа, состояние сервера и сообщения без имён: ни почт, ни текстов рассказов. Послушать можно только сообщение, которое его автор сам надиктовал разработчику.'],
      ['Каждое действие записывается', 'Любое изменение аккаунта требует причины и попадает и в журнал панели, и в журнал самого пользователя.'],
    ],
  },
}
