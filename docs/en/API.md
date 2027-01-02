# API

Status: draft v0.1. Fields are described in [DATA_MODEL.md](DATA_MODEL.md), protection in [THREAT_MODEL.md](THREAT_MODEL.md).

## General rules

- The base address is `/api/v1`. Requests and responses are JSON in UTF-8, and times are in UTC.
- A session is kept in a protected cookie that scripts cannot read. Requests that change something are accepted only from our own site.
- A session ends 180 days after the last visit. Dangerous actions still need a fresh confirmation.
- Lists are returned in pages: `?limit=` and `?cursor=`.
- Changes include the `version` the person saw. If it is outdated, the answer is `409`, and nobody’s edit is lost silently.
- Creation accepts an `Idempotency-Key`, so a repeated request does not create a duplicate.
- If access is denied, the answer is `404`, the same as for something that does not exist. This way the API does not reveal that a private memory exists.
- Private responses are not cached.

## Who can call

| Mark | Meaning |
|---|---|
| — | anyone, without signing in |
| U | a signed-in person |
| O | only the owner or author |
| A | close people to whom the owner has given access |
| C | identity must have been confirmed within the last 10 minutes |
| M | a moderator; every action is logged |
| Op | the operator (`admin`) |

## Requests

### Sign-in

| Request | Who | What it does |
|---|---|---|
| `POST /auth/code` | — | Send a one-time code to an email address. The code belongs to the browser that asked for it (a cookie): somebody else asking for a code to the same address neither replaces nor uses it up. At most 4 letters an hour from one network and 10 in all to one address |
| `POST /auth/verify` | — | Exchange the code for a session, in the same browser that asked for it, with at most 3 attempts; a new person registers here |
| `POST /auth/start` | — | Create an account without email; the answer contains the card, shown only once |
| `POST /auth/card/sign-in` | — | Sign in with the QR code of the card, or with its 12 digits and the person’s present name; if the person has made up a secret name, it is needed in both cases as `secret` |
| `POST /auth/card/look` | — | For whoever has the card: whether there is a secret name, the person’s own reminder, and when the card will open without the name |
| `POST /auth/card/forgot` | — | The secret name is forgotten: start the one-week wait. Only if the card is the only way in |
| `DELETE /auth/card/forgot` | U | Stop that wait |
| `PUT /auth/card/secret` | C | Set or remove the secret name and the reminder; confirmation is not needed until the card is kept |
| `POST /auth/card` | C | Make a new card; the old one stops working. Confirmation is not needed if the card is the only way in and was not saved yet, or was reported lost a week ago, or if somebody with the card waits to be let in without the secret name |
| `POST /auth/card/saved` | U | The number is written down or printed |
| `POST /auth/card/lost` | U | Report the card lost and start the one-week wait |
| `DELETE /auth/card/lost` | U | The card has been found |
| `GET /auth/join` | — | What this browser has already proven, to fill in the email address |
| `POST /auth/join/separate` | — | Create a separate account if the one found belongs to someone else |
| `POST /auth/passkey/options` | — | After the MVP: start sign-in or registration with a passkey |
| `POST /auth/passkey/verify` | — | After the MVP: finish it |
| `GET /auth/providers` | — | Which outside services are switched on |
| `POST /auth/providers/{provider}` | — | Start sign-in with `google`, `microsoft`, `facebook`, `telegram`, or `yahoo`; the answer is the address to open |
| `GET /auth/{provider}/callback` | — | The browser returns here from the service; opens the main page with `?sign_in=` and the result |
| `POST /auth/confirm` | U | Confirm identity again for dangerous actions, with an emailed code, the card, or the last 4 digits of its number |
| `POST /auth/confirm/{provider}` | U | The same through an added service |
| `GET /auth/methods` | U | My ways to sign in |
| `POST /auth/methods/{provider}` | C | Add a service |
| `DELETE /auth/methods/{provider}` | C | Remove a service; the last way to sign in cannot be removed |
| `POST /auth/email` | C | Add or change email with a code sent to the new address |
| `GET /auth/sessions` | U | List devices |
| `DELETE /auth/sessions/{id}` | U | Sign a device out; `current` means this one; an empty account without email is removed on the way out, one with stories asks to keep the card first and can still be left without it |

### My profile

| Request | Who | What it does |
|---|---|---|
| `GET /me` | U | Profile, settings, used storage. `features.speech` lists the languages in which stories can be told on this server |
| `PATCH /me` | U | Change the name, `language` (of the pages), `speech_language` (of the stories), or preferences |
| `GET /me/legacy` | U | My wishes for the archive in the future |
| `PUT /me/legacy` | C | Write them down: `mode`, `collections`, up to two keepers (`person`, or `name` and `contact`), `letter`, `donations`. Nothing is carried out |
| `GET /keeping` | U | Who trusts me with their archive; I see neither the wishes nor the letter |
| `POST`, `DELETE /keeping/{person}` | U | Agree to be a keeper, or step back on any day |
| `GET /keeping/{person}/death` | U | The report about a person who trusts me with their archive, if there is one |
| `POST /keeping/{person}/death` | C | Tell that this person has died; changes nothing by itself |
| `DELETE /keeping/{person}/death` | U | Take my report back |
| `PUT /keeping/{person}/death/document?type=` | U | Send a document: PDF, JPEG, or PNG up to 10 MB, with `X-Part-SHA256` |
| `POST /me/alive` | U | Answer “I am alive” to a report of death; `GET /me` tells about it in `reported` |
| `GET /me/events` | U | My event log |
| `GET`, `PUT /me/about` | U | What I tell about myself: `items` (`kind`, `text`, `when`) and `shown`, whether close people see it |
| `GET /me/about/greeting/meta` | U | Whether I have a voice greeting, and how long it is |
| `GET`, `DELETE /me/about/greeting` | U | Listen to my greeting, or remove it |
| `POST /me/about/greeting?duration_ms` | U | Record a greeting: the recording is the body, its SHA-256 is in `X-Part-SHA256`, up to a minute in the app |
| `GET /me/about/photos` | U | List profile photographs (up to 5): `id`, `main`, `caption`, `year`, `size`, `created_at` |
| `POST /me/about/photos?caption&year&main` | U | Upload a profile photograph (JPEG, PNG, or WebP up to 2 MB, with `X-Part-SHA256`; the browser resizes and strips EXIF first; size counts toward `used_bytes` quota) |
| `PATCH /me/about/photos/{photo}` | U | Update `caption`, `year`, or make the photograph the main portrait (`main: true`) |
| `GET`, `DELETE /me/about/photos/{photo}` | U | Fetch or delete one of my profile photographs |
| `POST /contact` | U | Blind “Write to us” form from the home page: `text`, `device`, and, if the message was dictated, `notes` (the ids of the dictations): their voice goes with the text. No `user_id` |
| `POST /feedback` | U, tester | Blind feedback from the closed test: `kind` (`bug` or `idea`), `text`, the section `place` without identifiers, `device`, and `notes` as in `/contact`; no `user_id` |
| `GET /ideas`, `POST /ideas/{id}/vote` | U, tester | Proposals for improvement and my vote; a second press takes the vote back |
| `GET /tester/notices`, `POST /tester/notices/{id}/dismiss` | U, tester | Notices from the developer, and “read” |
| `GET`, `PUT /me/tree` | U | The family tree, up to 300 people: `role`, `label`, `name`, `years`, `note`, graph links `parent_ids` / `partner_ids` / `sibling_ids`, and `person_ids` (account link among close people). When shown to another person, the server strips all foreign `person_ids` |
| `GET /me/tree/sharing`, `PUT`, `DELETE /me/tree/sharing/{person}` | U | Per-person list of close people allowed to view my family tree. Until a choice is made, the tree is seen by those who see the page “About me”; after the first choice only that list counts, even while the page is closed; returns `404` for unknown UUIDs |
| `GET /me/tree/layers` | U | Family trees shared with me by close people, overlaid as toggleable non-destructive family layers |
| `GET /me/tree/links`, `POST /me/tree/links`, `DELETE /me/tree/links/{id}` | U / C | Revocable temporary read-only tree links (7 or 30 days, with `hide_notes`). Creation requires fresh confirmation (`C`) and is logged in the audit chain |
| `GET /tree/{token}` | — | Public read-only family tree view by temporary link (no `person_ids`, rate-limited at `60/hour` per IP, disabled if the owner is blocked or emergency `closeDoors` is run) |
| `POST /notes?kind&of&mode&duration_ms&place` | U | Speak instead of typing: about a story (`memory`), a collection (`collection`), someone close (`person`), words for the keeper (`legacy`, without `of`, right after confirming who one is), or a line about oneself or for the tree (`dictate`, without `of`; `place` is the page and the field it was said for, `#/about/tree\|tree.<id>.name`, so that words that were not saved wait there). `append` adds, `replace` replaces. An empty result changes nothing |
| `GET /notes?kind&of`, `GET /notes/{id}` | O | What has become of it: `waiting`, `written`, `unclear`, `kept`. Whoever a collection is open to sees its `kept` notes |
| `GET /notes/{id}/voice` | O | Listen |
| `POST /notes/{id}/again` | O | Try again |
| `POST /notes/{id}/undo` | O | Bring the old text back, as long as the new one has not been changed by hand |
| `PUT /notes/{id}/keep` | O | The voice stays: beside the right text, or instead of a text |
| `PUT /notes/{id}/keep` for `dictate`: `{at, of?, field, text?, replace?}` | O | Keep the voice beside the saved text: `memory` (`title`, `when`, `description`, `photo.<id>.caption`, `photo.<id>.year`, `fact.<id>.value`, `fact.<id>.relation`, `words.<recording>.<number of the passage>`, and also `theme` and `participant` with the words themselves in `text`), `circle` (`title`), `legacy` (`keeper`, `contact` with `text`), `collection` (`title`), `self` (`name`, `full`, `line.<id>.text`, `line.<id>.when`, photographs), `tree` (`<id>.name`, `years`, `label`, `note`). `replace` erases the earlier voice of this field. Counts towards the quota |
| `GET /voices?at&of` | U | Voices beside texts: `id`, `field`, and `text` with themes, participants, and keepers. Heard by those who read the text itself: listeners of a story get its title, the captions of photographs, the participants, and the corrected text of recordings; the name of a conversation is heard by everyone in it, keepers only by the person, the full name is heard only by the person; `404` for everybody else. The sound comes from `GET /notes/{id}/voice` |
| `DELETE /notes/{id}` | O | The recording is not needed: only now the voice is erased |
| `GET /overview` | U | The first page: what my archive holds, how many close people I have and how many questions they have asked, a conversation that waits for me, and the totals of the project once there are at least 10 people |
| `GET /life` | U | The timeline of a life: stories and lines about oneself in the order of years, stories without a time, people (also those who took part in a story), and places. Only what the author has written or confirmed |
| `DELETE /me` | C | Delete the account |

### Close people

| Request | Who | What it does |
|---|---|---|
| `GET /people` | U | People close to me; each with `note` (my private reminder) and `avatar` (main photo `id` if “About me” is shown) |
| `GET /people/{id}` | U | Everything between us: stories open to me, mine that are open to this person, the questions of both. If the person shows the page about themselves, also `about`, `greeting`, and `photos`; `tree` if the tree is open to me |
| `GET /people/{id}/about/greeting` | U | Listen to the greeting of someone close, if they show it |
| `GET /people/{id}/about/photos/{photo}` | U | View a profile photograph of someone close, if they show “About me” |
| `PUT /people/{id}/note` | U | A reminder to myself of who this is; the person never sees it |
| `DELETE /people/{id}` | U | Part: shared stories and questions close at once, in both directions |
| `POST /invites` | U | An invitation for one person, valid for 14 days. While registration is by invitation, requests that create an account carry it as `invite` |
| `POST /invites/look` | — | See who the invitation is from; limited by address |
| `POST /invites/accept` | U | Accept; the invitation stops working |
| `GET /friend-card` | U | The link in my card “Be friends with me”; the same every time |
| `POST /friend-card` | U | Make a new one; the old one stops working |
| `POST /friends/look` | — | See whose card it is; limited by address |
| `POST /friends/ask` | U | Ask the owner of the card to be friends |
| `GET /friends/requests` | U | Who asks me |
| `POST /friends/requests/{id}` | U | Agree |
| `DELETE /friends/requests/{id}` | U | Refuse; the one who asked is not told |
| `GET /news` | U | What has come from close people and has not been seen yet; for those who check documents also `report` (a new report of a death) and `check` (a document waits for a decision and cannot be marked as seen) |
| `POST /news/seen` | U | Mark it as seen |
| `GET /devices` | U | The public key for notifications |
| `PUT /devices` | U | Send notifications to this device while I am signed in on it |
| `DELETE /devices` | U | Stop sending them here |
| `GET /asks` | U | Questions to me (`to_me` and answered `answered_to_me`) and from me (`from_me`) |
| `POST /asks` | U | Ask someone close, if needed about a story they opened to me. `notes` are the ids of the dictations of this question: their voice goes with it, and several recordings are joined into one |
| `POST /asks/voice?to&about&duration_ms` | U | Ask with the voice: the recording is the body, its SHA-256 is in `X-Part-SHA256`, up to two minutes in the application. The program writes the words down later |
| `GET /asks/{id}` | U | One question on a page of its own: who, about what, and whether there is an answer; `recording` is the answer with its text (`words`) if I may hear it. The one who asked learns of it only after the story is opened to them |
| `GET /asks/{id}/voice` | U | Hear the question; only the one who asked and the one who was asked, or everyone in the family conversation where it was asked |
| `POST /asks/own` | U | Keep a question for myself, for example from a conversation with an AI |
| `DELETE /asks/{id}` | U | Take a question away; either side may do it |

People cannot be searched for. Links, addresses, and long numbers are refused in questions.

### Memories

| Request | Who | What it does |
|---|---|---|
| `POST /memories` | U | Create a draft (`circle` makes it a reply in a family conversation); `client_id` from the device protects against duplicates, `language` is the language of the story |
| `POST /memories/search` | U | "My memories": `text` looks through names, descriptions, years, themes, participants, collections, questions, and what was said; `show` (`all`, `waiting`, `open`, `closed`, `together`, `loose`, `unthemed`), `theme` (only the stories with this theme), `sort` (`new`, `old`, `long`), `skip`, `limit`, `only` (one story). With every story: its length, questions, who may hear it, themes, collections. `themes` lists all themes with the number of stories. The words looked for are in the body, so that they do not stay in addresses and logs |
| `GET /memories` | U | My archive; `?deleted=true` shows what can still be restored, `?shared=true` what others opened to me; `participated` on a story means that I speak in it myself |
| `GET /memories/{id}` | A | One memory. Someone it is open to gets the text of every recording too: `words` (as corrected by the author, if it was; `null` if there is no text) |
| `PATCH /memories/{id}` | O | Correct the title, description, `when` (when it happened, in one’s own words: “1956”, “the 50s”, “I was 8”), `participants`: who else speaks in the recording (`name`, and if wanted the `person_id` of someone close and the `relative_id` from the tree). Those the story is open to see only the names. As soon as anyone is marked, the `donations` ticks of the story are taken off. `themes`: the themes of the story, up to 12 words or short phrases, seen only by the author |
| `GET /memories/{id}/themes` | O | The themes of the story (`themes`), what to choose from (`choices`: one's own that were used before, then the ready ones), and suggestions by the words of the story (`suggested`). They need no AI model |
| `GET /memories/{id}/access` | O | Who may listen, who has listened, and who is waiting for this answer |
| `PUT`, `DELETE /memories/{id}/access/{person}` | O | Open the memory to someone close, or close it |
| `DELETE /memories/{id}` | O | Delete; it can be restored for 14 days, so no confirmation is asked for |
| `POST /memories/{id}/restore` | O | Restore |
| `POST /memories/{id}/photos?caption&year` | O | Attach a photograph to the story (JPEG, PNG, or WebP up to 2 MB, at most 5 for a story, with `X-Part-SHA256`); the file is encrypted with the key of the story and counts toward the quota |
| `PATCH`, `DELETE /memories/{id}/photos/{photo}` | O | Change the caption and the year, or delete the photograph |
| `GET /memories/{id}/photos/{photo}` | A | See the photograph; it is open to the same people as the story |

### Recording

| Request | Who | What it does |
|---|---|---|
| `POST /memories/{id}/uploads` | O | Start an upload (only sound for now: video is turned off in this version, `features.video` in `GET /me` is always `false`; a sound file with a picture inside is refused with `video_off`), also an answer to a question or an addition (`client_id`, `question_id`); returns the parts already received. `talk` (`opening`, `title`) begins a conversation with this recording and is the consent to the assistant |
| `PUT /uploads/{id}/parts/{n}` | O | Send a part of up to 8 MB with its SHA-256 in `X-Part-SHA256`; repeating is safe |
| `POST /uploads/{id}/complete` | O | Put the parts together, check the original, and save the memory; repeating is safe |
| `GET /memories/{id}/media/{media_id}` | A | Listen or watch; supports partial requests |
| `GET /memories/{id}/media/{media_id}/listening` | A | The copy for listening, which can be moved to any moment at once; it appears soon after the recording, and `listening` in the memory then holds its length and long pauses |
| `POST /memories/{id}/heard` | A | A listener pressed “play” or said that they have read it; the owner sees it |
| `PUT /memories/{id}/sign` | A | A listener’s sign of warmth, one of six, or `null`; only the owner sees it |

### Assistant

| Request | Who | What it does |
|---|---|---|
| `GET /memories/{id}/assistant` | O | What it is doing, the question of the conversation (`null` outside it), facts, and the text |
| `POST /memories/{id}/branches` | O | A new story that begins with a recording of this one (`media`, `client_id`). Nothing is copied: the recording is in both stories. The new one is open to the same close people. In `GET /memories/{id}` every recording has `also`: the other stories it is in, only those this person may hear; for the author with the description too |
| `GET /memories/{id}/media/{media}/stories/{memory}` | O | What will happen if the recording is put into the other story: which `people` will hear it, which AIs (`agents`) will read it, how many valid `links` lead there, and whether the ticks for science and AI will be taken off (`withdrawn`) |
| `PUT /memories/{id}/media/{media}/stories/{memory}` | O | Needs a fresh confirmation if an AI or the holder of a link will see the text. Put a recording of this story at the end of another ready story too. Participants marked in the first story go with it, and then the second is withdrawn from science and AI training |
| `DELETE /memories/{id}/media/{media}` | O | Take a recording out of this story. Only if it is in another as well: a voice cannot be erased this way |
| `PUT` / `DELETE /memories/{id}/links/{memory}` | O | Link two ready stories, or remove the link. It is seen from both sides; the stories and who may hear them stay as they were. In `GET /memories/{id}` this is `linked`, again only the stories this person may hear |
| `PUT /memories/{id}/consents` | O | Allow the voice to be written down in words, or stop it; `remember` covers new stories |
| `GET`, `PUT /memories/{id}/donations` | O | Whether this story may serve `science` and `ai_training`: two separate answers, both `false` at first. If others are marked in the story, a tick is refused with `others_speak` |
| `POST /memories/{id}/assistant/skip` | O | Another question in the conversation |
| `POST /talk` | U | Someone has come to talk: the models get ready |
| `POST /talk/topics` | U | Name a `topic`, or ask to suggest one (`before`: suggestions already seen). Returns `id` |
| `GET /talk/topics/{id}` | U | The first `question` about it, or `null` while the assistant is thinking. Kept encrypted for a day |
| `PUT /memories/{id}/talk` | O | Begin a conversation (`on`), in which every answer brings the next question, or end it. Beginning is the consent to the assistant |
| `POST /memories/{id}/confirm` | O | “Everything is right”: people, places, and dates become the author’s own words |
| `PUT /memories/{id}/language` | O | Put right the language of a story: the assistant listens once more. The old text stays until there is a new one; what the author has corrected does not change |
| `PUT /memories/{id}/transcript` | O | Save a corrected text of the recording `media_id`; the machine one is kept |

### Shared memories (family conversations)

One subject, and everyone answers with their own voice. A reply is an ordinary story of its author: `POST /memories` with the field `circle`, and then the upload as always. Once it is saved, it opens by itself to those who were already in the conversation. The replies of others come only from here; they are not in `GET /memories?shared=true`.

| Request | Who | What it does |
|---|---|---|
| `GET /circles` | U | My conversations: how many voices, how many new ones, and whether a question waits for me |
| `POST /circles` | U | Begin a conversation: `title` and `people`, from one to eleven close people |
| `GET /circles/{id}` | A | The whole conversation in order: replies with their text, and questions; `hear` is who will hear my next reply, `newcomers` is who came later and waits for my decision |
| `PATCH /circles/{id}` | O | Change the subject |
| `PUT /circles/{id}/people/{person}` | O | Invite one more close person |
| `DELETE /circles/{id}/people/{person}` | A | Leave; the one who began the conversation may also take somebody out. The replies of whoever has gone close to the others and stay in their own archive |
| `PUT /circles/{id}/newcomers/{person}` | A | `open` what I said before to someone who came later, or keep it closed |
| `POST /circles/{id}/asks` | A | Ask one person in the conversation (`to`, `text`, `notes` as in `/asks`); everyone sees the question and hears the answer |
| `POST /circles/{id}/asks/voice?to&duration_ms` | A | The same with the voice |

Here A is anyone in the conversation, and O the one who began it. When they leave, the next person in the list takes over the inviting.

### Collections and export

| Request | Who | What it does |
|---|---|---|
| `GET /collections` | U | My collections and those opened to me |
| `POST /collections` | U | Create a collection; `memory` puts the first story in at once |
| `GET /collections/{id}` | A | The stories of a collection; a listener sees only those open to them |
| `PATCH /collections/{id}` | O | Change its title and description |
| `PUT`, `DELETE /collections/{id}/memories/{memory}` | O | Add a story or take it out |
| `PUT`, `DELETE /collections/{id}/people/{person}` | O | Open the collection to someone close, or close it. Its stories open and close with it; a story held by another collection open to the same person stays open |
| `DELETE /collections/{id}` | O | Take it apart; the stories stay with their author |
| `GET /me/export` | C | The entire archive as one ZIP file: recordings, texts, questions, the greeting, the page about oneself, the family tree as a list and as one large picture (SVG with links, photographs, and notes), voices beside their texts, those who took part in stories, one’s own notes about close people, collections, a page that opens without the internet, and `archive.json` with SHA-256 checksums. |

### Governance

| Request | Who | What it does |
|---|---|---|
| `GET /initiatives` | — | List with filters by status and category |
| `POST /initiatives` | U | Propose an idea |
| `GET /initiatives/{id}` | — | Text, risks, dates, result |
| `PATCH /initiatives/{id}` | O | Edit before the final draft |
| `PUT /initiatives/{id}/support` | U | Support |
| `DELETE /initiatives/{id}/support` | U | Withdraw support |
| `GET /initiatives/{id}/comments` | — | Discussion |
| `POST /initiatives/{id}/comments` | U | Add an argument, risk, question, or answer |
| `POST /initiatives/{id}/finalize` | O | Freeze the text and voting rules |
| `PUT /initiatives/{id}/vote` | U | Vote or change the vote, with a reason if desired |
| `GET /initiatives/{id}/votes` | — | Who voted, how, and why |
| `GET /decisions` | — | History of decisions |
| `GET /chronicle` | — | Public event log |
| `GET /parameters` | — | Current quorums, thresholds, and periods |

### Safety and money

| Request | Who | What it does |
|---|---|---|
| `POST /admin/enter` | M | Enter the panel; identity confirmed within the last 30 minutes |
| `GET /admin/health` | M | Disk, database, second copy, queues, letters; the list of failures only for the operator |
| `POST /admin/work/{id}/repeat` | Op | Repeat work that has failed |
| `GET /admin/statistics` | Op | Numbers without names |
| `GET /admin/invites`, `POST /admin/invites` | Op | Invitations from the project; the link is shown once |
| `DELETE /admin/invites/{id}` | Op | Take back an unused one |
| `GET /admin/signals` | Op | Unusual use in 7 days |
| `POST /admin/accounts/find` | Op | One account by its exact `id` or `email`; service fields only |
| `PUT /admin/accounts/{id}/quota` | Op | Space: `quota_bytes` |
| `PUT /admin/accounts/{id}/pause` | Op | Pause transcription: `paused` |
| `PUT /admin/accounts/{id}/block` | Op | Block: `blocked` |
| `PUT /admin/accounts/{id}/role` | Op | `participant` or `moderator` |
| `PUT /admin/accounts/{id}/tester` | Op | Turn the tools of the closed test on or off: `tester` |
| `GET /admin/feedback` | Op | Blind feedback, proposals, and notices |
| `GET /admin/feedback/{id}/voice` | Op | Hear a message that its author dictated to the developer |
| `PUT`, `DELETE /admin/feedback/{id}` | Op | Mark feedback as dealt with, or delete it |
| `POST /admin/ideas`, `PUT`, `DELETE /admin/ideas/{id}` | Op | Publish, change, or remove a proposal |
| `POST /admin/tester/notices`, `DELETE /admin/tester/notices/{id}` | Op | A notice for testers inside the application |
| `GET /admin/deaths` | M | Reports of death, without names |
| `GET /admin/deaths/{id}/document` | M | The document; `X-Document` holds its hash and `X-Person` the name to compare with. Every look is written down. For the first 30 days after the report the answer is `too_early` |
| `POST /admin/deaths/{id}` | M | `good` or not, for exactly the document with this `sha256` |
| `GET /admin/journal` | Op | The log of actions and a check that it is whole |
| `GET /funding` | — | Where the money goes |

Every `/admin/*` request that changes something needs a `reason` in its body (for an invitation it is the `note`) and goes to two logs: the one of the staff and the one of the person. The exception is feedback, proposals, and notices for testers: they concern nobody's account, so they need no reason and are not logged. The rules of the panel: [ADMIN.md](ADMIN.md).

## Recording a memory, step by step

1. `POST /memories` creates a draft.
2. The device records and stores the parts locally while sending them.
   If the device goes silent for a day, the server saves the story from the parts it has.
3. `complete` compares hashes. Only after a match may the device erase its copy.
4. If there is consent, transcription starts. The assistant asks questions only in a conversation, one at a time.
5. `structure` suggests facts marked `source: "ai"`.
6. The person corrects them and calls `confirm`.
7. Access stays `private` until the person changes it.

If the AI is unavailable, steps 1–3 and 6–7 still work.

## Voting

- Dates, quorum, threshold, and text are frozen by `finalize`.
- “Abstain” counts toward the quorum but not toward the threshold.
- A vote can be changed until voting ends; earlier revisions remain visible.
- The result always contains `did_not_vote`.

```json
PUT /api/v1/initiatives/{id}/vote
{ "choice": "against", "reason": "The system would depend on a single supplier." }

GET /api/v1/initiatives/{id}
{
  "status": "DECIDED",
  "result": {
    "eligible": 100000, "for": 15000, "against": 5000, "abstain": 0,
    "did_not_vote": 80000, "quorum_reached": true, "result": "accepted"
  }
}
```

## A person’s own AI

An AI connects through MCP at `/mcp` (Streamable HTTP, versions 2025-03-26 to 2026-07-28), after the person has agreed on a page of Vestigia. Permission follows OAuth 2.1 with PKCE; services register themselves. The addresses are described in `/.well-known/oauth-protected-resource/mcp` and `/.well-known/oauth-authorization-server`.

| Tool | What it does |
|---|---|
| `list_stories` | The stories the person has opened to this AI, and the state of its questions |
| `read_story` | The text of an opened story and the facts the person has confirmed, by pages; no recordings |
| `leave_question` | A question that waits in Vestigia for an answer by voice; at most 3 may wait, and at most 20 can be left in a day |

Instructions for the AI itself, how to connect and how to treat the stories, are open to everyone at `/SKILL.md`; the source is [app/skills/vestigia/SKILL.md](../../app/skills/vestigia/SKILL.md).

There are no tools to publish, delete, share, or change anything. The AI gets no photographs, family tree, “About me” page, themes of stories, or list of close people, even if these are open to some people.

In the application (settings, “Advanced and technical settings”, “My own AI”):

| Request | Who | What it does |
|---|---|---|
| `GET /agents` | U | The address for connecting, the address of the instructions, and the AIs already connected |
| `GET /agents/requests/{id}` | U | Who asks to be connected: the name it gives, the address, and the company behind it if we know it |
| `POST /agents/requests/{id}` | U | Allow with chosen stories, or refuse. Allowing needs a fresh confirmation (`C`), refusing never does |
| `PUT /agents/{id}` | C | Choose the stories again; `fresh` opens the future ones |
| `PUT, DELETE /agents/{id}/memories/{memory}` | U | Open or close one story. Closing needs nothing, opening a fresh confirmation (`C`) |
| `DELETE /agents/{id}` | U | Disconnect; its keys stop working at once |

### Stories for a chat by a link

Most chats on a phone cannot connect to anything, so a person can give them a secret link or the text itself.

| Request | Who | What it does |
|---|---|---|
| `GET /readings` | U | Which of my stories have a text, and the links that work now |
| `POST /readings` | C | Make a link to chosen stories. It works for 7 days and is shown only once |
| `POST /readings/text` | C | The same stories as text, to be sent to the chat |
| `DELETE /readings/{id}` | U | Close the link at once |

`GET /read/{secret}` is a plain page without scripts, outside `/api/v1`. It holds the text of the chosen stories, the facts the person has confirmed, and advice for the AI. Long texts have parts: `/read/{secret}/2`. Recordings are never given.

An AI may offer the link `/#question=…`. Vestigia shows this question, and the person decides whether to answer it with their voice.

## Errors

```json
{ "error": { "code": "not_found", "message": "...", "request_id": "..." } }
```

| Status | Code | Meaning |
|---|---|---|
| 400 | `invalid_request` | The request is malformed |
| 400 | `recording_too_short` | A recording shorter than two seconds is not kept |
| 400 | `photo_kind` | A JPEG, PNG, or WebP photograph is needed |
| 401 | `sign_in_required` | Sign-in is needed |
| 403 | `confirmation_required` | Identity must be confirmed again |
| 403 | `staff_only` | Only for those who look after the server |
| 403 | `panel_closed` | The panel has closed after an hour without requests |
| 403 | `account_blocked` | The account is blocked; the archive can still be downloaded |
| 404 | `not_found` | It does not exist or is not open to you |
| 409 | `version_conflict` | The object has changed in the meantime |
| 409 | `email_taken` | The address belongs to another account |
| 401 | `wrong_card` | There is no card with this number, or the name is not the one of its owner; the answer is the same |
| 403 | `secret_needed` | The card has a secret name |
| 401 | `wrong_secret` | The secret name is different |
| 429 | `too_many_secrets` | Five mistakes with this card today |
| 400 | `secret_known`, `hint_tells` | The secret name is in the profile, or the reminder contains it |
| 409 | `friend_card_old` | The card for friends no longer works |
| 409 | `last_method` | This is the only way to sign in |
| 409 | `card_first` | There is no way back yet: the card number has not been kept |
| 409 | `parts_missing` | Not all parts have arrived yet |
| 409 | `too_many_photos` | There are already five photographs |
| 409 | `too_many_links` | The story already has a hundred links |
| 409 | `part_differs` | A different part with this number is already here |
| 409 | `wrong_stage` | Not allowed at this stage of the initiative |
| 413 | `quota_exceeded` | Not enough space |
| 413 | `photo_size` | The photograph is larger than 2 MB |
| 422 | `hash_mismatch` | The file was damaged in transfer |
| 429 | `too_many_requests` | Try again later |

## Not in this version

Following and letters ([COMMUNITY.md](COMMUNITY.md)), the family archive, and research access. They will be separate modules and will use the same access checks.
