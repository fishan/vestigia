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
    title: 'Your card', lead: 'If you change your phone or sign out, this card will let you back in. Print it or copy the number onto paper.',
    keep: 'Keep it with your important papers and do not show it to strangers: anyone who has the number can sign in.', saved: 'I have kept the number', print: 'Print',
    number: 'Card number', signInTitle: 'Sign in with a card', signInLead: 'Type the 16 digits from your card.', signInScanned: 'The number is already filled in. Press the button to sign in.', back: 'Another way to sign in',
    missing: 'You do not have a card yet. Without it you will not be able to return if something happens to this device.', make: 'Make a card',
    waiting: 'You told us that your card is lost. You can make a new one from', notYou: 'If this was not you, or the card has been found, press the button.', ready: 'You can now make a new card. The old one will stop working.', found: 'I still have the card',
    lost: 'I have lost my card', name: 'Paper card', renew: 'Make a new one', states: { unsaved: 'Not written down yet', saved: 'You have one', lost: 'Lost' } as Record<string, string>,
  },
  welcome: { title: 'How should we address you?', lead: 'You can use your real name or any other. You can change it later.', next: 'Continue' },
  home: { hello: 'Hello', signOut: 'Sign out', soon: 'Soon you will be able to record memories here. This is the first working part of Vestigia: your account.' },
  profile: {
    title: 'Profile', displayName: 'Name others will see', name: 'Your full name', nameHint: 'Only you can see it. You may leave it empty.',
    language: 'Language', letters: 'Letters about community decisions', off: 'Never', important: 'Only important ones', weekly: 'Once a week', save: 'Save', saved: 'Saved',
  },
  devices: { title: 'Where you are signed in', current: 'this device', end: 'Sign out', since: 'since', signOut: 'Sign out here' },
  log: {
    title: 'What happened in your account', lead: 'Only you can see this list.', more: 'Show earlier',
    types: { UserJoined: 'You joined Vestigia', SignedIn: 'Signed in', SignedOut: 'Signed out on a device', ProfileChanged: 'Profile changed', SignInMethodAdded: 'A way to sign in was added', SignInMethodRemoved: 'A way to sign in was removed', EmailChanged: 'Email changed', CardMade: 'A card was made', CardLost: 'The card was reported lost', CardFound: 'The card was found' } as Record<string, string>,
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
    title: 'Delete the account', lead: 'Your account, settings, and event log will be erased. This cannot be undone.', start: 'Delete my account',
    final: 'Delete forever', cancel: 'Keep the account',
  },
  errors: {
    offline: 'There is no connection to the server. Check your internet and try again.', wrong_code: 'The code is wrong or has expired. Check it or ask for another one.',
    too_many_requests: 'Too many attempts. Please wait a little and try again.', letter_not_sent: 'We could not send the letter. Please try again a little later.',
    invalid_request: 'Please check what you entered.', version_conflict: 'The profile was changed on another device. We have loaded the latest version; please make your change again.',
    provider_unavailable: 'This service does not answer. Please try later or sign in another way.', email_taken: 'This address already belongs to another account.',
    card_first: 'First make a card and keep its number, or you will not be able to return.', wrong_card: 'There is no card with this number. Please check the digits.',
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
    title: 'Ваша карточка', lead: 'Если вы смените телефон или выйдете, по этой карточке можно будет вернуться. Распечатайте её или перепишите номер на бумагу.',
    keep: 'Храните её вместе с важными бумагами и не показывайте посторонним: по этому номеру может войти любой.', saved: 'Номер у меня сохранён', print: 'Распечатать',
    number: 'Номер карточки', signInTitle: 'Вход по карточке', signInLead: 'Наберите 16 цифр с вашей карточки.', signInScanned: 'Номер уже вписан. Нажмите кнопку, чтобы войти.', back: 'Войти по-другому',
    missing: 'У вас ещё нет карточки. Без неё не получится вернуться, если с этим устройством что-то случится.', make: 'Сделать карточку',
    waiting: 'Вы сообщили, что карточка потерялась. Новую можно будет сделать', notYou: 'Если это были не вы или карточка нашлась, нажмите кнопку.', ready: 'Теперь можно сделать новую карточку. Старая перестанет работать.', found: 'Карточка у меня',
    lost: 'Карточка потерялась', name: 'Бумажная карточка', renew: 'Сделать новую', states: { unsaved: 'Ещё не сохранена', saved: 'Есть', lost: 'Потеряна' },
  },
  welcome: { title: 'Как к вам обращаться?', lead: 'Можно указать настоящее имя или любое другое. Потом его можно изменить.', next: 'Продолжить' },
  home: { hello: 'Здравствуйте', signOut: 'Выйти', soon: 'Скоро здесь можно будет записывать воспоминания. Пока готова первая часть Vestigia: ваш аккаунт.' },
  profile: {
    title: 'Профиль', displayName: 'Имя, которое видят другие', name: 'Полное имя', nameHint: 'Его видите только вы. Можно не заполнять.',
    language: 'Язык', letters: 'Письма о решениях сообщества', off: 'Не присылать', important: 'Только важные', weekly: 'Раз в неделю', save: 'Сохранить', saved: 'Сохранено',
  },
  devices: { title: 'Где вы вошли', current: 'это устройство', end: 'Завершить', since: 'с', signOut: 'Выйти здесь' },
  log: {
    title: 'Что происходило в вашем аккаунте', lead: 'Этот список видите только вы.', more: 'Показать раньше',
    types: { UserJoined: 'Вы присоединились к Vestigia', SignedIn: 'Вход', SignedOut: 'Выход на одном из устройств', ProfileChanged: 'Профиль изменён', SignInMethodAdded: 'Добавлен способ входа', SignInMethodRemoved: 'Убран способ входа', EmailChanged: 'Почта изменена', CardMade: 'Сделана карточка', CardLost: 'Сообщено о потере карточки', CardFound: 'Карточка нашлась' },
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
    title: 'Удалить аккаунт', lead: 'Аккаунт, настройки и журнал событий будут стёрты. Вернуть их не получится.', start: 'Удалить мой аккаунт',
    final: 'Удалить навсегда', cancel: 'Оставить аккаунт',
  },
  errors: {
    offline: 'Нет связи с сервером. Проверьте интернет и попробуйте ещё раз.', wrong_code: 'Код неверный или устарел. Проверьте его или запросите новый.',
    too_many_requests: 'Слишком много попыток. Немного подождите и попробуйте снова.', letter_not_sent: 'Не удалось отправить письмо. Попробуйте чуть позже.',
    invalid_request: 'Проверьте, что вы ввели.', version_conflict: 'Профиль изменили на другом устройстве. Мы загрузили последнюю версию, внесите правку ещё раз.',
    provider_unavailable: 'Этот сервис не отвечает. Попробуйте позже или войдите другим способом.', email_taken: 'Этот адрес уже принадлежит другому аккаунту.',
    card_first: 'Сначала сделайте карточку и сохраните номер, иначе вернуться не получится.', wrong_card: 'Карточки с таким номером нет. Проверьте цифры.',
    last_method: 'Это единственный способ войти. Сначала добавьте другой.',
    internal: 'Что-то пошло не так на нашей стороне. Попробуйте ещё раз.',
  },
}
export const texts = { en, ru }
export type Language = keyof typeof texts
