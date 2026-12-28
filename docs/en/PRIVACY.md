# Access, Consent, and Mentions of Other People

Status: draft v0.1; requires legal review (GDPR and the laws of users' countries).

## Access levels

A level is chosen separately for each recording:

1. only me;
2. family;
3. selected people;
4. public.

In the first version the owner opens a memory to particular close people, one by one, and can close it again. They hear the recording but not the text, facts, or notes, and the owner sees who has listened.

Access answers the question "who can see it." Consents answer the question "what can it be used for." A public recording is not automatically cleared for AI training.

## Consents

Each consent is separate. There is no single "I agree" button:

- AI transcription;
- AI structuring;
- scientific research;
- AI training;
- transfer to licensed research organizations.

A consent can carry conditions: non-commercial use only, only after death, or only an anonymized transcript without the voice. Permissions are stored in machine-readable form.

## Profile visibility

- The profile name can be a real name or a pseudonym.
- Votes and comments in governance are open ([GOVERNANCE.md](GOVERNANCE.md)).
- Taking part in governance does not reveal personal memories.

## Signing in with Google or Microsoft

- The service learns that a person signs in to Vestigia and when. It does not learn what they record.
- We receive an account identifier, a name, and an email address. We do not ask for access to mail, contacts, or files.
- The service can be removed from the account at any time if there is another way to sign in.

## Notifications

- They come only to devices where the person has agreed, and only while they are signed in there.
- They pass through the service of the browser (Google, Apple, Mozilla, or Microsoft). It learns that this device has something new and when, but not from whom or what.
- The device shows a name and the kind of news, such as “a new question for you”. Questions and titles of stories are not shown.

## Deletion

- Owners can delete their private recordings.
- A public recording is removed from public access. One proposal is to keep anonymized statistics.
- The rules for public recordings must be worked out before launch: [question 6](OPEN_QUESTIONS.md).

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
