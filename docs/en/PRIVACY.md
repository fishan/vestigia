# Access, Consent, and Mentions of Other People

Status: draft v0.1; requires legal review (GDPR and the laws of users' countries).

## Access levels

A level is chosen separately for each recording:

1. only me;
2. family;
3. selected people.

There is no public section ("for everyone"): Vestigia is a private space for family and legacy, while plenty of other platforms already exist for public statements. If the community ever wants to revisit public sharing, it remains purely a topic for future discussion.

In the first version the owner opens a memory to particular close people, one by one, and can close it again. They hear the recording, see photographs attached to the story (up to 5 photos, resized in the browser with EXIF/location stripped and encrypted with the story key), and can read its text if there is one, because listening is hard for some people. Facts and notes stay with the owner, who sees who has listened or read. Story photographs are never contributed for science or AI training.

Everyone a story is open to sees the names of those who also speak in it. Taking part opens nothing by itself: the owner opens the story to a close person who took part. Before a recording the app reminds: if others will speak too, everybody must first be asked whether they agree.

### Shared memories (family conversations)

- The one who began a conversation invites people, and only those close to them. The others may not know each other in Vestigia: in the conversation they see each other’s names and hear each other.
- Before every recording the screen says who will hear it. Only the author of a reply sees who has listened.
- A reply belongs to the one who recorded it: it is kept in their archive, takes their space, and only they can delete it.
- Someone who comes later does not hear what was said before until each author allows it.
- Anyone can leave on any day. Their replies close to the others and stay with them.
- Two people who are no longer close do not hear each other in a conversation they share.

### The page about oneself, photographs, the greeting, and the family tree

- The page, profile photographs (up to 5 photos), and the voice greeting are closed until the person turns on “Show to people close to me.” Then all their close people see them, as a whole, and the chosen main photograph also appears beside their name in close people and in the family tree.
- Before upload, photographs are automatically resized in the browser and EXIF metadata (location coordinates, camera and phone details) is stripped. The images themselves, along with their captions and years, are encrypted with the same “About me” key and erased when a photo or the account is deleted.
- All of it is encrypted and erased together with the account. A dictated recording stays with the person until they delete it themselves: the assistant may mishear, and a voice is dearer than a text. If the words cannot be made out, the old text does not change, and the voice may be left instead of a text. The voice with which a title, a caption of a photograph, a line about oneself, a card of the family tree, a theme, a participant, a detail, a corrected text of a recording, the name of a family conversation, or the name of a keeper was dictated stays beside the text. It is heard by the same people to whom the text is open, and it can be removed at any moment. If a question to someone close was dictated, the voice goes with the question and is heard by those who see the question. If the person leaves the screen without an answer, the words are saved by themselves only into an empty field; what was written before is never changed by itself. Only what is said to the program itself is erased: the recording of words for a search as soon as the text is in the field, and the recording of a reminder for the secret name after it is saved.
- The search through one's own stories runs on the Vestigia server: the texts are opened for the time of the search and kept nowhere else, and the words looked for are not written down.
- A tree names other people, often living ones. A person writes down only what they know; a relative is linked to the account of someone close by hand, never automatically.
- At first the family tree is seen by the same close people as the page. Once the person ticks who may see it (“Show my tree”), only that list counts: the tree stays open to those ticked even while the page is closed, and does not open by itself to new close people. When someone close shares their tree with you, it overlays onto yours as a separate toggleable family layer without altering your cards, and the server never discloses third-party Vestigia account IDs.
- For relatives outside Vestigia, the owner may create a temporary read-only link (7 or 30 days, with an option to hide personal notes). Creation requires fresh sign-in confirmation; the token is stored only as a hash, can be revoked at any time, and stops working automatically if the account is blocked or deleted.
- A note about someone close (“who this is”) is seen only by the one who wrote it.

### Messages to the developer and “Write to us” inside the app

- Messages sent through the “Write to us” form on the home page or “Message the developer” during closed testing are delivered without your name, email, account identifier, or links to private stories.
- While Vestigia is being developed, the voice goes together with a dictated message: the tone and the pauses help to understand what has happened. A person can be recognised by their voice, so this is said before sending, and one tick beside the button leaves only the text. The recording is encrypted, has no name and no account with it, can be heard only by the administrator in the panel, and is erased together with the message. This will be reconsidered before the public launch.

Access answers the question "who can see it." Consents answer the question "what can it be used for." Sharing a story with close people never clears it for science or AI training.

## Consents

Each consent is separate. There is no single "I agree" button.

For processing and recording assistance:
- AI transcription;
- AI structuring.

For **each individual story**, the author may separately and voluntarily tick two independent checkboxes (both off by default):
- **Provide this story for science** — non-commercial scientific, historical, sociological, and linguistic research;
- **Provide this story for AI / neural networks** — training and improving AI models under a non-exclusive license.

Both options are voluntary and are never required to store a story or use the archive. A consent may carry additional conditions (such as only after death, or only an anonymized transcript without the voice). Permissions are stored in machine-readable form.

### Data Contribution Agreement

Enabling "for science" or "for AI" requires accepting a clear [**Data Contribution Agreement**](DATA_AGREEMENT.md), ensuring that contributed data is legally and technically clean. The agreement defines rights and obligations:

- **Authenticity of authorship:** the author confirms the recording is their own genuine spoken testimony, not someone else's work or AI-generated content. A story in which others are marked as having taken part cannot be contributed: their voices belong to them. Ticks placed earlier are taken off by themselves. In a family conversation every answer is a recording of its own, and the one who speaks decides about it.
- **Cleaning and red line:** before release into any research or AI corpus, materials undergo screening and redaction of personal and sensitive information (addresses, phone numbers, financial details, and private information about third parties or children).
- **No sale of private data and no exclusivity:** only explicitly checked stories are included, strictly on a non-exclusive basis; ownership remains with the author.
- **Transparency and revocation:** authors see the terms under which the corpus is used; consent can be revoked at any time so the story is excluded from all future corpus releases (already published datasets cannot technically be recalled, which is stated clearly in advance).
- **Use of proceeds:** revenue from licensing the open corpus funds the maintenance and long-term preservation of the archive.

## Profile visibility

- The profile name can be a real name or a pseudonym.
- Votes and comments in governance are open ([GOVERNANCE.md](GOVERNANCE.md)).
- Taking part in governance does not reveal personal memories.

## Signing in with Google, Microsoft, Facebook, Telegram, or Yahoo

- The service learns that a person signs in to Vestigia and when. It does not learn what they record.
- We receive an account identifier, a name, and an email address (from Telegram a user name instead of an address). We do not ask for telephone numbers, lists of friends, or access to mail, contacts, or files. Together with the name, Telegram also passes the profile photo; we do not keep it.
- The service can be removed from the account at any time if there is another way to sign in.

## A report of death and its document

- A document sent by the keeper of an archive is encrypted and seen only by those who check it.
- It is destroyed if the report is withdrawn or refuted, or if the document does not fit.
- Against abuse we keep for a week how many megabytes a person sent and deleted in a day, without any content.

## Notifications

- They come only to devices where the person has agreed, and only while they are signed in there.
- They pass through the service of the browser (Google, Apple, Mozilla, or Microsoft). It learns that this device has something new and when, but not from whom or what.
- The device shows a name and the kind of news, such as “a new question for you”. Questions and titles of stories are not shown.

## Deletion

- Owners can delete their private recordings (restorable for 14 days, then permanently erased along with their key).
- If the community ever decides in the future to add public recordings, deletion rules for them would need to be worked out separately: [question 6](OPEN_QUESTIONS.md).

## Mentions of other people

The founder's position: a mention is testimony from the outside, and knowing the truth about one another does more good than harm. But what is said may be false or an interpretation, so some of these questions are settled by voting and by profile settings.

### What a mentioned person can do

1. Do nothing.
2. Add a comment.
3. Record their own memory of the same event.
4. Dispute a specific statement.
5. Ask to limit the spread of sensitive information.

They have the right to a **testimony in reply**, but not to destroy someone else's memory.

### Linking a name to a profile

- A matching name does not prove that the story is about this person. Nothing is linked automatically.
- The system can only suggest: "This may refer to…"
- A link appears after it is confirmed by the author of the recording, by the person, or by their heirs.
- Each person's settings control whether to show mentions, whether to be notified, and whether to allow links to their profile.

Three models have been proposed, and the choice between them can be put to a vote:

| Model | Rule |
|---|---|
| A | mentions are allowed; profiles are not linked automatically |
| B | a person can forbid the link |
| C | mentions are kept; sensitive categories require confirmation |

## The red line

The following may not be published and are not put to a vote:

- addresses, phone numbers, passwords, bank details;
- intimate material;
- medical information;
- children's data;
- information that creates a direct threat to a person.

It is not yet decided how this rule applies to people's own stories of illness or childhood, or who enforces it: [question 8](OPEN_QUESTIONS.md).

[EVIDENCE.md](EVIDENCE.md) describes how disputed and contradictory testimonies are kept.
