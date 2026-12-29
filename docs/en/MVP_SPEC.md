# MVP: Scope and Contents

Status: draft v0.1.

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
6. choose an access level and optionally tick "for science" and/or "for AI" for an individual story;
7. have their own archive;
8. download the entire archive;
9. publish an individual memory;
10. record their posthumous wishes;
11. tell a memory to an assistant that fills in the fields itself;
12. delete their own recording;
13. set up notifications;
14. see their private event log.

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
| Registration and profile | name or pseudonym, settings |
| Recording | one main button, conversation with the assistant |
| Review | title, when, where, who, what about; edit or add |
| My memory | recordings and collections, period, duration, access |
| Memory | original, transcript, information with its source, access, download, delete |
| Export | download the entire archive |
| Public memories | published recordings |
| Notifications | categories |
| Posthumous wishes | executors, storage mode |

An older person must be able to use the recording screen without knowing words like "metadata" or "tags."

## Public recordings without competition

There are no scores, ratings, or "best memories of the month." The number of views, the number of saves to family archives, and a "Reply with your own memory" action can be shown. Close people can thank with a sign of warmth that only the storyteller sees. Whether public recordings need a "liked this" mark is undecided: [question 4](OPEN_QUESTIONS.md).

## Not in the MVP

- parliament and voting on archive rules ([GOVERNANCE.md](GOVERNANCE.md) — postponed until after the MVP, once a real community exists);
- premium convenience modules (daily journal mode, annual highlights reel, printed books);
- mobile apps;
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
