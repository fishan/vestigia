# Architecture

Status: draft v0.1.

Entities and events are described first, database schemas later.

## Modules

| Module | Responsibility |
|---|---|
| Identity | registration, profile, identity status, death status |
| Memory | recordings, media, metadata, collections |
| Access | who can see what, consents |
| AI | assistant, transcription, information extraction |
| Archive | hashes, versions, copies, export |
| Governance | initiatives, discussions, votes, decisions |
| Funding | donations, expenses, reporting |

Later: Family, Evidence, Inheritance, Research, AI-partnerships.

## System components

```text
Browser → React → API
                   ├─ metadata database
                   ├─ file storage (audio, video)
                   └─ media and AI processing
```

Provisional stack: React, Express, MongoDB ([question 1](OPEN_QUESTIONS.md)). Media is stored outside the database.

## Storage

The application works through an interface and does not know which provider is behind it:

```text
StorageProvider: upload  download  delete  exists  checksum
Implementations: LocalStorage, S3Storage, ArchiveStorage

/memories/{memory_id}/original/
/memories/{memory_id}/processed/
/memories/{memory_id}/transcript/
```

## AI module

AI is hidden behind an interface in the same way as storage:

```text
AIProvider: transcribe  extract  suggest_question
Implementations: own server, external service

User's own agent (later): enters through a separate limited interface, such as MCP
```

## Processing order

```text
Original → Conversation → Transcript → Extracted facts → Uncertain facts
         → People / Places / Dates → Topics → Memory
```

The original is saved and hashed before any processing. An AI failure must not cause a recording to be lost.

## Entities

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
Person        id, name                         a person in a story, not an account
Mention       memory_id, person_id, linked_user_id, link_confirmed_by
Relationship  a link between people            reserved for later

Initiative
  id, author, title, description, category, status
  rationale, costs, risks, alternatives
  support_count, created_at
  final_version, voting_params                 fixed before voting

Discussion    initiative_id, author, text, created_at
Vote          id, initiative_id, participant_id, choice, reason, created_at, revision
Decision      initiative_id, quorum, participation, result, mode, implementation, review_date

DeathReport   user_id, reporter_id, level, status, created_at
```

## Events

Every significant action leaves an event. This is not a technical log but the future history of the project, from which its "Chronicle" is built.

```text
UserJoined  UserLeft
MemoryCreated  MemoryUpdated  MemoryShared  MemoryAccessChanged
InitiativeCreated  CommentAdded  VoteCast  VoteChanged
InitiativeApproved  InitiativeRejected
MemoryDeleted  ConsentChanged
DeathReported  DeathReportRefuted  DeathVerified
```

The log needs two parts. Governance events are public. Events about personal recordings are visible only to their owner; otherwise the log itself would expose private memory.

## Threat model

A separate document has not been written yet. Known threats:

- capture of the project by a company, a donor, or the administration;
- a small group deciding for everyone;
- one person with hundreds of accounts;
- an operator with access to the keys of many archives;
- a false report of death;
- a name wrongly linked to someone else's profile;
- publication of dangerous information about other people;
- data loss or closure of the organization;
- an AI inference taken for the author's words;
- shared funds spent on someone's private cloud storage.
