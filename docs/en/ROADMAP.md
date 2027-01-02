# Roadmap

Status: MVP complete (v1.0, closed trial active).

## Up to the MVP

| Stage | Result | Criteria from [MVP_SPEC.md](MVP_SPEC.md) |
|---|---|---|
| 0. Groundwork | constitution, manifesto, data model, threat model | — |
| 1. Identity | registration, profile, close people, notification settings | 1, 12 |
| 2. Recording | audio, original, SHA-256, event log | 2, 3, 13 |
| 3. AI assistant | conversation, transcription, structure, human review | 4, 5, 10 |
| 4. Personal archive | my memories, collections, access for close people, full export, deletion | 6, 7, 8, 11 |
| 5. Consents and quota | 1 GB quota, per-story "for science" and "for AI" checkboxes, Data Contribution Agreement | 6 |
| 6. Posthumous wishes | executors, wishes, basic statuses | 9 |
| 7. Sustainability and finances | pay-for-work and storage-based billing, prepaying ahead, preservation horizon calculator, optional solidarity slider, fair-use AI protection, "Where the money goes" page | outside the criteria |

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
- [x] Sign-in with Google; with Facebook and Telegram; with Microsoft and Yahoo it is ready, but the keys are not connected yet; accounts without email; one mailbox, one account
- [x] Accounts without email: a paper card with a number and a QR code
- [x] Profile, language, notification settings
- [x] Private event log linked by hashes
- [x] Account deletion
- [x] Terms of use at the entrance, and the version accepted is remembered
- [x] Close people: invitations, questions to each other, sharing chosen stories
- [x] News from close people, notifications on the device, signs of warmth
- [x] Questions with the voice, and a page about oneself
- [x] The page about oneself in chapters of life, with a voice greeting, inline name editing, and up to 5 profile photographs (browser compression, EXIF stripping, caption and year, main portrait); lines can be dictated
- [x] Family tree: interactive canvas with two directions (“Ancestors on top” / “Roots below”) and “By generations” view, compass relative panel, portraits, links to stories and close people’s profiles, toggleable non-destructive family layers (with automatic and manual bridge anchoring), per-person sharing, 2× PNG image export, and revocable temporary read-only links (7 or 30 days, confirmation-guarded and rate-limited)
- [x] Reminders to oneself about close people: who is who; dedicated “Questions and answers” page with search, filters, and new-event badges
- [x] Accessibility and appearance: 6 colour themes (including light and dark high contrast), 3 text sizes, 7 fonts, global “Back” button and “How it works” help on every page, and voice dictation on every text input
- [x] Internal PoC security audit (10 attack vectors): third-party UUID isolation in trees, symlink/junction containment in local storage, storage quota accounting on profile photos, server-keyed HMAC vote hashes, confirmation & rate limits on temporary tree links, SHA-pinned GitHub Actions, and automated regression tests (`security.test.ts` + 168 tests in `api.test.ts`)

## Status of stage 2

- [x] Recording voice in the browser, with pauses, plus one-button “Quick start” on Home and Memories
- [x] Recording video: ready, but turned off in this version, and no setting turns it on: only sound for now. A sound file with a picture inside is not accepted
- [x] Parts are kept on the device and sent while the person speaks; a dead battery or a lost connection does not lose the story
- [x] On a phone: an icon on the screen, a screen that stays awake during a story, and a recording that waits when the phone takes the microphone away
- [x] Original with SHA-256, encrypted with its own key
- [x] My memories: listen, name, download, delete, restore
- [x] The whole archive in one file that opens without Vestigia
- [x] The newer things are in that file too: profile photographs, the family tree, the greeting, those who took part in stories, notes about close people, descriptions of collections
- [x] Two separate ticks on every story: for science and for AI, with the [agreement](DATA_AGREEMENT.md) shown before a tick and its version in the log. A story in which several people speak is not contributed
- [x] Quiet limits against abuse: 600 MB a day, and patience with those who upload, take the text, and delete
- [x] Collections: put stories together and open them to someone close as a whole
- [x] Who else took part in a story: close people, relatives from the tree, and any other names
- [x] Shared memories (a family conversation): one subject, everyone answers with their voice when it suits them and stays the owner of their words
- [x] A copy prepared for quick seeking; long pauses can be skipped, and listening can begin at any phrase
- [x] A second copy in another place, a monthly check of both copies, and a way back from it
- [x] The cloud is connected on the live server, and the whole archive has been brought back from it once (2026-12-29)
- [x] [Instructions for bringing the archive back](RESTORE.md) for someone who is not a programmer
- [x] [A plan for a leak](INCIDENT.md): one command signs everybody out and closes the links, another tells everybody by letter and in the app
- [ ] The archive has been brought back on another, clean computer, by the instructions and from a flash drive
- [x] The voice greeting and profile photographs are in the second copy too; erased photos, greetings, and spoken questions are erased there as well
- [x] Dictation is not lost: the voice stays until the person confirms the text, and it may be left instead of a text
- [x] "Another language": the voice is kept even if the assistant does not know the language, and this is said before the recording
- [x] The button "How it works" on the pages of the app: the explanation unfolds right on the screen
- [x] "My memories": a search through the words of the stories, and everything about each story on one page
- [x] Themes: a story is given words such as "Childhood" or "Our home" with one touch, and is found by them later

## Status of stage 3

- [x] Speech into text on our own side, in 25 European languages
- [x] One fitting question at a time, answered by voice
- [x] A separate story grows out of an answer or an addition; the two lead to each other, and the recording is kept once
- [x] Ready stories are linked with each other by choosing from a list
- [x] People, places, and dates found in the story and confirmed by the author
- [x] The text of the story can be corrected; so can its language, and then the assistant listens to it once more
- [x] A timeline of life by decades (with paired non-matching decade colours), milestones from the page about oneself, people (with a direct jump into the family tree), and places from the stories
- [x] Invite your own AI for conversations (MCP)
- [x] Give stories to any chat by a link or as text
- [x] A conversation in Vestigia: a question, an answer with the voice, the next question
- [ ] Processing in an isolated environment without network access on the real server

## Status of stage 6

- [x] A keeper of the archive and a second one, with their consent
- [x] Wishes: what to keep, what to pass on, a letter to the keeper
- [x] A report of death from a keeper, “I am alive”, two people check the document after a month
- [ ] Carrying out the wishes: after the legal review

## Status of stage 7

- [x] The page [Where the money goes](https://vestigia.men/money/) with a calculator of long preservation
- [x] Operator panel v1 ([ADMIN.md](ADMIN.md)): server and backup health, aggregates, invitations, quotas, `fair-use` abuse signals, death-document review queue, audit log, blind closed-test feedback, improvement voting, and the “Write to us” form
- [ ] Prices, payment, and the reserve in the account: after the company and the fund are set up

## After the MVP

The order has not been set:

- governance of the non-profit archive layer (initiatives, discussions, open votes, choosing or replacing the service operator);
- premium features: daily journal mode, annual highlights reel, printed books, family and gift plans;
- groups and parallel options;
- distributed storage and publication of a Merkle root;
- family archive and ancestors' materials;
- inheritance and carrying out posthumous wishes;
- [following and conversation](COMMUNITY.md);
- testimony module;
- councils, auditors, vote delegation;
- archive fund, long-term preservation endowment, and batch migration of sealed archives onto 5D optical glass media (Project Silica / 5D Memory Crystal or equivalent as commercial availability matures);
- pre-allocated future quotas and preservation reserves for children and family;
- passkeys (sign-in with fingerprint or face);
- coming back with a code sent by SMS when every way to sign in is lost: the telephone number is added in the settings;
- cleaned research and AI corpus (strictly by per-story author checkboxes and agreement).
