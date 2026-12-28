const en = {
  languageName: 'English',
  signIn: {
    title: 'Welcome', lead: 'Enter your email and we will send you a code. No password is needed.',
    email: 'Your email', send: 'Send me a code', codeTitle: 'Check your email',
    codeLead: 'We sent a six-digit code to', code: 'Code from the letter', enter: 'Sign in',
    again: 'Send another code', other: 'Use a different address', sentAgain: 'A new code is on its way.',
  },
  welcome: { title: 'How should we address you?', lead: 'You can use your real name or any other. You can change it later.', next: 'Continue' },
  home: { hello: 'Hello', soon: 'Soon you will be able to record memories here. This is the first working part of Vestigia: your account.' },
  profile: {
    title: 'Profile', displayName: 'Name others will see', name: 'Your full name', nameHint: 'Only you can see it. You may leave it empty.',
    language: 'Language', letters: 'Letters about community decisions', off: 'Never', important: 'Only important ones', weekly: 'Once a week', save: 'Save', saved: 'Saved',
  },
  devices: { title: 'Where you are signed in', current: 'this device', end: 'Sign out', since: 'since', signOut: 'Sign out here' },
  log: {
    title: 'What happened in your account', lead: 'Only you can see this list.', more: 'Show earlier',
    types: { UserJoined: 'You joined Vestigia', SignedIn: 'Signed in', SignedOut: 'Signed out on a device', ProfileChanged: 'Profile changed' } as Record<string, string>,
  },
  remove: {
    title: 'Delete the account', lead: 'Your account, settings, and event log will be erased. This cannot be undone.', start: 'Delete my account',
    confirm: 'To be sure it is you, enter the code we sent to', final: 'Delete forever', cancel: 'Keep the account',
  },
  errors: {
    offline: 'There is no connection to the server. Check your internet and try again.', wrong_code: 'The code is wrong or has expired. Check it or ask for another one.',
    too_many_requests: 'Too many attempts. Please wait a little and try again.', letter_not_sent: 'We could not send the letter. Please try again a little later.',
    invalid_request: 'Please check what you entered.', version_conflict: 'The profile was changed on another device. We have loaded the latest version; please make your change again.',
    internal: 'Something went wrong on our side. Please try again.',
  } as Record<string, string>,
}
export type Text = typeof en

const ru: Text = {
  languageName: 'Русский',
  signIn: {
    title: 'Добро пожаловать', lead: 'Укажите свою почту, и мы пришлём код для входа. Пароль не нужен.',
    email: 'Ваша почта', send: 'Прислать код', codeTitle: 'Проверьте почту',
    codeLead: 'Мы отправили код из шести цифр на адрес', code: 'Код из письма', enter: 'Войти',
    again: 'Прислать новый код', other: 'Указать другой адрес', sentAgain: 'Новый код уже в пути.',
  },
  welcome: { title: 'Как к вам обращаться?', lead: 'Можно указать настоящее имя или любое другое. Потом его можно изменить.', next: 'Продолжить' },
  home: { hello: 'Здравствуйте', soon: 'Скоро здесь можно будет записывать воспоминания. Пока готова первая часть Vestigia: ваш аккаунт.' },
  profile: {
    title: 'Профиль', displayName: 'Имя, которое видят другие', name: 'Полное имя', nameHint: 'Его видите только вы. Можно не заполнять.',
    language: 'Язык', letters: 'Письма о решениях сообщества', off: 'Не присылать', important: 'Только важные', weekly: 'Раз в неделю', save: 'Сохранить', saved: 'Сохранено',
  },
  devices: { title: 'Где вы вошли', current: 'это устройство', end: 'Завершить', since: 'с', signOut: 'Выйти здесь' },
  log: {
    title: 'Что происходило в вашем аккаунте', lead: 'Этот список видите только вы.', more: 'Показать раньше',
    types: { UserJoined: 'Вы присоединились к Vestigia', SignedIn: 'Вход', SignedOut: 'Выход на одном из устройств', ProfileChanged: 'Профиль изменён' },
  },
  remove: {
    title: 'Удалить аккаунт', lead: 'Аккаунт, настройки и журнал событий будут стёрты. Вернуть их не получится.', start: 'Удалить мой аккаунт',
    confirm: 'Чтобы убедиться, что это вы, введите код, который мы отправили на', final: 'Удалить навсегда', cancel: 'Оставить аккаунт',
  },
  errors: {
    offline: 'Нет связи с сервером. Проверьте интернет и попробуйте ещё раз.', wrong_code: 'Код неверный или устарел. Проверьте его или запросите новый.',
    too_many_requests: 'Слишком много попыток. Немного подождите и попробуйте снова.', letter_not_sent: 'Не удалось отправить письмо. Попробуйте чуть позже.',
    invalid_request: 'Проверьте, что вы ввели.', version_conflict: 'Профиль изменили на другом устройстве. Мы загрузили последнюю версию, внесите правку ещё раз.',
    internal: 'Что-то пошло не так на нашей стороне. Попробуйте ещё раз.',
  },
}
export const texts = { en, ru }
export type Language = keyof typeof texts
