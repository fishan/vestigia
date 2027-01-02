# Схемы базы

Статус: черновик v0.1. Уточняет перечень сущностей из [ARCHITECTURE.md](ARCHITECTURE.md); при расхождении верен этот документ. База — MongoDB ([вопрос 1](OPEN_QUESTIONS.md)), типы записаны на TypeScript.

## Общие правила

- Идентификаторы не зависят от базы, чтобы архив можно было перенести в другую.
- Файлы хранятся вне базы.
- Оригиналы, голоса, согласия и события только добавляются и никогда не изменяются.
- Всё, что человек не подтвердил, хранится как предложение ИИ.

```ts
type Id = string      // UUIDv7
type Time = string    // UTC, ISO 8601 in the API; Date in MongoDB
```

## Люди и вход

Паролей нет: человек входит по коду из письма, через аккаунт Google, Microsoft, Facebook, Telegram или Yahoo либо по бумажной карточке. Ключи доступа появятся после MVP. Почта необязательна, но хотя бы один способ входа есть всегда.

Один почтовый ящик — один аккаунт. Если внешний аккаунт показывает адрес, за который не отвечает сам Google, нужны два подтверждения: код из письма и вход в этот внешний аккаунт, оба в одном браузере в течение 15 минут. Адреса должны совпадать точно, кроме регистра букв: `anna.petrova@` и `annapetrova@` — разные люди.

```ts
interface User {
  _id: Id
  email: string | null          // unique, lowercase, never shown to others
  name: string | null           // private
  display_name: string          // real name or pseudonym
  language: string              // язык страниц: "en", "ru"
  speech_language?: string      // язык рассказов, если он другой: "pl", "uk"
  role: 'participant' | 'moderator' | 'admin'
  identity_status: 'unverified' | 'verified'
  terms: { version: string; at: Time }   // docs/TERMS.md
  death_status: 'ALIVE' | 'DEATH_REPORTED' | 'DEATH_VERIFIED'
  archive_preferences: { default_access: 'private'; external_ai: boolean }
  governance_preferences: {
    mode: 'observer' | 'participant' | 'active'
    categories: Category[]
    email: 'off' | 'important' | 'weekly'
  }
  quota_bytes: number
  used_bytes: number           // всё, что хранится для человека: записи, фотографии, диктовки, голоса вопросов, приветствие; при запуске сервера считается заново
  listening_paused?: boolean    // set by the operator with a reason: recordings are kept, their text waits
  blocked_at?: Time | null      // set by the operator with a reason: only the archive can be taken away
  tester?: boolean              // доступ к инструментам закрытого теста (анонимный отзыв, идеи, объявления)
  version: number
  created_at: Time
  deleted_at: Time | null
}

// После MVP
interface Passkey  { _id: Id; user_id: Id; credential_id: string; public_key: string; counter: number; created_at: Time }
interface SignInCode { _id: Id; email: string; browser: string; code_hash: string; attempts: number; expires_at: Time }   // browser: хэш секрета, который хранит попросивший код браузер
type Provider = 'google' | 'microsoft' | 'facebook' | 'telegram' | 'yahoo'
interface Identity { _id: Id; provider: Provider; subject: string; user_id: Id; label: string | null; created_at: Time }
interface Card {
  _id: Id
  user_id: Id
  token_hash: string            // of the secret in the QR code; only keyed hashes are stored
  number_hash: string           // of the 12 digits for people who copy the card by hand; they work only with the user's present name
  last_hash: string             // of the last 4 digits, to confirm a person who is signed in
  saved_at: Time | null         // the person has written the number down
  lost_at: Time | null          // reported lost; replaceable after a week
  secret_hash: string | null    // of the secret name; the name itself is not stored
  hint: { wrapped_key: string; sealed: string } | null   // the person's reminder, encrypted
  asked_at: Time | null         // somebody with the card waits to enter without the secret name
  created_at: Time
}
interface PendingJoin {
  _id: string                   // hash of a one-time value kept in the browser
  email: string | null          // proven with a code
  account: { provider: Provider; subject: string; label: string | null } | null   // proven by signing in there
  expires_at: Time
}
interface ProviderRequest {
  _id: string                   // hash of a one-time value kept in the browser
  provider: Provider
  purpose: 'sign_in' | 'link' | 'confirm'
  user_id: Id | null
  verifier: string
  nonce: string
  language: string
  expires_at: Time              // ten minutes
}
interface Session  { _id: Id; token_hash: string; user_id: Id; device: string; confirmed_at: Time; created_at: Time; expires_at: Time }
interface Limit    { _id: string /* keyed hash of who and when */; count: number; expires_at: Time }
```

## Близкие

Связь появляется, когда один человек принял приглашение или просьбу другого. Сама по себе она ничего не открывает. «Семья» в MVP — это просто люди, которых человек выбрал для конкретного воспоминания.

```ts
interface Bond   { _id: string /* both ids */; users: [Id, Id]; created_at: Time; notes?: Record<Id, BondNote> }
interface BondNote { wrapped_key: string; sealed: string }   // заметка для себя о близком; второму человеку не отдаётся никогда
interface Invite { _id: string /* hash of the secret in the link */; from: Id; expires_at: Time }
interface FriendCard { _id: Id /* its owner */; token_hash: string; turn: number }
interface FriendRequest { _id: string /* from:to */; from: Id; to: Id; refused: boolean; created_at: Time; expires_at: Time }
interface News   { _id: Id; to: Id; kind: 'question' | 'story' | 'collection' | 'circle' | 'circle_reply' | 'circle_question' | 'friend' | 'friends' | 'heard' | 'sign' | 'card' | 'keeper' | 'keeper_yes' | 'keeper_no' | 'keeper_free'; from: Id | null; subject: Id | null; sign?: Sign; seen: boolean; expires_at: Time }
interface Device { _id: string /* hash of the address */; user_id: Id; session_id: Id; endpoint: string }   // where to send notifications
type Sign = 'heart' | 'hug' | 'smile' | 'flowers' | 'bravo' | 'thanks'

interface Agent        { _id: Id; user_id: Id; client_id: string; name: string; host: string; memories: Id[]; fresh_from: Id | null; created_at: Time; last_at: Time | null; expires_at: Time | null }   // the person's own AI
interface AgentClient  { _id: string; name: string; redirect_uris: string[]; expires_at: Time | null }
interface AgentRequest { _id: string; client_id: string; name: string; host: string; redirect_uri: string; state: string | null; challenge: string; expires_at: Time }
interface AgentKey     { _id: string /* hash */; agent_id: Id; kind: 'code' | 'access' | 'refresh'; used_at: Time | null; redirect_uri: string | null; challenge: string | null; expires_at: Time }
interface Reading      { _id: Id; token_hash: string; user_id: Id; memories: Id[]; created_at: Time; expires_at: Time; opened: number; last_at: Time | null }   // for a chat: a secret link to the text of chosen stories
interface Topic        { _id: Id; owner_id: Id; language: string; wrapped_key: string; sealed: string; expires_at: Time }   // тема беседы, пока рассказа ещё нет, и первый вопрос о ней; хранится один день.
interface Hearing      { _id: Id; memory_id: Id; owner_id: Id; parts: number; engine: string; sealed: string; updated_at: Time }   // что уже услышано в записи, которая ещё идёт; её место занимает расшифровка
interface AboutPhoto {
  id: Id
  path: string                  // about_photos/{id}; файл зашифрован ключом About
  mime: 'image/jpeg' | 'image/png' | 'image/webp'
  size: number
  sha256: string
  main: boolean                 // главный портрет на визитке, в списке близких и в древе рода
  meta_sealed: string           // зашифрованные { caption, year }
  created_at: Time
  copies?: Record<string, { checked_at: Date; ok: boolean }>
}
interface About {               // что человек рассказывает о себе; близкие видят, только если `shown`; у древа свой список
  _id: Id                       // the id of the user
  shown: boolean
  tree_shared_with?: Id[]       // кому из близких открыто древо рода (если не задано, наследует `shown`; если задано, действует и при закрытой странице)
  wrapped_key: string
  sealed: string                // { kind, text, when }[]
  tree_sealed?: string | null   // древо рода: { id, role, label, name, years, note, person_ids, parent_ids?, partner_ids?, sibling_ids? }[]
  // голосовое приветствие; файл зашифрован тем же ключом, у каждой новой записи своё имя `path`; `copies` — где лежат копии и когда проверены
  greeting?: { path?: string; mime: string; size: number; duration_ms: number; sha256: string; copies?: Record<string, { checked_at: Date; ok: boolean }> } | null
  photos?: AboutPhoto[]         // до 5 фотографий профиля (размер учитывается в `user.used_bytes`)
  updated_at: Time
}
interface TreeLink { _id: Id; user_id: Id; token_hash: string; hide_notes: boolean; created_at: Time; expires_at: Time }   // временная ссылка только для чтения на древо рода; токен хранится только как хэш
interface Feedback { _id: Id; kind: 'bug' | 'idea'; text: string; place: string; device: 'phone' | 'desktop'; status: 'new' | 'done' | 'promoted'; voice?: { mime: string; size: number; duration_ms: number; sha256: string; wrapped_key: string }; at: Time }   // слепое сообщение без user_id; голос есть, только если автор сам отправил надиктованное
interface Idea { _id: Id; title: string; description: string; status: 'open' | 'working' | 'done'; voters: string[]; at: Time }   // предложения по улучшению; voters хранит только HMAC-хэш голоса с серверным секретом
interface TesterNote { _id: Id; text: string; at: Time; dismissed_by: Id[] }   // короткое объявление разработчика для тестеров; `dismissed_by` — кто его закрыл
interface Legacy {              // пожелания об архиве на будущее; только записываются
  _id: Id                       // id пользователя
  keepers: { person: Id | null; answer: 'waiting' | 'yes' | 'no' }[]   // не больше двух: основной и запасной
  collections: Id[]             // для режима selected_collections
  wrapped_key: string
  sealed: string                // режим, письмо, отметки о науке и ИИ, имена и контакты тех, кого нет в Vestigia
  updated_at: Time
}
interface Death {               // слово хранителя о том, что человека не стало
  _id: Id
  user_id: Id
  by: Id
  status: 'open' | 'false' | 'withdrawn' | 'verified'
  at: Time
  told_at: Time
  closed_at: Time | null
  document: { id: Id; mime: string; size: number; sha256: string; wrapped_key: string; at: Time } | null   // уничтожается, когда сообщение закрыто
  checks: Id[]
}
interface Use { _id: string; user_id: Id; sent: number; dropped: number; expires_at: Time }   // сколько прислано за день и сколько удалено сразу после расшифровки; хранится неделю
interface Ask {
  _id: Id
  from: Id
  to: Id
  about: Id | null              // a memory the question is about
  circle?: Id                   // вопрос из семейной беседы: его видят все участники
  answer: Id | null             // the memory with the answer; the asker learns of it only after it is opened to them
  voice?: { mime: string; size: number; duration_ms: number; sha256: string }   // вопрос голосом; файл зашифрован ключом вопроса
  wrapped_key: string
  sealed: string                // the text
  created_at: Time
}
```

## Воспоминания

```ts
interface Memory {
  _id: Id
  owner_id: Id
  client_id: string             // made on the device: one recording, one memory
  status: 'draft' | 'processing' | 'review' | 'saved' | 'deleted'
  title: string
  description: string
  language: string              // язык рассказа
  type: 'memory' | 'reflection' | 'dream' | 'guidance' | 'diary'
  when_sealed?: string | null   // когда это было, словами автора; зашифровано ключом воспоминания
  participants_sealed?: string | null   // кто ещё говорит в записи: { name, person_id, relative_id }[]; зашифровано ключом воспоминания
  themes_sealed?: string | null         // темы, по которым автор находит рассказ: string[]; видит только автор; зашифровано ключом воспоминания
  photos?: MemoryPhoto[]        // до 5 фотографий к рассказу; видят те же, кому открыт рассказ
  circle?: Id                   // семейная беседа, в которой это реплика
  linked?: Id[]                 // рассказы того же автора, связанные с этим; записано в обоих
  access: {
    level: 'private' | 'selected'
    people: { id: Id; at: Time; heard_at: Time | null; sign?: Sign | null }[]   // works only while the bond exists
  }
  reply_to: Id | null           // a memory told in reply to another
  keep: { conversation: boolean; summary: boolean; analysis: boolean }
  wrapped_key: string | null    // null after deletion: files become unreadable
  version: number
  recorded_at: Time
  created_at: Time
  updated_at: Time
  deleted_at: Time | null
}

interface MemoryPhoto { id: Id; path: string; mime: 'image/jpeg' | 'image/png' | 'image/webp'; size: number; sha256: string; meta_sealed: string; created_at: Time; copies?: Record<string, { checked_at: Date; ok: boolean }> }   // файл в memories/{id}/photos/{photo} и подпись с годом зашифрованы ключом рассказа

interface Fact {
  id: Id
  kind: 'person' | 'place' | 'date'
  value: string
  note: string                  // who a person is to the storyteller
  source: 'author' | 'ai'
  confirmed_by_author: boolean
  quote: { media_id: Id; start_ms: number; end_ms: number } | null
}

interface Collection { _id: Id; owner_id: Id; title: string; description?: string; memory_ids: Id[]; people: Id[]; created_at: Time }   // кому открыта коллекция, тому открыты её рассказы; решает по-прежнему access.people самого рассказа
interface Circle {             // семейная беседа; реплики — рассказы своих авторов с этим id в `circle`
  _id: Id
  owner_id: Id                 // кто приглашает; когда уходит, место занимает следующий по списку
  title: string
  people: { id: Id; added_at: Time; tint: number; closed?: Id[] }[]   // `closed` — кому этот человек решил не открывать сказанное до их прихода
  apart?: string[]             // пары, которые перестали быть близкими: здесь они друг друга не слышат
  created_at: Time
  updated_at: Time
}
interface Person     { _id: Id; owner_id: Id; name: string; relation: string | null }
interface Mention    { _id: Id; memory_id: Id; person_id: Id; linked_user_id: Id | null; link_confirmed_by: 'author' | 'person' | 'heir' | null }
```

`Mention.linked_user_id` никогда не заполняется автоматически.

Названия и описания рассказов и коллекций лежат в базе открытым текстом: их защищает доступ к базе, а не ключ воспоминания. Участники, «когда это было», расшифровки и сведения зашифрованы.

## Файлы и расшифровки

```ts
interface MediaFile {
  _id: Id
  stories: { id: Id; part: number }[]   // рассказы, в которых стоит запись, и её место в каждом; ни один из них ею не владеет
  wrapped_key: string           // собственный ключ, зашифрованный главным
  folder?: string               // только у записей, сделанных до 2027 года: они лежат в папке рассказа
  owner_id: Id
  client_id: string             // made on the device: one recording is added once
  question_sealed: string | null // the question this recording answers
  ask?: Id                      // на какой вопрос близкого человека отвечает запись
  question_voice?: { ask: Id; from: Id }   // вопрос был задан голосом, и двое могут его послушать
  role: 'original'
  kind: 'audio' | 'video'
  mime: string
  size: number
  duration_ms: number | null
  sha256: string                // of the file before encryption
  derived_from: Id | null       // null for originals
  copies: { provider: string; path: string; checked_at: Time; ok: boolean }[]
  // копия для прослушивания: её всегда можно сделать заново
  listening?: { version: number; mime: 'audio/mpeg'; size: number; duration_ms: number; pauses: [from_ms: number, to_ms: number][] }
  storage_version: number
  created_at: Time
}

interface Upload {
  _id: Id                       // becomes the id of the original
  client_id: string
  question_id: Id | null
  memory_id: Id
  owner_id: Id
  kind: 'audio' | 'video'
  mime: string
  parts: { n: number; size: number; sha256: string }[]
  talk?: string                 // для начала беседы: её первый вопрос и тема, зашифрованы
  closing_at: Time | null       // the parts are being put together
  created_at: Time
  updated_at: Time
}

interface Note {   // слова, сказанные вместо набора. Голос хранится, пока человек не согласился с текстом, или насовсем, если остаётся голосом
  _id: Id; owner_id: Id; kind: 'memory' | 'collection' | 'person' | 'legacy' | 'dictate'; of: string; place?: string /* для `dictate`: страница и поле, для которого сказано; содержания здесь нет */; home?: { at: 'memory' | 'collection' | 'self' | 'tree' | 'circle' | 'legacy'; of: Id; field: string } /* голос остался рядом с текстом насовсем и занимает место в квоте */; mode: 'append' | 'replace'
  state: 'waiting' | 'written' | 'unclear' | 'kept'; language: string; mime: string; size: number; duration_ms: number; sha256: string
  wrapped_key: string; sealed: string | null; copies?: Record<string, { checked_at: Time; ok: boolean }>; created_at: Time; asked_at: Time
}
interface Erasure { _id: string; here?: boolean }  // файл, ключ которого уничтожен, но который ещё надо удалить; here: здесь удалён, остался во второй копии

interface Transcript {
  _id: Id
  owner_id: Id
  media_id: Id
  kind: 'machine' | 'corrected'
  language: string
  engine: { name: string; version: string } | null
  sealed: string                // { start_ms, end_ms, text }[]
  version: number
  created_at: Time
}

interface Insight {             // one for a memory
  _id: Id                       // the id of the memory
  owner_id: Id
  sealed: string                // title, facts, the current question, questions already asked; во время беседы ещё и заметки модели для себя
  engine: { name: string; version: string } | null
  confirmed_at: Time | null
  updated_at: Time
}

interface Job {                 // work for the assistant; holds no content
  _id: Id
  memory_id: Id
  owner_id: Id
  kind: 'follow' | 'listen' | 'read' | 'think' | 'note' | 'ask' | 'dictate' | 'topic' | 'wake' /* belongs to no story: the models get ready for a conversation */
  urgent?: boolean              // someone is waiting for it in a conversation
  media_id: Id | null
  ticket: string
  attempts: number
  run_at: Time
  locked_until: Time | null
}
```

`sealed` расшифровки зашифровано ключом её записи, а `sealed` сведений ключом рассказа, поэтому они становятся нечитаемыми вместе с ними. Запись может стоять в нескольких рассказах: голос и текст хранятся один раз и стираются вместе с последним из них. Исправление создаёт новую версию расшифровки, машинная остаётся.

## Согласия

Действует последняя запись для каждой цели. Если записи нет, согласия нет.

```ts
interface Consent {
  _id: Id
  user_id: Id
  memory_id: Id
  purpose: 'ai_transcription' | 'ai_structuring' | 'science' | 'ai_training' | 'external_ai'
         | 'research' | 'ai_training' | 'research_transfer'
  granted: boolean
  recipient: string | null      // the company, for external_ai
  conditions: { non_commercial: boolean; after_death: boolean; anonymized_text_only: boolean }
  text_version: string          // which wording the person agreed to
  created_at: Time
}
```

## Управление

```ts
type Category = 'important' | 'technical' | 'policy' | 'finance' | 'archive' | 'features'
type RuleType = 'interface' | 'feature' | 'ordinary_rule' | 'protected_rule'

interface Initiative {
  _id: Id
  author_id: Id
  title: string
  description: string
  rationale: string
  costs: string
  risks: string
  alternatives: string
  category: Category
  rule_type: RuleType
  status: 'IDEA' | 'SUPPORT' | 'DISCUSSION' | 'FINAL_DRAFT'
        | 'REFLECTION' | 'VOTE' | 'DECIDED' | 'WITHDRAWN'
  support_count: number
  final_version: { text: string; sha256: string; frozen_at: Time } | null
  voting_params: {
    quorum: number              // 0.15 = 15% of eligible voters
    threshold: number           // share of "for" among "for" and "against"
    mode: 'UNIVERSAL' | 'DEFAULT' | 'OPTIONAL' | 'PARALLEL'
    advisory: boolean
    starts_at: Time
    ends_at: Time
    eligible_count: number
  } | null
  created_at: Time
}

interface Support { initiative_id: Id; user_id: Id; created_at: Time }

interface Comment {
  _id: Id
  initiative_id: Id
  author_id: Id
  kind: 'for' | 'against' | 'risk' | 'question' | 'answer'
  area: 'technical' | 'legal' | 'financial' | 'security' | 'other'
  risk_status: 'OPEN' | 'UNDER_REVIEW' | 'CONFIRMED' | 'MITIGATED' | 'REJECTED' | null
  text: string
  reply_to: Id | null
  created_at: Time
}

interface Vote {
  _id: Id
  initiative_id: Id
  participant_id: Id
  choice: 'for' | 'against' | 'abstain'
  reason: string | null
  revision: number              // 1, 2, 3...; earlier revisions are kept
  created_at: Time
}

interface Decision {
  _id: Id
  initiative_id: Id
  eligible: number
  for: number
  against: number
  abstain: number
  did_not_vote: number
  quorum_reached: boolean
  result: 'accepted' | 'rejected' | 'no_quorum'
  mode: 'UNIVERSAL' | 'DEFAULT' | 'OPTIONAL' | 'PARALLEL' | 'REJECTED'
  implementation: string | null
  review_date: string | null
  created_at: Time
}

interface Parameter { _id: string; value: number; level: 'ordinary' | 'protected'; decision_id: Id | null; updated_at: Time }
```

`Parameter` хранит кворумы, пороги и сроки отдельно от кода. Голосование использует их копию, замороженную в `voting_params`.

## Безопасность и доверие

```ts
interface DeathReport {
  _id: Id
  user_id: Id
  reporter_id: Id
  level: 0 | 1 | 2 | 3
  status: 'OPEN' | 'FALSE_DEATH_REPORT' | 'VERIFIED' | 'CLOSED'
  reviewed_by: Id[]             // two different people are required
  created_at: Time
}
```

## События

```ts
interface Event {
  _id: Id
  chain: string                 // "public", "staff", or "user:<id>"
  seq: number
  type: string                  // MemoryCreated, VoteCast, AdminAccessed...
  actor: { kind: 'user' | 'system' | 'admin' | 'agent'; id: Id | null }
  subject: { kind: string; id: Id }
  data: object                  // no titles, names, or transcripts
  at: Time
  prev_hash: string
  hash: string                  // SHA-256 of prev_hash and this event
}

interface Chain { _id: string; seq: number; hash: string }   // the last event of each chain
```

В публичной цепочке — события управления. Цепочку каждого человека видит только он сам. В цепочке `staff` всё, что сделали оператор и проверяющие; каждое такое действие стоит и в цепочке человека, которого оно касается. `prev_hash` связывает записи, поэтому пропажа или подмена события заметна.

## Служебные коллекции

```ts
interface Job {
  _id: Id
  kind: 'transcribe' | 'clean_audio' | 'extract' | 'export' | 'erase' | 'verify_copy'
  subject_id: Id
  status: 'waiting' | 'running' | 'done' | 'failed'
  attempts: number
  error_code: string | null
  run_after: Time
}

interface Export { _id: Id; owner_id: Id; status: 'waiting' | 'ready' | 'expired'; size: number | null; expires_at: Time | null }
interface IssuedInvite { _id: Id; hash: string; note: string; by: Id; at: Time; expires_at: Time; used_at: Time | null; revoked_at: Time | null }   // from the project; who came with it is not kept here
interface Counter { _id: string; name: string; hour: Time | null; count: number; ms: number; expires_at?: Time }   // how often something happened, never to whom; kept for 8 days
interface FundingEntry { _id: Id; kind: 'income' | 'expense'; category: string; amount_cents: number; currency: string; month: string }
```

## Индексы

| Коллекция | Поля | Назначение |
|---|---|---|
| `users` | `email` | уникальный, если указан |
| `identities` | `provider, subject` | один внешний аккаунт открывает один аккаунт Vestigia |
| `identities` | `user_id, provider` | у человека по одному аккаунту каждого вида |
| `cards` | `user_id`, `token_hash`, `number_hash` | каждое уникально |
| `identities` | `label` | поиск аккаунта с тем же адресом |
| `sessions, sign_in_codes, provider_requests, pending_joins` | `expires_at` | удаляются сами по истечении срока |
| `memories` | `owner_id, client_id` | одна запись — одно воспоминание |
| `uploads` | `memory_id` | уникальный |
| `memories` | `owner_id, status, recorded_at` | личный архив |
| `media_files` | `stories.id` | |
| `consents` | `memory_id, purpose, created_at` | действует последняя запись |
| `supports` | `initiative_id, user_id` | уникальный |
| `votes` | `initiative_id, participant_id, revision` | уникальный |
| `events` | `chain, seq` | уникальный |
| `jobs` | `status, run_after` | очередь |

## Шифрование и удаление

1. У каждого воспоминания свой случайный 256-битный ключ; файлы, расшифровки и сведения шифруются симметричным алгоритмом **AES-256-GCM** (считается устойчивым к квантовым компьютерам по современным стандартам NIST/CNSA 2.0). Ключ воспоминания хранится зашифрованным главным ключом, который лежит вне базы. Передача данных по сети защищена TLS. Современные браузеры договариваются о TLS 1.3 с гибридным постквантовым обменом ключами (X25519MLKEM768), а со старыми соединение защищено обычным способом, поэтому обещать такую защиту каждому мы не можем.
2. Удалённое воспоминание сразу исчезает для всех, и 14 дней его можно восстановить.
3. Затем уничтожаются файлы, расшифровки, сведения и ключ. Старые резервные копии без ключа не читаются; копии самих ключей хранятся не дольше 30 дней.
4. При удалении аккаунта голоса и комментарии остаются без имени ([вопрос 6](OPEN_QUESTIONS.md)).
5. После удаления аккаунта остаются только две вещи. Совместное воспоминание продолжают остальные участники, под тем же названием, но без голоса и имени ушедшего. В личных журналах других людей остаётся номер, который уже никуда не ведёт: чужой журнал переписать нельзя. Что третьего нет, проверяет тест.

Сроки предварительные, это параметры.
