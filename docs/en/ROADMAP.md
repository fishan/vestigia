# Roadmap

Status: draft v0.1.

## Up to the MVP

| Stage | Result | Criteria from [MVP_SPEC.md](MVP_SPEC.md) |
|---|---|---|
| 0. Groundwork | constitution, manifesto, data model, threat model | — |
| 1. Identity | registration, profile | 1 |
| 2. Recording | audio, original, SHA-256, event log | 2, 3, 19 |
| 3. AI assistant | conversation, transcription, structure, human review | 4, 5, 16 |
| 4. Personal archive | my memories, collections, access, export, deletion | 6, 7, 8, 17 |
| 5. Public memory | publishing an individual recording, quota | 9 |
| 6. Governance | initiatives, discussions, open votes, decisions, notifications | 10–14, 18 |
| 7. Posthumous wishes | executors, wishes, basic statuses | 15 |
| 8. Finances | accounting and the "Where the money goes" page | outside the criteria |

## Status of stage 0

- [x] Manifesto, draft
- [x] Constitution, draft
- [x] Entities and events, draft
- [ ] Decisions on [questions 1–3](OPEN_QUESTIONS.md)
- [x] [Threat model](THREAT_MODEL.md), draft
- [x] [Database schemas](DATA_MODEL.md) and [API](API.md), draft
- [ ] Legal review before public launch

## Status of stage 1

- [x] Sign-in with an emailed code, sessions, repeated confirmation
- [x] Sign-in with Google and Microsoft (the keys are not connected yet); accounts without email; one mailbox, one account
- [x] Accounts without email: a paper card with a number and a QR code
- [x] Profile, language, notification settings
- [x] Private event log linked by hashes
- [x] Account deletion
- [ ] Passkeys
- [x] Close people: invitations, questions to each other, sharing chosen stories
- [x] News from close people, notifications on the device, signs of warmth

## Status of stage 2

- [x] Recording voice in the browser, with pauses
- [x] Recording video: ready, turned off on the server until the community decides
- [x] Parts are kept on the device and sent while the person speaks; a dead battery or a lost connection does not lose the story
- [x] Original with SHA-256, encrypted with its own key
- [x] My memories: listen, name, download, delete, restore
- [ ] A copy prepared for quick seeking, with long pauses removed
- [ ] A second copy of the originals and regular checks

## Status of stage 3

- [x] Speech into text on our own side, in Russian and English
- [x] One fitting question at a time, answered by voice
- [x] People, places, and dates found in the story and confirmed by the author
- [x] The text of the story can be corrected
- [ ] Topics, and the timeline of a life
- [x] Invite your own AI for conversations (MCP)
- [x] Give stories to any chat by a link or as text
- [x] A conversation in Vestigia: a question, an answer with the voice, the next question
- [ ] Processing in an isolated environment without network access on the real server

## After the MVP

The order has not been set:

- groups and parallel options;
- distributed storage and publication of a Merkle root;
- family archive and ancestors' materials;
- inheritance and carrying out posthumous wishes;
- [following and conversation](COMMUNITY.md);
- testimony module;
- councils, auditors, vote delegation;
- archive fund;
- research access;
- partnerships with AI companies.
