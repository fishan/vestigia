# Архитектура

Статус: черновик v0.1.

Сначала описываются сущности и события, потом схемы базы.

## Модули

| Модуль | Ответственность |
|---|---|
| Identity | регистрация, профиль, статус личности и смерти |
| Memory | записи, медиа, метаданные, коллекции |
| Access | кто что видит, согласия |
| AI | помощник, транскрипция, извлечение сведений |
| Archive | хэши, версии, копии, экспорт |
| Governance | инициативы, обсуждения, голоса, решения |
| Funding | пожертвования, расходы, отчётность |

Позже: Family, Evidence, Inheritance, Research, AI-partnerships.

## Состав системы

```text
Браузер → React → API
                   ├─ база метаданных
                   ├─ хранилище файлов (аудио, видео)
                   └─ обработка медиа и ИИ
```

Предварительный стек: React, Express, MongoDB ([вопрос 1](OPEN_QUESTIONS.md)). Медиа хранится вне базы.

## Хранилище

Приложение работает через интерфейс и не знает, какой провайдер под ним:

```text
StorageProvider: upload  download  delete  exists  checksum
Реализации: LocalStorage, S3Storage, ArchiveStorage

/memories/{memory_id}/original/
/memories/{memory_id}/processed/
/memories/{memory_id}/transcript/
```

## Модуль ИИ

ИИ, как и хранилище, скрыт за интерфейсом:

```text
AIProvider: transcribe  extract  suggest_question
Реализации: свой сервер, внешний сервис

Свой агент пользователя (позже): входит через отдельный ограниченный интерфейс, например MCP
```

## Порядок обработки

```text
Original → Conversation → Transcript → Extracted facts → Uncertain facts
         → People / Places / Dates → Topics → Memory
```

Оригинал сохраняется и получает хэш до любой обработки. Сбой ИИ не должен приводить к потере записи.

## Сущности

```text
User
  id, name, display_name, created_at
  identity_status, death_status
  designated_executor, backup_executor, posthumous_policy
  archive_preferences, governance_preferences

Memory
  id, owner_id, created_at, recorded_at
  title, description, language, type, status
  media: original_audio, original_video, processed_audio
  transcript, facts[], topics[], people[], places[], dates[]
  access, consents
  integrity: sha256, size, storage_version, version

Fact
  value, kind (person | place | date | other)
  source (author | ai), precision (exact | approximate | unknown)
  confirmed_by_author

Collection    id, owner_id, title, memories[]
Person        id, name                         человек из рассказа, не аккаунт
Mention       memory_id, person_id, linked_user_id, link_confirmed_by
Relationship  связь между людьми               только заложить

Initiative
  id, author, title, description, category, status
  rationale, costs, risks, alternatives
  support_count, created_at
  final_version, voting_params                 фиксируются до голосования

Discussion    initiative_id, author, text, created_at
Vote          id, initiative_id, participant_id, choice, reason, created_at, revision
Decision      initiative_id, quorum, participation, result, mode, implementation, review_date

DeathReport   user_id, reporter_id, level, status, created_at
```

## События

Каждое существенное действие оставляет событие. Это не технический лог, а будущая история проекта, из которой строится «Хроника».

```text
UserJoined  UserLeft
MemoryCreated  MemoryUpdated  MemoryShared  MemoryAccessChanged
InitiativeCreated  CommentAdded  VoteCast  VoteChanged
InitiativeApproved  InitiativeRejected
MemoryDeleted  ConsentChanged
DeathReported  DeathReportRefuted  DeathVerified
```

Журнал нужен в двух частях. События управления публичны. События личных записей видит только владелец, иначе сам журнал раскроет закрытую память.

## Модель угроз

Отдельный документ ещё не написан. Известные угрозы:

- захват проекта компанией, донором или администрацией;
- решение небольшой группы за всех;
- один человек с сотнями аккаунтов;
- оператор с доступом к ключам многих архивов;
- ложное сообщение о смерти;
- ошибочная связь имени с чужим профилем;
- публикация опасных сведений о других людях;
- потеря данных или закрытие организации;
- вывод ИИ, принятый за слова автора;
- расход общих средств на чужое облачное хранилище.
