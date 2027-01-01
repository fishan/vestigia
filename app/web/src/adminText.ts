/** The words of the operator panel. They are loaded only with the panel itself. */
const en = {
  title: 'Operator panel', lead: 'It shows how the server is doing. What people tell is never visible here.', enter: 'Enter the panel', closed: 'The panel closes after an hour without work. Entering is written down.',
  parts: { health: 'Health', statistics: 'Numbers', people: 'People', feedback: 'Test & ideas', deaths: 'Documents', journal: 'Log' }, refresh: 'Refresh', reason: 'Reason', reasonHint: 'The person will see it in their own log. Please write without names.', reasonStaff: 'It will stay in the log for good. Please write without names.', do: 'Do it', cancel: 'Cancel', done: 'Done, and written down.', none: 'None', never: 'not yet', of: 'of', free: 'free',
  health: {
    disk: 'Disk', states: { good: 'There is enough space', near: 'Space is running out', stopped: 'New recordings are not accepted: the disk is full' }, stops: 'Recording stops below', database: 'Database', files: 'Encrypted files',
    copy: 'Second copy in the cloud', off: 'It is not set up: all recordings are only on this server', copied: 'Copied', waiting: 'Waiting', since: 'since', damaged: 'Damaged', checked: 'Last comparison', noCheck: 'not yet: the first one comes a month after a recording',
    erasures: 'To be erased', here: 'on the server', cloud: 'in the cloud', work: 'Work in the background', queue: 'In the queue', held: 'paused', empty: 'The queue is empty', average: 'on average', failed: 'Not done', repeat: 'Repeat', repeatWhy: 'Repeat after a failure', attempts: 'attempts', did: 'Done in the last 24 hours', mail: 'Letters and sign-in in the last 24 hours', letters: 'Letters sent', lettersFailed: 'Letters not sent', knocks: 'Notifications not delivered', signIn: 'Failures of sign-in services',
    kinds: { follow: 'listening during a recording', listen: 'speech to text', read: 'reading ahead', think: 'names, places, and a question', note: 'notes of a conversation', ask: 'spoken questions', dictate: 'dictation', wake: 'waking the assistant', topic: 'subject of a conversation', copy: 'copy for listening' } as Record<string, string>,
  },
  numbers: {
    people: 'People', total: 'Accounts', fresh: 'New in 7 / 30 days', active: 'Active in 7 / 30 days', removed: 'Deleted since this count began', ways: 'How they sign in', email: 'Email', only_card: 'Only a paper card', terms: 'Accepted terms', noTerms: 'came before there were terms',
    volume: 'Stories and space', stories: 'Stories', voice: 'Hours of voice', space: 'Space taken', average: 'Average per person', p95: '95 of 100 people take less than', grown: 'Added in 7 / 30 days', languages: 'Languages of the stories',
    family: 'Families', bonds: 'Bonds between close people', questions: 'Questions to each other', answered: 'answered', circles: 'Shared memories', keepers: 'Keepers who have agreed', exports: 'Archives downloaded', corpus: 'Given of their own will', science: 'For science', ai_training: 'For training AI', agreement: 'agreement',
  },
  people: {
    invites: 'Invitations from the project', invitesLead: 'One link lets in one person and works for two weeks.', note: 'A short note for yourself, for example “test family 4”', issue: 'Make an invitation', link: 'Send this link. We cannot show it again.', copy: 'Copy the link', copied: 'Copied', revoke: 'Take back', states: { waiting: 'waiting', used: 'used', expired: 'expired', revoked: 'taken back' }, until: 'until',
    signals: 'Unusual use in 7 days', sent: 'sent', dropped: 'deleted right after it became text', full: 'days at the limit', open: 'Open the account', refused: 'Attempts turned away by the limits', quiet: 'Nothing unusual.',
    find: 'One account', findLead: 'Type the exact email or number of the account that the person has told you. There is no list of people here.', query: 'Email or account number', search: 'Find', created: 'Since', role: 'Role', roles: { participant: 'participant', moderator: 'checker', admin: 'operator' }, space: 'Space', stories: 'Stories', copy2: 'Second copy', fair: 'Fair use', paces: { usual: 'as usual', later: 'others go first today', paused: 'text waits a day' }, death: 'Report of death', deaths: { ALIVE: 'none', DEATH_REPORTED: 'sent', DEATH_VERIFIED: 'confirmed' },
    quota: 'Space, GB', change: 'Change the space', pause: 'Pause speech to text', resume: 'Resume speech to text', isPaused: 'Speech to text is paused', block: 'Block', unblock: 'Unblock', isBlocked: 'The account is blocked. The person can download the archive.', makeChecker: 'Make a checker', noChecker: 'No longer a checker',
    tester: 'Closed-test tools', testerYes: 'on', testerNo: 'off', makeTester: 'Make a tester', noTester: 'Remove from testers',
  },
  feedback: {
    inboxTitle: 'Anonymous feedback from testers', inboxEmpty: 'No messages yet.', kinds: { bug: 'Bug / awkward', idea: 'Idea' }, statuses: { new: 'New', done: 'Closed', promoted: 'Published as proposal' },
    page: 'Screen', devices: { phone: 'Phone', desktop: 'Computer' }, markDone: 'Mark handled', reopen: 'Reopen', promote: 'Publish for voting', remove: 'Delete',
    ideasTitle: 'Published improvement proposals', ideasLead: 'Testers see these on the “Improvement proposals” page and vote with “I need this”.', addIdea: 'Add proposal', ideaTitle: 'Title', ideaDesc: 'Short description (optional)', publish: 'Publish', votes: 'Votes',
    noticesTitle: 'Messages to testers inside the app', noticesLead: 'Every tester sees active messages right inside Vestigia until they press “Got it”. No emails are sent.', noticeText: 'Message for testers', sendNotice: 'Send to testers', noticesEmpty: 'No active messages.',
  },
  deaths: {
    lead: 'Compare the name and the dates in the document with the name shown beside it. Two people must agree. Opening the document is written down. Do not show anyone what you see here.', none: 'There are no reports.', report: 'Report', days: 'days left for the person to answer', reminders: 'Times we asked “Are you well?”', noDocument: 'There is no document yet', opens: 'The document can be opened from', checks: 'Agreed', verified: 'Confirmed by two people', look: 'Open the document', person: 'The person', save: 'Save the PDF', documentName: 'The document', good: 'Confirm the document', bad: 'Reject and ask for another', mine: 'You have confirmed it. The second person is needed.', goodWhy: 'The name and dates match',
  },
  journal: {
    whole: 'The log is whole: no line has been changed or removed.', broken: 'THE LOG IS DAMAGED, beginning with line', more: 'Show earlier', you: 'you', server: 'at the computer of the server', about: 'account',
    types: { PanelOpened: 'Entered the panel', EveryoneSignedOut: 'Everybody was signed out', AccountLookedUp: 'Looked up an account', QuotaChanged: 'Space changed', ListeningPaused: 'Speech to text paused', ListeningResumed: 'Speech to text resumed', AccountBlocked: 'Account blocked', AccountUnblocked: 'Account unblocked', RoleChanged: 'Role changed', TesterEnabled: 'Tester enabled', TesterDisabled: 'Tester disabled', InviteIssued: 'Invitation made', InviteRevoked: 'Invitation taken back', WorkRepeated: 'Work repeated', DeathDocumentOpened: 'Document of a death opened', DeathDocumentChecked: 'Document confirmed', DeathDocumentRefused: 'Document rejected' } as Record<string, string>,
  },
  units: { GB: 'GB', MB: 'MB', KB: 'KB', hour: 'h', min: 'min', sec: 's' },
}
export type AdminText = typeof en
const ru: AdminText = {
  title: 'Панель оператора', lead: 'Здесь видно, как себя чувствует сервер. То, что рассказывают люди, здесь не видно никогда.', enter: 'Войти в панель', closed: 'Панель закрывается через час без работы. Каждый вход записывается.',
  parts: { health: 'Здоровье', statistics: 'Цифры', people: 'Люди', feedback: 'Тест и идеи', deaths: 'Документы', journal: 'Журнал' }, refresh: 'Обновить', reason: 'Причина', reasonHint: 'Человек увидит её в своём журнале. Пишите без имён.', reasonStaff: 'Она останется в журнале навсегда. Пишите без имён.', do: 'Выполнить', cancel: 'Отмена', done: 'Сделано и записано в журнал.', none: 'Нет', never: 'ещё не было', of: 'из', free: 'свободно',
  health: {
    disk: 'Диск', states: { good: 'Места достаточно', near: 'Место заканчивается', stopped: 'Новые записи не принимаются: диск заполнен' }, stops: 'Запись остановится, если останется меньше', database: 'База данных', files: 'Зашифрованные файлы',
    copy: 'Вторая копия в облаке', off: 'Не настроена: все записи только на этом сервере', copied: 'Скопировано', waiting: 'Ждут отправки', since: 'с', damaged: 'Повреждено', checked: 'Последняя сверка', noCheck: 'ещё не было: первая через месяц после записи',
    erasures: 'Ждут стирания', here: 'на сервере', cloud: 'в облаке', work: 'Фоновая работа', queue: 'В очереди', held: 'на паузе', empty: 'Очередь пуста', average: 'в среднем', failed: 'Не получилось', repeat: 'Повторить', repeatWhy: 'Повтор после сбоя', attempts: 'попыток', did: 'Сделано за последние 24 часа', mail: 'Письма и вход за последние 24 часа', letters: 'Писем отправлено', lettersFailed: 'Писем не отправлено', knocks: 'Уведомлений не доставлено', signIn: 'Сбои сервисов входа',
    kinds: { follow: 'слушает во время записи', listen: 'речь в текст', read: 'читает заранее', think: 'имена, места и вопрос', note: 'конспект беседы', ask: 'вопросы голосом', dictate: 'диктовка', wake: 'пробуждение помощника', topic: 'тема беседы', copy: 'копия для прослушивания' },
  },
  numbers: {
    people: 'Люди', total: 'Аккаунтов', fresh: 'Новых за 7 / 30 дней', active: 'Активных за 7 / 30 дней', removed: 'Удалено с начала подсчёта', ways: 'Как входят', email: 'Почта', only_card: 'Только бумажная карточка', terms: 'Приняли условия', noTerms: 'пришли раньше условий',
    volume: 'Рассказы и место', stories: 'Рассказов', voice: 'Часов голоса', space: 'Занято', average: 'В среднем на человека', p95: '95 человек из 100 занимают не больше', grown: 'Прибавилось за 7 / 30 дней', languages: 'Языки рассказов',
    family: 'Семьи', bonds: 'Связей между близкими', questions: 'Вопросов друг другу', answered: 'с ответом', circles: 'Совместных воспоминаний', keepers: 'Согласившихся хранителей', exports: 'Скачано архивов', corpus: 'Отдано по доброй воле', science: 'Для науки', ai_training: 'Для нейросетей', agreement: 'соглашение',
  },
  people: {
    invites: 'Приглашения от проекта', invitesLead: 'Одна ссылка впускает одного человека и действует две недели.', note: 'Короткая пометка для себя, например «тестовая семья №4»', issue: 'Сделать приглашение', link: 'Отправьте эту ссылку. Показать её ещё раз мы не сможем.', copy: 'Скопировать ссылку', copied: 'Скопировано', revoke: 'Отозвать', states: { waiting: 'ожидает', used: 'использовано', expired: 'истекло', revoked: 'отозвано' }, until: 'до',
    signals: 'Необычное за 7 дней', sent: 'отправлено', dropped: 'удалено сразу после расшифровки', full: 'дней на пределе', open: 'Открыть аккаунт', refused: 'Попытки, которые остановили лимиты', quiet: 'Ничего необычного.',
    find: 'Один аккаунт', findLead: 'Введите точную почту или номер аккаунта, который назвал человек. Списка людей здесь нет.', query: 'Почта или номер аккаунта', search: 'Найти', created: 'С нами с', role: 'Роль', roles: { participant: 'участник', moderator: 'проверяющий', admin: 'оператор' }, space: 'Место', stories: 'Рассказов', copy2: 'Вторая копия', fair: 'Честное использование', paces: { usual: 'как обычно', later: 'сегодня после остальных', paused: 'расшифровка ждёт сутки' }, death: 'Сообщение о смерти', deaths: { ALIVE: 'нет', DEATH_REPORTED: 'прислано', DEATH_VERIFIED: 'подтверждено' },
    quota: 'Место, ГБ', change: 'Изменить место', pause: 'Приостановить расшифровку', resume: 'Возобновить расшифровку', isPaused: 'Расшифровка приостановлена', block: 'Заблокировать', unblock: 'Разблокировать', isBlocked: 'Аккаунт заблокирован. Архив человек скачать может.', makeChecker: 'Сделать проверяющим', noChecker: 'Больше не проверяющий',
    tester: 'Закрытый тест', testerYes: 'да', testerNo: 'нет', makeTester: 'Сделать тестером', noTester: 'Убрать из тестеров',
  },
  feedback: {
    inboxTitle: 'Анонимные отзывы тестеров', inboxEmpty: 'Отзывов пока нет.', kinds: { bug: 'Ошибка / неудобно', idea: 'Идея' }, statuses: { new: 'Новое', done: 'Закрыто', promoted: 'Вынесено на голосование' },
    page: 'Экран', devices: { phone: 'Телефон', desktop: 'Компьютер' }, markDone: 'Исправлено / закрыть', reopen: 'Вернуть в новые', promote: 'Вынести на голосование', remove: 'Удалить',
    ideasTitle: 'Предложения по улучшению (голосование)', ideasLead: 'Тестеры видят этот список на странице «Предложения по улучшению» и нажимают «Мне это нужно».', addIdea: 'Добавить предложение', ideaTitle: 'Название', ideaDesc: 'Короткое пояснение (если нужно)', publish: 'Опубликовать', votes: 'Голосов',
    noticesTitle: 'Сообщения тестерам в программу', noticesLead: 'Все тестеры увидят сообщение прямо в Vestigia, пока не нажмут «Понятно». Письма на почту не отправляются.', noticeText: 'Текст сообщения тестерам', sendNotice: 'Отправить в программу', noticesEmpty: 'Активных сообщений нет.',
  },
  deaths: {
    lead: 'Сравните имя и даты в документе с именем, которое появится рядом. Согласиться должны двое. Каждое открытие документа записывается. Никому не показывайте то, что здесь видите.', none: 'Сообщений нет.', report: 'Сообщение', days: 'дней осталось человеку на ответ', reminders: 'Сколько раз мы спросили «Всё ли хорошо?»', noDocument: 'Документа ещё нет', opens: 'Документ можно будет открыть с', checks: 'Согласны', verified: 'Подтверждено двумя людьми', look: 'Открыть документ', person: 'Человек', save: 'Сохранить PDF', documentName: 'Документ', good: 'Подтвердить документ', bad: 'Отклонить и попросить другой', mine: 'Вы подтвердили. Нужен второй человек.', goodWhy: 'Имя и даты совпадают',
  },
  journal: {
    whole: 'Журнал цел: ни одна строка не изменена и не удалена.', broken: 'ЖУРНАЛ ПОВРЕЖДЁН начиная со строки', more: 'Показать раньше', you: 'вы', server: 'за компьютером сервера', about: 'аккаунт',
    types: { PanelOpened: 'Вход в панель', EveryoneSignedOut: 'Все выведены из программы', AccountLookedUp: 'Поиск аккаунта', QuotaChanged: 'Изменено место', ListeningPaused: 'Расшифровка приостановлена', ListeningResumed: 'Расшифровка возобновлена', AccountBlocked: 'Аккаунт заблокирован', AccountUnblocked: 'Аккаунт разблокирован', RoleChanged: 'Изменена роль', TesterEnabled: 'Добавлен в тестеры', TesterDisabled: 'Убран из тестеров', InviteIssued: 'Сделано приглашение', InviteRevoked: 'Приглашение отозвано', WorkRepeated: 'Работа повторена', DeathDocumentOpened: 'Открыт документ о смерти', DeathDocumentChecked: 'Документ подтверждён', DeathDocumentRefused: 'Документ отклонён' },
  },
  units: { GB: 'ГБ', MB: 'МБ', KB: 'КБ', hour: 'ч', min: 'мин', sec: 'с' },
}
export const adminTexts = { en, ru }
