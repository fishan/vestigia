# Decision Log

## The founder's positions

Items marked "tentative" were voiced as suggestions, not as final decisions.

| No. | Decision |
|---|---|
| 1 | People, above all older people, leave audio and video memories for their heirs |
| 2 | This is a place to leave one's humanity, not a chat |
| 3 | People can choose to make recordings open, including for training neural networks |
| 4 | Smart recording: remove pauses, add tags, take older people into account |
| 5 | ~~The project is non-profit, funded by donations, fully open, and governed by voting~~ *(superseded 2026-12-29: the archive and data are non-profit, while a commercial operator runs the service)* |
| 6 | People own their memories; exploiting them for profit is ruled out |
| 7 | ~~Voting and the discussion of proposals and risks are the second half of the project~~ *(refined 2026-12-29: applies to the non-profit archive layer and is postponed until after the MVP)* |
| 8 | Voting is open, with comments; decisions and discussions are memory too |
| 9 | Those who disagree are given the conditions they prefer, not forbidden them or pushed into conflict |
| 10 | Mentions of people are testimony; falsehood and interpretation are handled by voting and profile settings (tentative) |
| 11 | There must be permanent principles, and rules that can be changed by voting |
| 12 | No annoying notifications; a small circle does not decide for everyone; results can be turned on in settings (tentative) |
| 13 | Protection against false reports of death is needed |
| 14 | Do not lose what is valuable, but do not pay for someone's cloud storage with shared funds |
| 15 | Storing the data of people who have died must not consume all the funds |
| 16 | ~~Quotas can be increased for publicly available memories (tentative)~~ *(superseded 2026-12-29: volume of publications does not automatically grant extra quota, to prevent spam)* |
| 17 | Ancestors' materials are for the future |
| 18 | Cooperation with AI companies is possible: discounts and funding (tentative) |
| 19 | An AI assistant fills in the fields through conversation from the first version (tentative) |

## Decisions by date

| Date | Decision |
|---|---|
| 2026-12-28 | The name is Vestigia, the domain is vestigia.men |
| 2026-12-28 | Public repository on GitHub |
| 2026-12-28 | Documentation in English and Russian, other languages later |
| 2026-12-28 | The code license is AGPL-3.0 |
| 2026-12-28 | The project email is vestigia.men@gmail.com |
| 2026-12-28 | The git repository uses the SHA-256 object format |
| 2026-12-28 | AI is a replaceable module |
| 2026-12-28 | People will be able to connect their own AI agent through MCP; the project does not charge for this |
| 2026-12-28 | Voices are recorded by Vestigia, not by the agent |
| 2026-12-28 | Most people talk with an AI in a chat on their phone, where nothing can be connected. For them there is a secret link to the text of chosen stories, or the text itself; MCP stays for those who can use it |
| 2026-12-28 | The application is tried out at app.vestigia.men from the founder's computer through Cloudflare Tunnel, before there is a server. It has its own database and keys |
| 2026-12-28 | During the trial new people come only by invitation from someone who is already here, one invitation for one person, with 1 GB for each (tentative) |
| 2026-12-28 | The built-in assistant stays small. For conversations a person invites their own AI through MCP; this is done before the MVP is complete |
| 2026-12-28 | The project may later run its own AI model (tentative) |
| 2026-12-28 | Following storytellers and talking with them will be an optional module, not the foundation (tentative) |
| 2026-12-28 | The website contact form sends messages through Resend |
| 2026-12-28 | Sign-in with Google and other services in addition to email; email is not required |
| 2026-12-28 | Ways to sign in with exactly the same address are joined into one account; similar addresses, for example with and without a dot, are not |
| 2026-12-28 | People without email or relatives nearby come first: they can join with one button and return with a paper card |
| 2026-12-28 | An older person should not have to type long numbers: the card is shown to the camera, and 12 digits are only a spare way |
| 2026-12-28 | The 12 digits of a card open an account only together with the person’s present name, so digits alone cannot be found by trying; the QR code needs no name |
| 2026-12-28 | A person may make up a secret name that is asked for together with the card, with the QR code too, so that a found card opens nothing. It has a reminder and five mistakes a day |
| 2026-12-28 | If the secret name is forgotten and the card is the only way in, the card opens after a week; meanwhile the person’s devices show a notice. Losing one’s stories forever is worse for older people than this risk |
| 2026-12-28 | The key and the card for friends are two different cards: “Be friends with me” can be given to anyone, opens nothing, and its owner decides on every request |
| 2026-12-28 | A listener can thank for a story with a sign of warmth. Only the storyteller sees it, with the name of the giver; there are no totals, ratings, or lists of the best |
| 2026-12-28 | News from close people is counted in the application and, if a person agrees, appears on the device even when the application is closed. The service of the browser gets an empty knock and does not learn who wrote to whom |
| 2026-12-28 | A person’s own AI reads only the text of the stories opened to it and may leave up to three questions. The page of consent names the company by the address the person returns to, because a name can be made up |
| 2026-12-28 | The built-in assistant uses Gemma 4 E4B: on the same stories it found people and places that Qwen3.5 2B missed. It is two to three times slower and takes about 5 GB of memory at work, so weak computers keep Qwen |
| 2026-12-28 | One application for all systems, running in the browser. WebAssembly is used where heavy work is done on the device (tentative) |
| 2026-12-28 | Sign-in with Apple is postponed until the project grows |
| 2026-12-28 | Deleting a memory asks for no confirmation, because it can be restored for 14 days. Deleting the account does |
| 2026-12-28 | The voice is recorded without noise removal: a sigh or a laugh is part of the story |
| 2026-12-28 | The assistant works on our own side with open models; voices and texts are not sent to other companies |
| 2026-12-28 | The assistant's questions are written by people; the program only chooses among them (tentative) |
| 2026-12-28 | A conversation takes place inside Vestigia: the person answers with their voice, the answer becomes text, and the built-in model asks the next question. Here the model finds the words itself, and every question is checked before it is shown. Other companies' chats do not allow being shown inside our page |
| 2026-12-28 | Relatives and friends can find each other, ask questions, and share memories already in the first version |
| 2026-12-28 | People find each other by a personal invitation or by the card “Be friends with me”. There is no search by name, because swindlers would use it to find older people |
| 2026-12-28 | An answer is opened to the person who asked only when the author says so |
| 2026-12-28 | During development Google returns a phone in the home network through vestigia.men, which leads only to addresses signed by our own server. The real service will have its own Google keys without this path |
| 2026-12-28 | Recording video is turned off on the server and hidden, but not removed. It may become a paid feature later (tentative); the community decides |
| 2026-12-28 | The first page, opened by the name of the project, shows what waits for the person today, their archive, the people close to them, and the state of the project. Totals of the project appear from 10 people on, so that they tell nothing about anyone |
| 2026-12-28 | A conversation begins with the person and not with a prepared question: they speak at once, name a subject, or take a question from someone close. A suggestion is given only when asked for |
| 2026-12-28 | Speech becomes text with Parakeet v3 (25 European languages) while the person is still speaking. On samples of read Russian speech cut at pauses it was as accurate as GigaAM, which knows only Russian and English and has therefore been removed. Gemma stays as a reserve on the server for languages that Parakeet does not know |
| 2026-12-29 | A voice is recorded at 64 kbit/s, about 0.5 MB a minute, instead of 128. On a sample of read speech recognition stayed practically the same. Earlier recordings are not changed |
| 2026-12-29 | The language of the stories is chosen separately from the language of the pages, before a recording and in the settings, and the assistant asks in that language. Gemma listens to languages that Parakeet does not know only on a fast server (`GEMMA_LISTENS=on`) |
| 2026-12-29 | In a long conversation the model reads the latest answers word for word and only its own short notes, one for each answer, on the earlier ones. The notes are internal: they never enter the archive or an export, and they disappear with the conversation |
| 2026-12-29 | Questions to close people can be asked with the voice and heard. A question about a story stands inside that story, before the question of the assistant |
| 2026-12-29 | A person may tell about themselves: only the lines they choose, with a time beside them if they like. Close people see it only when the person allows it |
| 2026-12-29 | The non-profit layer (data, archive rules, user guarantees, archive fund) is separated from a commercial operating company (engineering, servers, paid subscriptions, and premium features). Participants can replace the operator and can always export their entire archive |
| 2026-12-29 | Parliament and voting apply strictly to the non-profit archive layer and are postponed until after the MVP |
| 2026-12-29 | The base free storage quota is 1 GB (~33 hours of speech at 64 kbit/s). There is no ticking minutes counter or per-minute billing for built-in local AI models; quiet fair-use limits (daily caps and queue deprioritization on cyclic upload-delete abuse) protect against transcription farming |
| 2026-12-29 | Each individual story gets two separate optional checkboxes — "for science" and "for AI / neural networks" — backed by a Data Contribution Agreement covering data cleanliness, PII redaction, and authenticity screening |
| 2026-12-29 | Premium convenience features (such as a daily journal mode and an annual highlights reel) fund ongoing operations without ever affecting preservation; a share of paid storage fees flows into a ring-fenced preservation reserve so large archives move to cold Deep Archive after death and self-fund without burdening other users |
| 2026-12-29 | Billing is based on actual work and stored volume, prioritizing the self-sufficiency of the user's own archive (participants can prepay ahead for themselves and their children, and stop anytime with their accumulated archive already funded for cold/glass preservation); helping others is a strictly optional contribution on top of one's own needs. The free tier states plainly that voluntary contributions from other participants fund it |
| 2026-12-29 | The long-term preservation roadmap includes zero-power 5D optical glass storage (such as Microsoft Project Silica and 5D Memory Crystal) so the Preservation Fund can batch-write sealed archives onto multiple geographically separated glass plates once commercially accessible |
| 2026-12-29 | The public section ("publishing stories for everyone") is removed from the plan: Vestigia is a private service about family and legacy, and plenty of other platforms exist for public statements. Related questions are kept only for possible community discussion in the future |
| 2026-12-29 | Every question has a page of its own, answered or not. Downloading recordings and deleting a story stand in separate sections |
| 2026-12-29 | The timeline of a life is made only of what the author has written or confirmed. Time can be given the way it is remembered: a year, a decade, or an age |
| 2026-12-29 | Whoever a collection is open to hears all its stories, including those added later; when the collection closes, they close too |
| 2026-12-29 | On the pages the executor of an archive is called its keeper. A keeper is chosen from close people and has to agree, or is described in words. Being chosen opens nothing, and a keeper learns neither the wishes nor the letter |
| 2026-12-29 | Wishes for the archive are only written down for now, after the person has confirmed who they are. They will be carried out after a legal check |
| 2026-12-29 | The second copy is kept in a cloud that speaks S3 (Cloudflare R2, stored in the EU): only encrypted files and a sealed copy of the database, without the master key. Only the copying program has the key of the cloud |
| 2026-12-29 | There will be no separate applications for the App Store and Google Play during the MVP and for at least the first year. On a phone Vestigia works in the browser and is put on the screen as an icon: no commission of the shops on payments, no review of every update, and no extra steps for an older person |
| 2026-12-29 | Passkeys (signing in with a fingerprint or a face) are moved to the time after the MVP: a code by email, Google or Microsoft, and the paper card are enough at the start |
| 2026-12-29 | Every voice recording has a copy for listening (MP3, 64 kbit/s): it plays on any device and can be moved to any moment at once. Long pauses are marked in it but not cut out: the listener decides whether to skip them. The original does not change; the copy takes none of the person’s space and is not sent to the cloud, because it can always be made again |
| 2026-12-29 | The logo: four coloured bars of a voice and the name in italics. The letters are drawn after the typeface Courgette (Sorkin Type Co, SIL Open Font License 1.1) |
| 2026-12-29 | There is a light and a dark theme, with a switch in the menu. Until a person chooses, their device decides. The dark theme turns the same colours round, and the header is yellow in both. The sign-in card is always white: it is printed and shown to a camera |
| 2026-12-29 | The page "Where the money goes" is open before any money is collected and says so first. Its calculator shows the whole formula: 25% of every monthly payment goes to the reserve; a payment made once in advance fills the reserve up to the self-sufficiency threshold first, and never gives it less than 25% (tentative). Helping others and saving for the family are zero by default |
| 2026-12-29 | There are no paid plans yet, and voluntary donations are possible: they give no rights to other people's recordings and no power over the archive |
| 2026-12-29 | A death can be reported only by a keeper who has agreed. The person is asked for a month; two people check the document; “I am alive” ends everything at any time. Nothing is carried out before the legal review |
| 2026-12-29 | The agreement is shown before a tick for science or AI, and its version is remembered. Whoever joins accepts the terms of use, and that version is remembered too |
| 2026-12-29 | Other ways to sign in: Facebook, Telegram, and Yahoo besides Google and Microsoft. A button appears when its key is in the settings. Apple stays postponed |
| 2026-12-29 | The text of a story opens to close people together with the voice, under every recording, so that those who hear badly can read it. Before, the text stayed with the author alone. Facts and notes are still seen only by the author |
| 2026-12-30 | The page about oneself, the timeline of life, and the family tree share one page with three tabs, so that the menu does not grow. The story about oneself has four chapters and begins with a voice greeting |
| 2026-12-30 | People put their family tree together themselves. The program suggests people from the confirmed facts of their stories but adds nobody and links nobody |
| 2026-12-30 | The owner marks by name who took part in a story. Transcripts are not split by voices for now: it is heavy for the server, and the program confuses the similar voices of relatives |
| 2026-12-30 | On the page of a story colour has a meaning: cream for the story and the author's answers, green for answered questions of close people, blue for questions of the assistant, pink for what waits for an answer. These colours are the same in the light and the dark theme, while settings and downloads stay grey |
| 2026-12-30 | Large text, names in bold, what people say in regular weight, actions on the line below: most readers do not see well. A font can be chosen to suit one's eyes |
| 2026-12-30 | A family conversation goes by turns and is not a call: relatives answer with their voice when it suits them. Every reply belongs to the one who recorded it and is kept in their archive |
| 2026-12-30 | In a family conversation someone who comes later hears earlier replies only if their author allows it, and whoever leaves takes their replies along. One person invites, the one who began, and only those close to them |
| 2026-12-30 | Dictation is not erased after a set time. The assistant stumbles over accents and does not know many languages, and a person's voice is worth more than space on a disk. An empty result never replaces a text |
| 2026-12-30 | The heart of Vestigia is the voice, and the text only helps it: families will listen, not read. The assistant will stumble over speech and accents, and that is not a fault of the service |
| 2026-12-30 | People pay for the service being there and working: servers day and night, storage with quick access, traffic when families listen and talk. The assistant is included, and its work, successful or not, is not counted separately |
| 2026-12-30 | One's own stories have a page with a search: every story deserves attention, not a line in a list. The server does the searching, because the texts in the database are encrypted and there is no ready index of words |
| 2026-12-30 | In the app a family conversation is called “Shared memories”, and a talk with the assistant “Remember with the assistant”: the word “conversation” meant both at once |
| 2026-12-30 | A story in which others are marked is not given to science or AI: one person cannot give away the voices of others. The app only reminds to ask everybody whether they agree. A reply in a family conversation is one person's own recording, and its author may tick it if they wish |
| 2026-12-31 | The app explains itself on the same screen: the button “How it works” stands in the same place on its pages, and the explanation unfolds there and stays closed until it is asked for. Nobody should have to look for instructions elsewhere. Whoever changes a page changes its explanation too |
| 2026-12-31 | When the language of a story is changed, nothing made by the person is lost: not the voice, not the corrected text, not the confirmed names. Only the guesses of the program go |
| 2026-12-31 | Bringing the archive back is described for someone who is not a programmer: [RESTORE.md](RESTORE.md). The archive must not depend on one person |
| 2026-12-31 | If a stranger may have seen people's stories, we always write to them, and not only when the law requires it: by letter and on the first page of the app, because not everybody has email ([INCIDENT.md](INCIDENT.md)) |
| 2026-12-31 | A relative in the tree can be marked among close people, also if they have two accounts. The mark only leads to their page and opens nothing to anyone |
| 2026-12-31 | A story may have themes. A theme only helps the author to find the story: nobody else sees it, and it opens nothing to anyone. For giving stories to people there are collections. Ready themes are chosen with one touch, suggestions come from the words of the story without an AI model, and the program marks nothing by itself |
| 2026-12-31 | Only sound for now: video is turned off in this version so that no setting of the server turns it on, and a sound file with a picture inside is not accepted. The two video recordings made before stay with their authors |
| 2026-12-31 | Whoever has lost every way to sign in will come back with a code sent by SMS. People add their telephone number in the settings beforehand, if they wish. It takes no days of waiting, no QR codes, and no help from relatives. To be built later |
| 2027-01-01 | The family tree stays focused on family bloodlines and spouses and is built from any chosen person via a compact compass card (parents, children, siblings, spouse) in two directions — “Ancestors on top” and “Roots below” — plus a “By generations” view. The diagram can be downloaded as a 2× PNG image |
| 2027-01-01 | Shared trees from close relatives are never auto-merged into another person’s tree so mistakes are never overwritten onto someone else’s records: they overlay as toggleable non-destructive family layers with automatic or manual bridge anchoring and one-click saving of individual cards. Tree access is granted per close person, and relatives outside Vestigia can view via revocable temporary read-only links (confirmation-guarded, with optional hidden notes) |
| 2027-01-01 | MVP (v1.0) completed and hardened via an internal PoC security audit: foreign account IDs are stripped when sharing trees, local storage enforces symlink/junction containment, profile photos count toward storage quota, vote hashes use server-keyed HMAC, and all protections are locked with automated regression tests |
| 2027-01-02 | The space taken is shown only in Settings and in hours of stories, so that nobody saves their words. When more than 80% is taken, it is said before a recording |
| 2027-01-02 | What to do with a dictation that was not saved is decided at the field it was said for. The list on “About me” has only the place and a button that leads there. A recording can be deleted from the list only when its place no longer opens |
| 2027-01-02 | The voice of dictated titles, captions, lines about oneself, and cards of the family tree always stays beside the text. It is heard by those to whom the text is open. Whoever leaves the screen without an answer has the words saved if the field was empty |
| 2027-01-02 | The downloaded archive also has the family tree as one large picture (SVG) with its links, photographs, and notes: it opens in any browser without Vestigia |
| 2027-01-02 | The voice stays beside every dictated text: themes, participants, details, a corrected text of a recording, the name of a conversation, the name of a keeper. A question to someone close goes together with the voice. Only words for the program itself are erased: a search and a reminder for the secret name |
| 2027-01-02 | While Vestigia is being developed, a dictated message to the developer comes with its voice. This is said before sending, and one tick leaves only the text. To be reconsidered before the public launch |
| 2027-01-02 | “Listen to everything”: the story, the questions, and the answers sound one after another. A question without a voice is read aloud by the device itself, with its own voice and without the internet; if it cannot, the question stands on the screen long enough to be read |
| 2027-01-02 | The assistant works only in a conversation with it. In a story itself it asks nothing and is not called: there a program only turns the voice into text, if the person has allowed it |
| 2027-01-02 | A story is created the moment “Create a new story” is pressed. Its title and description are saved by themselves as they are written or dictated, so nothing is lost when the person leaves the page |
| 2027-01-02 | A story is a line of small conversations: a question, the voice that answers it, and its text. Such a conversation is not tied to one story: it has its own key, may be in several stories at once, none of which is the main one, and is erased only with the last of them. Nothing is copied. Linked stories and branches are built on this |
| 2027-01-02 | “Make it a separate story” only opens a page. The story is made by the first thing the person does there: a recording, a title, or a description. A press by chance leaves nothing behind |
| 2027-01-02 | A new story begins in three ways: from a ready answer (“Make it a separate story”), at once with the answer to a question (“Answer with a new story”), and from the beginning under all the recordings (“Begin a new story”, linked with this one at once). In the first two the recording stays in its place, in a frame with the title and the description of the new story |
| 2027-01-02 | A ready answer can also be put into another ready story. The people who will hear it there are named beforehand. A recording can be taken out of a story only if it stays in another |
| 2027-01-02 | The author links two ready stories by choosing the second from a list. No place in the recording has to be named, and there may be many links. A link opens nothing: whoever may hear only one of the stories does not learn of the other |

## The name

- **Vestigia** is Latin for "traces, footprints, vestiges."
- Subtitle: Archivum Memoriae Humanae, "Archive of Human Memory."
- Motto: "Every life leaves a trace."
