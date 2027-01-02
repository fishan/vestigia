# Threat Model

Status: draft v0.1. It describes the planned system and needs review by an independent security specialist before launch.

## What we protect

1. Private recordings, transcripts, and the information extracted from them.
2. Originals: they must not be lost or changed.
3. The person’s will: access, consents, posthumous wishes.
4. Honest decisions: votes, their rules, and their history.
5. The project itself: the domain, code, keys, and accounts.

## Who may cause harm

Strangers and swindlers; acquaintances and relatives; an administrator or host; a company or donor seeking control; an organized group of voters; and ordinary mistakes, which are more frequent than attacks.

## Trust boundaries

```text
device → API → database
             → encrypted file storage
             → isolated media and AI processing
             → key service (separate from storage)
```

The API trusts neither the device nor the content of files. Processing receives only one file and has no access to the internet or the rest of the archive.

## Threats

### Already relevant

| No. | Threat | Protection | What remains |
|---|---|---|---|
| T20 | Someone takes over the project’s domain, email, GitHub, or Cloudflare account | Two-factor protection everywhere; recovery codes kept offline; protection of the main branch | Today everything depends on one person. A second trusted person is needed |

### Before the first real recording

| No. | Threat | Protection | What remains |
|---|---|---|---|
| T24 | During the trial the application works on a home computer that is reachable from the internet | The computer opens no ports: it reaches Cloudflare itself, and only the application answers; the database and the server listen only to this computer; new people come only by invitation; a nearly full disk accepts no recordings | Cloudflare decrypts the traffic on the way. There is no second copy of the recordings yet. If the computer sleeps or breaks, the application is unavailable |
| T1 | Someone takes over an account, for example through the owner’s email | Sign-in by one-time code, Google, Microsoft, Facebook, Telegram, Yahoo, or a paper card, no passwords; an outside account joins an existing one by address only when Google itself runs that mailbox, otherwise only after a code sent to it; alerts about new devices; a repeated check before export, publication, deletion, and changing executors | Whoever controls the mailbox or the account of an outside service can still sign in; a required passkey, which will close this, comes after the MVP. Whoever has seen a paper card can sign in too, unless its owner has made up a secret name. A person close to them may guess that name, though there are only five mistakes a day; if the card is the only way in, a thief who waits for a week gets in unless the owner sees the notice on one of their devices. The digits of a card work only with the owner’s name, and attempts are limited both for one address and for everyone together, though common names are somewhat easier to guess; the owner can replace it. A person with only a card can replace a lost one after a week, and during that week a notice is shown that lets them cancel. An unlocked device stays signed in for up to 180 days after the last visit; alerts are not ready yet |
| T2 | A programming error shows a private recording to a stranger | One access module for every request; denied by default; files are served only through the API; an automated test for each route and each access level | Errors are still possible, so external review is needed |
| T3 | An administrator or host reads private recordings | Files are encrypted, keys are kept apart from storage; the operator panel is “blind” and shows no content ([ADMIN.md](ADMIN.md)); every action of the operator is written with its reason to the person’s log | Someone who controls both the server and the keys can read the data. We must say so openly |
| T4 | A database, disk, or backup is stolen | A separate random 256-bit key and symmetric **AES-256-GCM** encryption for each memory (post-quantum resistant); encrypted backups; the master key is never stored in backups; network traffic is protected with TLS, in modern browsers also with hybrid post-quantum key exchange | Metadata in the database is protected less strongly than files |
| T5 | A recording is lost before or after upload | The device keeps its copy until the server confirms the hash; upload in parts; 3–2–1 copies; regular restore tests | A lost or broken device before the upload finishes |
| T6 | The original is changed unnoticed | Originals are write-once; SHA-256; scheduled checks; a linked event log | Public proof appears only with the Merkle root, after the MVP |
| T7 | A malicious file attacks the media processor or a listener | Type and size checks; processing in an isolated container without network access; files are never served as web pages | Unknown flaws in media libraries, so they need prompt updates. For now the converter is a separate process that may read only its input; full isolation is needed before launch |
| T8 | Private text leaks through logs, error reports, or emails | No names, titles, or transcripts in technical logs; emails contain only a link. Of errors that may quote a piece of a story or an address, only the kind gets into the log | — |
| T9 | An AI guess is taken for the author’s words | A fact is shown only if its words are found in the story; it stores its source and the place in the recording; it counts as the author’s only after confirmation | The author may confirm without reading carefully |
| T10 | Text inside a story gives commands to the AI | The story is passed as data; the model has no access to actions; its answer is checked against a strict format | The model may still suggest a wrong fact |
| T11 | A recording goes to an outside AI company without permission | Outside processing is off by default and needs separate consent naming the company | We cannot check what happens on the company’s side |
| T12 | Deleted data survives in copies | Deleting a memory destroys its key; backups expire on schedule | People who had access may have kept their own copies |
| T31 | Someone who breaks into the server also erases or damages the second copy | Only a separate program has the key of the cloud, and the server does not know it; copies of the database for 30 days; only what is named one by one is removed | Whoever controls the whole computer can reach that key too. A third copy with no connection to the server is needed |
| T19 | The storage is used as a free cloud drive | 1 GB base quota, upload limits, and only audio and video formats | — |
| T35 | A tiny file pretends to be hours of sound, so that the copy for listening fills the disk and the assistant is kept busy for nothing; or one program makes thousands of empty stories | The converter reads only the kinds of files that browsers record and only their sound, and a file no longer than its size allows (at least 4 kbit/s); at most 50 stories may wait to be sent | The trial showed a copy 1000 times larger than the file before the fix |
| T37 | Whoever picks up an open telephone sends the stories away: a link for a chat, the text, or a connected AI, all of them read from far away later | Like taking the whole archive, these need a confirmation within the last ten minutes; refusing, closing a link, and removing an AI need nothing | — |
| T38 | A page open in a browser on the same computer, or another program there, asks the assistant's text model what it is reading | The model answers only with a key that changes at every start and is known only to the server; it does not show its last texts and refuses other sites; it gets none of the server's keys. The tunnel program gets none of them either | On a rented server it will also work apart, without network |
| T39 | One person sends many recordings at once to fill the memory of the server | At most three bodies of one person arrive at the same time; the pages send one after another anyway | — |
| T36 | Limits by address are walked around with IPv6, where one home or rented server holds billions of addresses | Attempts are counted per network (/64), not per address; the common limit for card numbers is large enough not to lock everybody out | A code belongs to the browser that asked for it, so somebody who knows the mailbox can neither replace the code that has just arrived nor use up its attempts. To hold the letters back they need five different networks every hour, and the person sees the flood of letters; the other ways to sign in keep working |
| T27 | The service is abused as a free transcription farm (upload → export text → delete → repeat) | No visible minutes meter for ordinary users; quiet daily upload caps and automatic queue deprioritization or temporary throttling of transcription when freshly transcribed files are systematically deleted (fair use): 600 MB a day; after 230 MB others go first; whoever deletes over 150 MB of fresh texts in a week waits for a day | A determined abuser may create multiple accounts; registration and rate limits are still needed |
| T28 | Dishonest users generate AI or spam stories and pollute the archive or licensed corpora | Voice-first original requirement, daily rate limits, no quota bonuses for volume, speech-authenticity screening (detecting synthetic TTS and repetitive spam), and cleaning before any inclusion in public or licensed corpora | Advanced voice synthesis is hard to distinguish in real time; layered screening before corpus release is required |
| T29 | The operating company abuses its position, overcharges, or locks users in | Open code (AGPL-3.0), open format, unconditional full export, ring-fenced non-profit archive fund, and the community's right to switch to another operator | Migrating a large archive to a new operator still requires coordination and fund resources |

### Within the family

| No. | Threat | Protection | What remains |
|---|---|---|---|
| T15 | A relative or carer uses an older person’s account against their will | Alerts about important actions; deletion can be undone for 14 days | Hard to detect by technical means. A helper does not get access: the account is created on the person’s own device, and only the card opens it elsewhere |

### Before voting

| No. | Threat | Protection | What remains |
|---|---|---|---|
| T16 | One person votes from many accounts | Rate limits and a check for suspicious patterns; votes are open, so anyone can study them | Email does not prove that a person is unique. Until reliable verification exists, votes on protected rules are advisory |
| T17 | The text or the rules of a vote are changed along the way | The final text, its hash, the dates, and the thresholds are frozen before voting | — |

### Before posthumous wishes take effect

| No. | Threat | Protection | What remains |
|---|---|---|---|
| T18 | A living person is reported dead | Only a keeper whom the person has chosen can report, after confirming their identity; a report changes nothing by itself; the person is asked on every page, by notifications, and by letters for a month and ends it with one press, even later; verification needs a document and two reviewers; two false reports take this right away | Forged documents. While the project has one person, a document cannot be confirmed: a second trusted one is needed |
| T30 | Somebody picks up another person’s telephone, or talks an older person into naming them as the keeper | A change needs the person to confirm who they are and is seen in the log; a keeper gets no rights and learns nothing while the rules are not checked; everything can be changed on any day | Persuasion by telephone or in person |

### With later modules

| No. | Threat | Protection | What remains |
|---|---|---|---|
| T23 | A swindler gets among an older person's close people and asks questions | There is no search: only a personal invitation that works once, or a request from someone who was shown the card for friends, which its owner accepts or refuses, with a warning to agree only if the person is known; questions cannot contain links, addresses, or long numbers; at most ten may wait; removing a person closes everything at once | A swindler can still persuade someone by phone to accept an invitation, and choose any name |
| T32 | The page about oneself and the family tree give a swindler the names, dates, and places by which banks and services check people (a mother's maiden name, a place of birth) | All of it is closed until the person turns showing on; only close people see it; it is encrypted in the database | A swindler who has already become a close person sees everything at once. The page does not warn about this yet |
| T33 | Others speak in a story who did not know about the recording or do not want it to be heard | Before a recording, and beside the names of those who took part, we remind that everybody must agree. A story with others marked in it cannot be given to science or AI: the server checks this | We cannot check the consent, nor that everybody has been marked. What a participant can do when they object is not settled: [question 21](OPEN_QUESTIONS.md) |
| T34 | Someone in a family conversation hears what its author has not opened to them | The story itself decides who may listen: it opens only to those who were in the conversation when it was recorded. The author opens it to those who come later. Leaving, being taken out, and parting close access in both directions in one operation; tests check this | What has been heard cannot be unheard: a participant can record the sound with another device |
| T25 | A swindler connects their own “AI” to an older person’s archive, or a real one is tricked by words inside a story | The page of consent shows the real address and the company; unknown services come with a warning; nothing is chosen beforehand; only the text of chosen stories is given; there are no tools to delete, publish, or share; questions cannot contain links or numbers; every reading is in the person’s log; one button disconnects | A person may still agree on the phone. What has been read stays with the company that read it |
| T21 | Swindlers or harassers contact storytellers through following and letters | The module is off until the author turns it on; the rules are in [COMMUNITY.md](COMMUNITY.md) | Older people are a frequent target of fraud |
| T22 | A person’s own AI agent does more than it was allowed to | Separate limited access that can be revoked; no publishing, deleting, or voting ([AI_POLICY.md](AI_POLICY.md)) | The text goes to the company that runs the agent |
| T26 | A secret link made for a chat or a temporary family tree link falls into other hands, or a swindler asks an older person to make one | It is random and stored only as a hash; creation requires fresh identity confirmation; a chat link gives only the text of hand-picked stories for 7 days, and a tree link is read-only (7 or 30 days, notes optionally hidden, no third-party account IDs, rate-limited at 60/hour per IP); pages are closed to search engines; the owner can revoke it at any time, and `alarm -- doors` closes all links at once | Whoever has the link can read and copy what was opened through it; the company of the chat may keep the text |
| T40 | A path bug or symlink in local file storage escapes the storage root directory | Every read, write, file lookup, and delete in `localStorage` checks `lstat` on each path segment and verifies `realpath` root prefix containment; locked with a regression test | — |
| T41 | A recording is in several stories, and through one of them it opens to those to whom it was not opened | Every story is opened by itself, and nothing is said about closed ones. Before a recording is put into another story, the people and AIs that will get it there are named; if an AI will read it or a link leads to it, the owner has to confirm that it is them. Ticks for science and AI do not pass over this way, and a participant named in one story is protected in all stories with the same recording. A recording can be taken out only if it stays in a story that is not deleted | The author may put a recording into an open story without reading the warning |

## What we do not promise

- The project’s server processes recordings, so in the MVP the project technically can read them. Recordings that even the project cannot read are [question 17](OPEN_QUESTIONS.md).
- Anyone who is allowed to listen can make a copy. Revoking access does not erase that copy.

## Checks before launch

- [x] Access tests cover every route: a visitor who is not signed in, a stranger, and someone close without permission. A new route with somebody's number in its address gets into the check by itself (2026-12-31)
- [ ] A backup has been restored on a clean server
- [x] Originals match their hashes after restoration (2026-12-29, on the same computer, in a separate folder)
- [x] Deletion has been checked in the database, storage, and keys; copies of the database in the cloud are erased within 30 days (2026-12-31)
- [x] Technical logs contain no private text, names, addresses, or numbers of people (2026-12-31)
- [ ] Two-factor protection is on for all project accounts
- [ ] A second trusted person can restore the project
- [x] There is [a plan for a leak](INCIDENT.md): what to do, whom we notify, and when (2026-12-31, a draft; a second person has yet to be chosen)
- [x] An internal PoC security audit across 10 attack vectors has been completed, with all confirmed issues fixed and locked by regression tests (`test/security.test.ts` + 168 tests in `test/api.test.ts`, 2027-01-01)
- [ ] An independent external security review and a legal review have been done
