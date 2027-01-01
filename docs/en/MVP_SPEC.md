# MVP: Scope and Contents

Status: MVP complete (v1.0, closed trial).

## What the MVP must prove

1. A person can leave a digital testimony of their life, keep the original, structure it with an assistant, and pass it to the future on their own terms.
2. The service can sustain itself through a transparent paid model without turning into a social network or making users hostages of the operator.

## Readiness criteria

A person can:

1. register;
2. record their voice (video is ready but turned off, see [question 20](OPEN_QUESTIONS.md));
3. keep the original;
4. get a transcript;
5. correct the metadata;
6. choose an access level (only me or chosen close people) and optionally tick "for science" and/or "for AI" for an individual story;
7. have their own archive;
8. download the entire archive;
9. record their posthumous wishes;
10. tell a memory to an assistant that fills in the fields itself;
11. delete their own recording;
12. set up notifications;
13. see their private event log.

## Main flow

```text
"Record a memory" → story told in conversation with the assistant → original saved
→ transcript and structure → "Did I get this right?" → corrections
→ access level → what to keep → done
```

The form exists for checking the result, not for initial input.

## Screens

| Screen | Contents |
|---|---|
| Settings | page and story languages, assistant, 6 colour themes, text size, 7 fonts, ways to sign in, notifications, archive for the future, export, and account deletion |
| Home and quick start | one-button instant voice recording, waiting questions, unheard answers, fresh conversations, and “Write to us” |
| Recording | one main button, conversation with the assistant |
| Review | title, when, where, who, what about; edit or add |
| My memory | recordings and collections, period, duration, access |
| Memory | original, transcript, information with its source, access, download, delete |
| Timeline of life | stories and milestones from the page about oneself by decades, people (with a jump to them in the family tree), and places |
| About me | name, up to 5 photographs (with main portrait, caption, and year), voice greeting, chapters of life, who can see it |
| Family tree | interactive canvas (“Ancestors on top”, “Roots below”, and “By generations”) with portraits, stories, links to close people’s profiles, toggleable non-destructive family layers, 2× PNG image export, per-person access control, and revocable temporary read-only links for relatives outside Vestigia |
| Close people | invitations, latest questions, portraits of close people, and private reminders of who is who |
| Questions and answers | all questions to me and my questions with search, filters, and new-event badges |
| My memories | a search through the words of the stories and by theme; for each its length, questions, who may hear it, themes, collections, and what can be done with it |
| Shared memories | one subject, replies and questions in order, who will hear my reply |
| Export | download the entire archive |
| Notifications | categories |
| Posthumous wishes | executors, storage mode |

An older person must be able to use the recording screen without knowing words like "metadata" or "tags." That is why tags are called themes in the program, nobody has to invent or type them, and nothing is asked about them during the recording.

## Privacy without competition

Vestigia is a private space for family and legacy, not a public broadcasting platform. There is no public feed, no scores, no ratings, and no "best memories of the month." Close people can thank for a shared story with a sign of warmth that only the storyteller sees.

## Not in the MVP

- a public section and publishing stories "for everyone" (removed from the plan; the service is about privacy and family, and questions about public sharing are kept only for possible future discussion);

- parliament and voting on archive rules ([GOVERNANCE.md](GOVERNANCE.md) — postponed until after the MVP, once a real community exists);
- premium convenience modules (daily journal mode, annual highlights reel, printed books);
- separate applications for the App Store and Google Play: on a phone Vestigia works in the browser and is put on the screen as an icon;
- blockchain, P2P storage, glass media;
- a custom AI model;
- reputation and vote delegation;
- automatic detection of relatives;
- family inheritance and ancestors' materials;
- a federation of archives;
- tokens, a marketplace, advertising;
- public counts of likes, ratings, an algorithmic feed;
- [following and conversation](COMMUNITY.md);
- groups and parallel modes (the architecture must allow for them).

## Borderline items

- **Finances.** The expenses page is the last stage of the plan and is not among the readiness criteria.
- **Ancestors' materials.** Postponed. This will be decided by a vote or become a companion service.

## Details

The requests are in [API.md](API.md), the database schemas in [DATA_MODEL.md](DATA_MODEL.md). Undecided points are collected in the [open questions](OPEN_QUESTIONS.md).
