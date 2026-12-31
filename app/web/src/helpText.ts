/**
 * What each page explains about itself, right on the page. Only what is true today, in short sentences: a heading and its answer.
 * The words of buttons are the same as on the buttons themselves.
 */
type Point = [about: string, words: string]
const topics = ['home', 'tell', 'talk', 'memories', 'stories', 'memory', 'heard', 'language', 'circles', 'circle', 'people', 'person', 'ask', 'about', 'life', 'collections', 'legacy', 'settings'] as const
export type Topic = (typeof topics)[number]
type Help = { title: string; close: string; of: Record<Topic, Point[]> }

export const helpEn: Help = {
  title: 'How it works', close: 'Got it',
  of: {
    home: [
      ['Where to begin', 'Choose “Tell with your voice” and speak the way you would speak to someone close. A minute is enough for a first story.'],
      ['Who will hear it', 'Only you, until you open the story to someone yourself.'],
      ['Questions from close people', 'They appear on this page. You can answer by voice, on any day that suits you.'],
      ['If there is no internet', 'What you have said stays on this device and is sent to your archive as soon as there is a connection.'],
    ],
    tell: [
      ['How to record', 'Press “Start recording” and speak. You can be silent, pause, and go on. When you have said everything, press “Finish”.'],
      ['What if I misspeak?', 'Just go on. The voice is kept as it is, and you can always add to the story later.'],
      ['The language', 'Before you begin, check the language of the story. It helps the assistant write your words down correctly.'],
      ['Where the story goes', 'Into your archive. Only you hear it, until you open it to others.'],
    ],
    talk: [
      ['How it goes', 'Name a topic or simply start speaking. The assistant listens, writes your words down, and asks the next question.'],
      ['Who asks', 'A program, not a person. It works on our own computers, and nothing is sent to other companies.'],
      ['If a question does not suit you', 'Ask for another one, or speak about what you want to.'],
      ['You can stop at any moment', 'Every answer is saved at once as part of your story. The conversation can be continued on another day.'],
    ],
    memories: [
      ['A new story', '“Tell with your voice” starts recording at once. “Remember with the assistant” helps you with questions.'],
      ['Your stories', 'The latest ones are here. All of them, with a search, are on the page “All my memories and search”.'],
      ['Opened to you', 'These are stories of people close to you. Their authors decide who hears them.'],
      ['By years and by themes', 'The lifeline puts stories in the order of years. Collections gather them by theme, for example for grandchildren.'],
    ],
    stories: [
      ['How to search', 'Write one word, or only its beginning. The search looks at titles, years, themes, collections, and everything you have told, if it is written down as text.'],
      ['How to see only some', 'Choose, for example, those that wait for your answer or those that only you can hear.'],
      ['How to choose by theme', 'Press a theme at the top or in a story, and only the stories about it stay. Press it again to see them all. Stories “Without a theme” can be given one right here: press “Listeners, themes, collections”.'],
      ['What the entries show', 'How long the story is, who asks about it, and to whom it is open. Everything can be changed right here, without leaving the page.'],
    ],
    memory: [
      ['The voice and the text', 'The voice is the main thing, and it never changes. A program writes the text, so there may be mistakes. You can correct them or leave them.'],
      ['Who hears this story', 'Mark people under “Who may listen”. They will hear the voice and see the text. Remove the mark, and the story closes for them.'],
      ['What the colours mean', 'The story itself, questions of close people, questions of the assistant, and those that wait for an answer have colours of their own. They are named at the top of the story.'],
      ['What themes are for', 'They are words such as Childhood or Our home, by which you find the story later. Press the ones that fit, or add your own. Only you see them. To give several stories to someone, there are collections.'],
      ['How to add something', 'Record one more fragment by voice. It joins this story, and what was said before stays as it is.'],
      ['If you delete it', 'You can bring it back within two weeks. After that it is erased for good.'],
    ],
    heard: [
      ['Whose story this is', 'It belongs to the person who tells it and has opened it to you. That person may close it at any time.'],
      ['How to listen', 'Press “Play”. If reading is easier for you, open the text under the voice. If there is no text yet, the voice is always there.'],
      ['What the storyteller will see', 'That you have listened or read. You can also send a sign of warmth or ask a question.'],
    ],
    language: [
      ['What happens', 'The assistant listens to the story again in the language you have chosen, if you have let it listen. The old text stays until the new one is ready.'],
      ['What does not change', 'Your voice, the texts you have corrected, and the names, places, and dates you have confirmed.'],
      ['What goes away', 'The guesses of the assistant that you have not confirmed, and its unanswered question. It will think of them anew.'],
      ['If you choose “Another language”', 'The story stays as a voice, and close people hear it as before. The text a program wrote is removed, because it could not understand the words. The one you have corrected stays.'],
      ['Can I change it back?', 'Yes, on any day and as many times as you need.'],
    ],
    circles: [
      ['What this is', 'One topic for several people. Everyone tells it by voice, when it suits them. Nobody has to come at the same time.'],
      ['How to begin', 'Write what you would like to remember, choose close people, and press “Remember together”. They will see the invitation.'],
      ['Who hears it', 'Only those who take part, and all of them hear one another.'],
      ['Whose recordings they are', 'Each person’s own. What you say is kept in your archive, and only you can delete it.'],
    ],
    circle: [
      ['How to take part', 'Press “Add my voice” and tell what you remember. You can do it as many times as you like.'],
      ['Questions', 'Everyone sees a question, and everyone hears the answer.'],
      ['If someone joins later', 'What you said before opens to that person only if you agree.'],
      ['If you leave', 'Your recordings stay in your archive, and the others can no longer hear them. You no longer hear theirs here either.'],
    ],
    people: [
      ['How to invite someone', 'Show the pattern to a person next to you or send the link. It is for one person and works for two weeks.'],
      ['What close people can do', 'Ask you questions and hear the stories you have opened to them. They do not see your other stories.'],
      ['Your questions', 'Ask by voice or in writing. The person will answer when it suits them, and the answer comes here.'],
    ],
    person: [
      ['What is here', 'What you have opened to each other, and the questions between the two of you.'],
      ['How to open a story', 'Mark it under “Your stories”. Remove the mark, and it closes.'],
      ['Your description', 'Only you see it. It helps you remember who is who.'],
      ['If you remove this person', 'You will no longer hear each other’s stories. The stories themselves stay with their authors.'],
    ],
    ask: [
      ['How to ask', 'By voice, up to two minutes, or in writing. You can listen to your question before you send it.'],
      ['When the answer comes', 'When the person is ready to tell. You will see it on the first page.'],
      ['Who will hear it', 'The person who answers decides that.'],
    ],
    about: [
      ['What this page is for', 'It tells your children, your grandchildren, and their children who you are. Fill in only what you want to.'],
      ['You do not have to type', 'Press “Speak it aloud”, and the assistant will write your words down. Check them and save. Your voice is kept until you decide yourself.'],
      ['The family tree', 'Generations of your family from top to bottom. Press a person to see the stories in which their name is heard. If a relative uses Vestigia, link them to your close person, and the card will lead to their page.'],
      ['Who sees it', 'You choose it on the page “About me”, under “Who sees this page”. There you can also look at it through the eyes of close people.'],
    ],
    life: [
      ['Where the years come from', 'From what you write under “When did it happen?” on the page of a story. A year, a decade, or your age will do, for example “I was 8”.'],
      ['If you do not remember exactly', 'Write it roughly. You can correct it on any day.'],
      ['Stories without a year', 'They are not lost: they stand separately and wait until you write when it was.'],
    ],
    collections: [
      ['What a collection is', 'A few stories together, like a book for your grandchildren. The stories stay in your archive, and one story may be in several collections.'],
      ['Who hears it', 'Those you mark will hear all its stories, and also those you add later.'],
      ['If you take it apart', 'The stories stay with you. They close for those who heard them only through this collection.'],
    ],
    legacy: [
      ['What this is for', 'You choose a person you trust with your archive and write down what you want to be done with it.'],
      ['Words for the keeper', 'Write them or say them aloud. The assistant will write down what you have said, and you can also leave your voice. Before that we will ask you to confirm that it is you.'],
      ['Does anything open now?', 'No. Your choice opens nothing to that person, and nobody but you sees your letter.'],
      ['Can I change my mind?', 'Yes, on any day. Only what was saved last counts.'],
    ],
    settings: [
      ['Not to lose your archive', 'Add a second way to sign in. If something happens to the first one, you will still come in.'],
      ['The language of the pages and of the stories', 'They are two different things. You can read the pages in one language and tell stories in another.'],
      ['Take everything with you', 'The whole archive can be downloaded in one file at any time, free of charge. It opens without Vestigia and without the internet.'],
      ['Your devices', 'If you signed in on someone else’s device, you can sign out of it from here.'],
      ['Why it asks whether it is you', 'When stories are to leave Vestigia: the whole archive, a link or a text for a chat, a connected AI. So nobody who picks up your telephone can send them away. Closing a link or removing an AI needs nothing.'],
    ],
  },
}

export const helpRu: Help = {
  title: 'Как это работает', close: 'Понятно',
  of: {
    home: [
      ['С чего начать', 'Нажмите «Рассказать голосом» и говорите так, как говорили бы близкому человеку. Для первого рассказа хватит и минуты.'],
      ['Кто это услышит', 'Только вы, пока сами не откроете рассказ кому-то ещё.'],
      ['Вопросы от близких', 'Они появляются на этой странице. Ответить можно голосом, в любой удобный день.'],
      ['Если нет интернета', 'Всё сказанное останется на этом устройстве и уйдёт в ваш архив, как только появится связь.'],
    ],
    tell: [
      ['Как записать', 'Нажмите «Начать запись» и говорите. Можно молчать, делать паузы и продолжать. Когда всё сказано, нажмите «Закончить».'],
      ['А если оговориться?', 'Просто говорите дальше. Голос сохраняется как есть, а дополнить рассказ можно в любой день.'],
      ['Язык рассказа', 'Перед началом посмотрите, верно ли он выбран. Так помощник правильно запишет ваши слова.'],
      ['Куда попадёт рассказ', 'В ваш архив. Его слышите только вы, пока не откроете другим.'],
    ],
    talk: [
      ['Как идёт беседа', 'Назовите тему или просто начните рассказывать. Помощник слушает, записывает ваши слова и задаёт следующий вопрос.'],
      ['Кто спрашивает', 'Программа, а не человек. Она работает на наших компьютерах, и другим компаниям ничего не отправляется.'],
      ['Если вопрос не подходит', 'Попросите другой или говорите о том, о чём хочется.'],
      ['Остановиться можно в любую минуту', 'Каждый ответ сразу сохраняется как часть вашего рассказа. Продолжить беседу можно в другой день.'],
    ],
    memories: [
      ['Новый рассказ', '«Рассказать голосом» сразу начинает запись. «Вспомнить с помощником» помогает вопросами.'],
      ['Ваши рассказы', 'Здесь стоят последние. Все сразу, вместе с поиском, на странице «Все мои воспоминания и поиск».'],
      ['Открыто мне', 'Это рассказы ваших близких. Кто их слышит, решают сами авторы.'],
      ['По годам и по темам', 'Линия жизни ставит рассказы по порядку лет. Коллекции собирают их по темам, например для внуков.'],
    ],
    stories: [
      ['Как искать', 'Напишите одно слово или только его начало. Поиск смотрит названия, годы, темы, коллекции и всё, что вы рассказали, если это уже записано текстом.'],
      ['Как увидеть только часть', 'Выберите, например, те, что ждут вашего ответа, или те, что слышите только вы.'],
      ['Как выбрать по теме', 'Нажмите тему вверху или в самом рассказе, и останутся только рассказы о ней. Нажмите ещё раз, и вернутся все. Рассказам «Без темы» её можно дать прямо здесь: нажмите «Кому открыть, темы и коллекции».'],
      ['Что показано у рассказа', 'Сколько он длится, кто о нём спрашивает и кому он открыт. Всё это можно изменить прямо здесь, не уходя со страницы.'],
    ],
    memory: [
      ['Голос и текст', 'Главное здесь голос, и он не меняется никогда. Текст записывает программа, поэтому в нём бывают ошибки. Их можно исправить, а можно и оставить.'],
      ['Кто слышит этот рассказ', 'Отметьте людей в разделе «Кто может слушать». Они услышат голос и увидят текст. Снимете отметку, и рассказ для них закроется.'],
      ['Что значат цвета', 'У самого рассказа, вопросов близких, вопросов помощника и тех, что ждут ответа, свои цвета. Они подписаны вверху рассказа.'],
      ['Зачем нужны темы', 'Это слова вроде «Детство» или «Наш дом», по которым рассказ потом легко найти. Нажмите подходящие или добавьте свою. Видите их только вы. А чтобы передать несколько рассказов кому-то, есть коллекции.'],
      ['Как что-то добавить', 'Запишите голосом ещё один фрагмент. Он встанет в этот же рассказ, а сказанное раньше останется как было.'],
      ['Если удалить', 'Две недели рассказ можно вернуть. Потом он стирается навсегда.'],
    ],
    heard: [
      ['Чей это рассказ', 'Он принадлежит тому, кто рассказывает и открыл его вам. Автор может закрыть его в любой день.'],
      ['Как слушать', 'Нажмите «Слушать». Если вам легче читать, откройте текст под записью. Если текста пока нет, голос есть всегда.'],
      ['Что увидит рассказчик', 'Что вы послушали или прочитали. Ещё можно передать ему тёплый знак или задать вопрос.'],
    ],
    language: [
      ['Что произойдёт', 'Помощник послушает рассказ заново, уже на выбранном языке, если вы разрешили ему слушать. Прежний текст останется, пока не готов новый.'],
      ['Что не изменится', 'Ваш голос, тексты, которые вы исправили, а также имена, места и даты, которые вы подтвердили.'],
      ['Что исчезнет', 'Догадки помощника, которых вы не подтвердили, и его вопрос без ответа. Он подумает над ними заново.'],
      ['Если выбрать «Другой язык»', 'Рассказ останется голосом, и близкие услышат его, как и раньше. Текст, который записала программа, уберётся: слов этого языка она не поняла. Исправленный вами останется.'],
      ['Можно ли вернуть как было?', 'Да, язык можно изменить в любой день и сколько угодно раз.'],
    ],
    circles: [
      ['Что это такое', 'Одна тема на нескольких человек. Каждый рассказывает своим голосом, когда ему удобно. Собираться в одно время не нужно.'],
      ['Как начать', 'Напишите, о чём хочется вспомнить, выберите близких и нажмите «Вспоминать вместе». Они увидят приглашение.'],
      ['Кто это слышит', 'Только участники, и все они слышат друг друга.'],
      ['Чьи это записи', 'Того, кто говорит. Сказанное вами хранится в вашем архиве, и удалить его можете только вы.'],
    ],
    circle: [
      ['Как участвовать', 'Нажмите «Добавить свой голос» и расскажите, что помните. Так можно делать сколько угодно раз.'],
      ['Вопросы', 'Вопрос видят все участники, и ответ слышат тоже все.'],
      ['Если кто-то придёт позже', 'Сказанное вами раньше откроется этому человеку, только если вы согласны.'],
      ['Если выйти', 'Ваши записи останутся в вашем архиве, но другие больше не смогут их слушать. Вы тоже перестанете слышать их здесь.'],
    ],
    people: [
      ['Как пригласить', 'Покажите узор тому, кто рядом, или отправьте ссылку. Она для одного человека и работает две недели.'],
      ['Что смогут близкие', 'Задавать вам вопросы и слушать рассказы, которые вы им открыли. Других ваших рассказов они не видят.'],
      ['Ваши вопросы', 'Спросите голосом или напишите. Человек ответит, когда ему будет удобно, и ответ придёт сюда.'],
    ],
    person: [
      ['Что здесь собрано', 'Всё, что вы открыли друг другу, и вопросы между вами.'],
      ['Как открыть рассказ', 'Отметьте его в разделе «Ваши рассказы». Снимете отметку, и он закроется.'],
      ['Ваше описание', 'Его видите только вы. Оно помогает помнить, кто кем приходится.'],
      ['Если убрать из близких', 'Вы больше не сможете слушать рассказы друг друга. Сами рассказы останутся у своих авторов.'],
    ],
    ask: [
      ['Как спросить', 'Голосом, до двух минут, или написать. Перед отправкой свой вопрос можно послушать.'],
      ['Когда придёт ответ', 'Когда человек будет готов рассказать. Вы увидите ответ на первой странице.'],
      ['Кто его услышит', 'Это решает тот, кто отвечает.'],
    ],
    about: [
      ['Зачем эта страница', 'Она расскажет детям, внукам и их детям, кто вы. Заполняйте только то, что хочется.'],
      ['Печатать не обязательно', 'Нажмите «Надиктовать голосом», и помощник запишет ваши слова. Проверьте их и сохраните. Голос хранится, пока вы сами не решите.'],
      ['Древо рода', 'Поколения вашей семьи сверху вниз. Нажмите на человека, и увидите рассказы, где звучит его имя. Если родственник сам есть в Vestigia, отметьте его среди близких, и карточка приведёт на его страницу.'],
      ['Кто это видит', 'Это выбирается на странице «О себе», в разделе «Кто видит эту страницу». Там же можно посмотреть на неё глазами близких.'],
    ],
    life: [
      ['Откуда берутся годы', 'Из строки «Когда это было?» на странице рассказа. Подойдёт год, десятилетие или возраст, например «мне было 8 лет».'],
      ['Если точно не помните', 'Напишите примерно. Поправить можно в любой день.'],
      ['Рассказы без года', 'Они не теряются: стоят отдельно и ждут, когда вы напишете, в какие годы это было.'],
    ],
    collections: [
      ['Что такое коллекция', 'Несколько рассказов вместе, как книга для внуков. Сами рассказы остаются в вашем архиве, и один рассказ может быть в нескольких коллекциях.'],
      ['Кто её слышит', 'Кого вы отметите, тот услышит все рассказы коллекции и те, что вы добавите потом.'],
      ['Если её разобрать', 'Рассказы останутся у вас. Для тех, кто слышал их только через эту коллекцию, они закроются.'],
    ],
    legacy: [
      ['Для чего это', 'Вы выбираете человека, которому доверяете свой архив, и записываете, что с ним сделать.'],
      ['Слова хранителю', 'Напишите их или скажите голосом. Помощник запишет сказанное, а голос можно оставить. Перед этим мы попросим подтвердить, что это вы.'],
      ['Откроется ли что-то сейчас?', 'Нет. Ваш выбор ничего этому человеку не открывает, и слова хранителю видите только вы.'],
      ['Можно ли передумать?', 'Да, в любой день. Действует то, что сохранено последним.'],
    ],
    settings: [
      ['Чтобы не потерять архив', 'Добавьте второй способ входа. Если с первым что-то случится, вы всё равно войдёте.'],
      ['Язык страниц и язык рассказов', 'Это разные вещи. Страницы можно читать на одном языке, а рассказывать на другом.'],
      ['Забрать всё с собой', 'Весь архив скачивается одним файлом в любое время и бесплатно. Он открывается без Vestigia и без интернета.'],
      ['Ваши устройства', 'Если вы входили на чужом устройстве, выйти на нём можно отсюда.'],
      ['Почему программа спрашивает, вы ли это', 'Когда рассказы уходят из Vestigia: весь архив, ссылка или текст для чата, подключённая нейросеть. Так никто, взяв ваш телефон, не отправит их наружу. Закрыть ссылку или отключить нейросеть можно без этого.'],
    ],
  },
}
