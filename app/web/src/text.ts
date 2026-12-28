const en = {
  languageName: 'English',
  signIn: {
    title: 'Welcome', lead: 'Enter your email and we will send you a code. No password is needed.', with: 'Sign in with', or: 'or by email',
    email: 'Your email', send: 'Send me a code', codeTitle: 'Check your email',
    codeLead: 'We sent a six-digit code to', code: 'Code from the letter', enter: 'Sign in',
    again: 'Send another code', other: 'Use a different address', sentAgain: 'A new code is on its way.',
  },
  join: {
    title: 'You have been here before', lead: 'There is already an account with this email address. Sign in the way you did before, and we will add the email to it.', separate: 'That is not mine, create a new account',
  },
  card: {
    noEmail: 'no email?', start: 'Start without email', helper: 'Helping someone close to you? Open this page on their phone or tablet and press this button there.', have: 'I have a card',
    title: 'Your card', lead: 'If you change your phone or sign out, this card will let you back in. Print it or copy it by hand.',
    keep: 'Keep it with your important papers and do not show it to strangers: anyone who has it can sign in.', saved: 'I have kept the card', print: 'Print', byHand: 'No printer? Copy the 12 digits onto paper.',
    signInTitle: 'Sign in with a card', signInLead: 'Show your card to the camera of this device. There is nothing to type.', signInScanned: 'We have recognised your card. Press the button to sign in.',
    show: 'Show the card to the camera', type: 'I have only the digits', typeLast: 'Type the last 4 digits', last: 'The last 4 digits on the card', groups: ['The first 4 digits', 'The next 4 digits', 'The last 4 digits'], again: 'Start again',
    scanning: 'Hold the card so that the square pattern is in the picture.', scanSlow: 'Move the card a little closer or further away, and make sure there is enough light.', noCamera: 'The camera does not open here. Please type the digits.', back: 'Another way to sign in',
    missing: 'You do not have a card yet. Without it you will not be able to return if something happens to this device.', make: 'Make a card',
    waiting: 'You told us that your card is lost. You can make a new one from', notYou: 'If this was not you, or the card has been found, press the button.', ready: 'You can now make a new card. The old one will stop working.', found: 'I still have the card',
    lost: 'I have lost my card', name: 'Paper card', renew: 'Make a new one', states: { unsaved: 'Not written down yet', saved: 'You have one', lost: 'Lost' } as Record<string, string>,
  },
  welcome: { title: 'How should we address you?', lead: 'You can use your real name or any other. You can change it later.', next: 'Continue' },
  home: { hello: 'Hello', signOut: 'Sign out', archive: 'Memories', settings: 'Settings', lead: 'What would you like to tell today?', notSent: 'A story from this device has not reached the archive yet. Please wait a little. If you sign out now, it will stay here until you sign in again.' },
  memories: {
    title: 'My memories', byVoice: 'Tell with your voice', onVideo: 'Record a video', empty: 'Your stories will appear here. Start with any of them, even the shortest one.',
    untitled: 'Untitled story', onlyYou: 'Only you can see and hear it.', back: 'Back to all memories', download: 'Download', remove: 'Delete', removeHint: 'A deleted story can be brought back for two weeks.',
    deleted: 'Recently deleted', erased: 'Will be gone after', restore: 'Restore', onTheWay: 'Stories being sent',
  },
  tell: {
    audio: 'Tell your story', video: 'Tell your story on camera', lead: 'Speak as you would to someone dear to you. Take your time: pauses are fine, and you can stop and go on.',
    start: 'Start recording', back: 'Not now', pause: 'Pause', resume: 'Go on', finish: 'Finish', listening: 'We are listening', paused: 'Paused. Rest as long as you like.',
    quiet: 'We can hardly hear you. Please come closer or speak a little louder.', another: 'Another idea',
    thanks: 'Thank you for the story', sending: 'The story is safe on this device and is on its way to your archive.', saved: 'The story is in your archive. Only you can hear it.',
    waiting: 'The story is safe on this device. We will send it as soon as we can.', name: 'What shall we call it?', nameExample: 'Grandmother’s garden', nameHint: 'You may leave it empty and name it later.', done: 'Done',
    interrupted: 'The recording was interrupted, but everything you said before that is kept.', deviceFull: 'There is no space left on this device. Everything you said before that is kept.',
    allowMicrophone: 'The browser does not let us hear you. Please allow the microphone next to the page address and press the button again.', allowCamera: 'The browser does not let us use the camera. Please allow the camera and microphone next to the page address and press the button again.',
    noMicrophone: 'We could not find a microphone on this device.', noCamera: 'We could not find a camera with a microphone on this device. You can tell the story with your voice.',
    busyDevice: 'Another program is using the microphone or camera. Please close it and try again.', cannotRecord: 'This browser cannot record. Please open the page in a recent version of Chrome, Edge, Firefox, or Safari.',
    ideas: ['What is the very first thing you remember?', 'What were your parents like when you were small?', 'Describe the home where you grew up. What did it smell like, and what could you see from the window?', 'What was nature like where you lived as a child?', 'Tell about a meeting that you still remember warmly.', 'What did you dream of when you were young?', 'Which day would you gladly live through once more?', 'What would you like to say to those who come after you?'],
  },
  profile: {
    title: 'Profile', displayName: 'Name others will see', name: 'Your full name', nameHint: 'Only you can see it. You may leave it empty.',
    language: 'Language', letters: 'Letters about community decisions', off: 'Never', important: 'Only important ones', weekly: 'Once a week', save: 'Save', saved: 'Saved',
  },
  devices: { title: 'Where you are signed in', current: 'this device', end: 'Sign out', since: 'since', signOut: 'Sign out here' },
  log: {
    title: 'What happened in your account', lead: 'Only you can see this list.', more: 'Show earlier',
    types: { UserJoined: 'You joined Vestigia', SignedIn: 'Signed in', SignedOut: 'Signed out on a device', ProfileChanged: 'Profile changed', SignInMethodAdded: 'A way to sign in was added', SignInMethodRemoved: 'A way to sign in was removed', EmailChanged: 'Email changed', MemoryCreated: 'A story was saved', MemoryUpdated: 'A story was changed', MemoryDeleted: 'A story was deleted', MemoryRestored: 'A story was restored', MemoryErased: 'A story was erased for good', CardMade: 'A card was made', CardLost: 'The card was reported lost', CardFound: 'The card was found' } as Record<string, string>,
  },
  ways: {
    title: 'Ways to sign in', lead: 'Have at least two, so that you never lose access.', email: 'Code by email', none: 'No address', on: 'Added', off: 'Not added',
    add: 'Add', change: 'Change', remove: 'Remove', newEmail: 'New email address',
  },
  confirm: {
    title: 'Please confirm that it is you', with: 'Confirm with', byEmail: 'Send a code by email', sent: 'Enter the code we sent to', check: 'Confirm', cancel: 'Cancel',
  },
  outcomes: {
    cancelled: 'You did not finish signing in. You can try again or choose another way.', failed: 'It did not work this time. Please try again.',
    email_taken: 'You already have an account with this email address. Enter a code from a letter once, and next time you can sign in either way.', joined: 'Done. Email is added to your account, and you can sign in either way.',
    linked: 'Done. You can now sign in this way too.', linked_elsewhere: 'It could not be added: it already belongs to another account, or you have already added a different one.',
    confirmed: 'Thank you, we are sure it is you. You can now repeat the action.', other_account: 'That is a different account. Please choose the one you use to sign in here.',
  } as Record<string, string>,
  remove: {
    title: 'Delete the account', lead: 'Your account, all your stories, settings, and event log will be erased at once. This cannot be undone.', start: 'Delete my account',
    final: 'Delete forever', cancel: 'Keep the account',
  },
  errors: {
    insecure: 'This address is not protected, so the browser does not allow the microphone and camera here. Please open the address that begins with https.',
    offline: 'There is no connection to the server. Check your internet and try again.', wrong_code: 'The code is wrong or has expired. Check it or ask for another one.',
    too_many_requests: 'Too many attempts. Please wait a little and try again.', letter_not_sent: 'We could not send the letter. Please try again a little later.',
    invalid_request: 'Please check what you entered.', version_conflict: 'This was changed on another device. Please reload the page and make your change again.',
    provider_unavailable: 'This service does not answer. Please try later or sign in another way.', email_taken: 'This address already belongs to another account.',
    quota_exceeded: 'Your archive has no space left. The story is safe on this device; free some space and we will send it.', not_found: 'We could not find this story.',
    card_first: 'First make a card and keep it, or you will not be able to return.', wrong_origin: 'Please open Vestigia at its usual address and try again.', wrong_card: 'We do not know this card. Please check the digits, or whether you have a newer card.',
    last_method: 'This is your only way to sign in. Please add another one first.',
    internal: 'Something went wrong on our side. Please try again.',
  } as Record<string, string>,
}
export type Text = typeof en

const ru: Text = {
  languageName: 'Русский',
  signIn: {
    title: 'Добро пожаловать', lead: 'Укажите свою почту, и мы пришлём код для входа. Пароль не нужен.', with: 'Войти через', or: 'или по почте',
    email: 'Ваша почта', send: 'Прислать код', codeTitle: 'Проверьте почту',
    codeLead: 'Мы отправили код из шести цифр на адрес', code: 'Код из письма', enter: 'Войти',
    again: 'Прислать новый код', other: 'Указать другой адрес', sentAgain: 'Новый код уже в пути.',
  },
  join: {
    title: 'Вы уже бывали здесь', lead: 'Аккаунт с этой почтой уже есть. Войдите так же, как раньше, и мы добавим к нему почту.', separate: 'Это не мой аккаунт, создать новый',
  },
  card: {
    noEmail: 'нет почты?', start: 'Начать без почты', helper: 'Помогаете близкому человеку? Откройте эту страницу на его телефоне или планшете и нажмите эту кнопку там.', have: 'У меня есть карточка',
    title: 'Ваша карточка', lead: 'Если вы смените телефон или выйдете, по этой карточке можно будет вернуться. Распечатайте её или перепишите от руки.',
    keep: 'Храните её вместе с важными бумагами и не показывайте посторонним: по ней может войти любой.', saved: 'Карточка у меня сохранена', print: 'Распечатать', byHand: 'Нет принтера? Перепишите на бумагу 12 цифр.',
    signInTitle: 'Вход по карточке', signInLead: 'Покажите карточку камере этого устройства. Набирать ничего не нужно.', signInScanned: 'Мы узнали вашу карточку. Нажмите кнопку, чтобы войти.',
    show: 'Показать карточку камере', type: 'У меня только цифры', typeLast: 'Набрать последние 4 цифры', last: 'Последние 4 цифры на карточке', groups: ['Первые 4 цифры', 'Следующие 4 цифры', 'Последние 4 цифры'], again: 'Набрать заново',
    scanning: 'Держите карточку так, чтобы квадратный узор был виден на экране.', scanSlow: 'Поднесите карточку чуть ближе или дальше и проверьте, хватает ли света.', noCamera: 'Камера здесь не открывается. Наберите цифры.', back: 'Войти по-другому',
    missing: 'У вас ещё нет карточки. Без неё не получится вернуться, если с этим устройством что-то случится.', make: 'Сделать карточку',
    waiting: 'Вы сообщили, что карточка потерялась. Новую можно будет сделать', notYou: 'Если это были не вы или карточка нашлась, нажмите кнопку.', ready: 'Теперь можно сделать новую карточку. Старая перестанет работать.', found: 'Карточка у меня',
    lost: 'Карточка потерялась', name: 'Бумажная карточка', renew: 'Сделать новую', states: { unsaved: 'Ещё не сохранена', saved: 'Есть', lost: 'Потеряна' },
  },
  welcome: { title: 'Как к вам обращаться?', lead: 'Можно указать настоящее имя или любое другое. Потом его можно изменить.', next: 'Продолжить' },
  home: { hello: 'Здравствуйте', signOut: 'Выйти', archive: 'Воспоминания', settings: 'Настройки', lead: 'О чём хочется рассказать сегодня?', notSent: 'Рассказ с этого устройства ещё не дошёл до архива. Подождите немного. Если выйти сейчас, он останется здесь до вашего следующего входа.' },
  memories: {
    title: 'Мои воспоминания', byVoice: 'Рассказать голосом', onVideo: 'Записать видео', empty: 'Здесь появятся ваши рассказы. Начните с любого, даже самого короткого.',
    untitled: 'Рассказ без названия', onlyYou: 'Его видите и слышите только вы.', back: 'Ко всем воспоминаниям', download: 'Скачать', remove: 'Удалить', removeHint: 'Удалённый рассказ можно вернуть в течение двух недель.',
    deleted: 'Недавно удалённые', erased: 'Исчезнет после', restore: 'Вернуть', onTheWay: 'Отправляем рассказы',
  },
  tell: {
    audio: 'Расскажите свою историю', video: 'Расскажите свою историю на видео', lead: 'Говорите так, как рассказали бы близкому человеку. Не торопитесь: молчать можно, прерваться и продолжить тоже.',
    start: 'Начать запись', back: 'Не сейчас', pause: 'Пауза', resume: 'Продолжить', finish: 'Закончить', listening: 'Мы вас слушаем', paused: 'Пауза. Отдыхайте сколько нужно.',
    quiet: 'Вас почти не слышно. Подвиньтесь ближе или говорите чуть громче.', another: 'Другая мысль',
    thanks: 'Спасибо за рассказ', sending: 'Рассказ сохранён на этом устройстве и отправляется в ваш архив.', saved: 'Рассказ в вашем архиве. Его слышите только вы.',
    waiting: 'Рассказ сохранён на этом устройстве. Отправим его, как только получится.', name: 'Как его назовём?', nameExample: 'Бабушкин сад', nameHint: 'Можно оставить пустым и назвать потом.', done: 'Готово',
    interrupted: 'Запись прервалась, но всё сказанное до этого сохранено.', deviceFull: 'На устройстве закончилось место. Всё сказанное до этого сохранено.',
    allowMicrophone: 'Браузер не даёт нам вас услышать. Разрешите микрофон рядом с адресом страницы и нажмите кнопку ещё раз.', allowCamera: 'Браузер не даёт включить камеру. Разрешите камеру и микрофон рядом с адресом страницы и нажмите кнопку ещё раз.',
    noMicrophone: 'На этом устройстве не нашёлся микрофон.', noCamera: 'На этом устройстве не нашлась камера с микрофоном. Можно рассказать голосом.',
    busyDevice: 'Микрофон или камеру занимает другая программа. Закройте её и попробуйте снова.', cannotRecord: 'Этот браузер не умеет записывать. Откройте страницу в свежей версии Chrome, Edge, Firefox или Safari.',
    ideas: ['Что вы помните самым первым?', 'Какими были ваши родители, когда вы были маленькими?', 'Опишите дом, где вы росли. Чем в нём пахло и что было видно из окна?', 'Какой была природа там, где прошло ваше детство?', 'Расскажите о встрече, которую до сих пор вспоминаете с теплом.', 'О чём вы мечтали в молодости?', 'Какой день вы с радостью прожили бы ещё раз?', 'Что вы хотели бы сказать тем, кто будет жить после вас?'],
  },
  profile: {
    title: 'Профиль', displayName: 'Имя, которое видят другие', name: 'Полное имя', nameHint: 'Его видите только вы. Можно не заполнять.',
    language: 'Язык', letters: 'Письма о решениях сообщества', off: 'Не присылать', important: 'Только важные', weekly: 'Раз в неделю', save: 'Сохранить', saved: 'Сохранено',
  },
  devices: { title: 'Где вы вошли', current: 'это устройство', end: 'Завершить', since: 'с', signOut: 'Выйти здесь' },
  log: {
    title: 'Что происходило в вашем аккаунте', lead: 'Этот список видите только вы.', more: 'Показать раньше',
    types: { UserJoined: 'Вы присоединились к Vestigia', SignedIn: 'Вход', SignedOut: 'Выход на одном из устройств', ProfileChanged: 'Профиль изменён', SignInMethodAdded: 'Добавлен способ входа', SignInMethodRemoved: 'Убран способ входа', EmailChanged: 'Почта изменена', MemoryCreated: 'Рассказ сохранён', MemoryUpdated: 'Рассказ изменён', MemoryDeleted: 'Рассказ удалён', MemoryRestored: 'Рассказ возвращён', MemoryErased: 'Рассказ стёрт окончательно', CardMade: 'Сделана карточка', CardLost: 'Сообщено о потере карточки', CardFound: 'Карточка нашлась' },
  },
  ways: {
    title: 'Способы входа', lead: 'Лучше иметь хотя бы два, чтобы никогда не потерять доступ.', email: 'Код по почте', none: 'Адрес не указан', on: 'Добавлен', off: 'Не добавлен',
    add: 'Добавить', change: 'Изменить', remove: 'Убрать', newEmail: 'Новый адрес почты',
  },
  confirm: {
    title: 'Подтвердите, что это вы', with: 'Подтвердить через', byEmail: 'Прислать код на почту', sent: 'Введите код, который мы отправили на', check: 'Подтвердить', cancel: 'Отмена',
  },
  outcomes: {
    cancelled: 'Вы не завершили вход. Можно попробовать ещё раз или выбрать другой способ.', failed: 'В этот раз не получилось. Попробуйте ещё раз.',
    email_taken: 'У вас уже есть аккаунт с этой почтой. Один раз введите код из письма, и дальше можно будет входить любым способом.', joined: 'Готово. Почта добавлена к вашему аккаунту, входить можно любым способом.',
    linked: 'Готово. Теперь можно входить и так.', linked_elsewhere: 'Добавить не получилось: этот вход уже принадлежит другому аккаунту или у вас уже добавлен другой.',
    confirmed: 'Спасибо, мы убедились, что это вы. Теперь повторите действие.', other_account: 'Это другой аккаунт. Выберите тот, с которым вы входите сюда.',
  },
  remove: {
    title: 'Удалить аккаунт', lead: 'Аккаунт, все ваши рассказы, настройки и журнал событий будут стёрты сразу. Вернуть их не получится.', start: 'Удалить мой аккаунт',
    final: 'Удалить навсегда', cancel: 'Оставить аккаунт',
  },
  errors: {
    insecure: 'Этот адрес не защищён, поэтому браузер не даёт здесь микрофон и камеру. Откройте адрес, который начинается с https.',
    offline: 'Нет связи с сервером. Проверьте интернет и попробуйте ещё раз.', wrong_code: 'Код неверный или устарел. Проверьте его или запросите новый.',
    too_many_requests: 'Слишком много попыток. Немного подождите и попробуйте снова.', letter_not_sent: 'Не удалось отправить письмо. Попробуйте чуть позже.',
    invalid_request: 'Проверьте, что вы ввели.', version_conflict: 'Это успели изменить на другом устройстве. Обновите страницу и внесите правку ещё раз.',
    provider_unavailable: 'Этот сервис не отвечает. Попробуйте позже или войдите другим способом.', email_taken: 'Этот адрес уже принадлежит другому аккаунту.',
    quota_exceeded: 'В архиве закончилось место. Рассказ сохранён на этом устройстве: освободите место, и мы его отправим.', not_found: 'Такого рассказа не нашлось.',
    card_first: 'Сначала сделайте карточку и сохраните её, иначе вернуться не получится.', wrong_origin: 'Откройте Vestigia по её обычному адресу и попробуйте ещё раз.', wrong_card: 'Такой карточки мы не знаем. Проверьте цифры и нет ли у вас карточки поновее.',
    last_method: 'Это единственный способ войти. Сначала добавьте другой.',
    internal: 'Что-то пошло не так на нашей стороне. Попробуйте ещё раз.',
  },
}
export const texts = { en, ru }
export type Language = keyof typeof texts
