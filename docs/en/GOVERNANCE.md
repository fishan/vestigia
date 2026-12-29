# Archive Governance

Status: draft v0.2 (postponed until after the MVP).

This module applies specifically to the **non-profit layer of the project — the data itself, preservation rules, the archive fund, and the choice or replacement of the service operator**, not the day-to-day commercial operations of a service provider. People do not discuss one another; together they govern the shared archive and ensure users never become hostages of a single operator. It is neither a forum nor a social network.

Initiatives and voting are postponed until a real community exists after the MVP launch ([ROADMAP.md](ROADMAP.md)).

## Open voting

The founder's decision: secret voting breeds distrust and makes manipulation easier.

- Everyone can see who voted and how.
- A vote can include a reason. The system invites people to give one but does not require it.
- A vote can be changed. The earlier position stays in the history, marked as changed.
- Votes, reasons, and discussions are memory too: they show how people thought and how their views changed.

## The path of a decision

```text
IDEA → INITIATIVE → SUPPORT → DISCUSSION → RISK REVIEW → FINAL DRAFT
     → PUBLICATION → REFLECTION PERIOD → VOTING → QUORUM CHECK → RESULT
     → IMPLEMENTATION → REVIEW → ARCHIVE
```

The MVP uses a shorter path:

```text
IDEA → SUPPORT → DISCUSSION → FINAL DRAFT → REFLECTION → VOTE → QUORUM → DECISION
```

- **Support** is not a "yes" vote. It means the question is worth considering. With enough support, an initiative becomes a candidate for community review.
- **The final draft** is frozen before voting.
- **The reflection period** between publication and voting gives people time to learn about the question and makes it harder for a small group to mobilize suddenly.
- **The review** compares the promised result with the actual one.

## What an initiative contains

Author, description, rationale, expected costs, risks, alternatives, category, and status. Discussion is organized around arguments: technical, legal, financial, and security.

## Risks

Any participant can raise a risk. Others can confirm it, dispute it, or propose a way to mitigate it.

```text
OPEN → UNDER REVIEW → CONFIRMED → MITIGATED
OPEN → REJECTED
```

The history of each risk is kept: who found it, how it was discussed, and what was decided.

## Protection against decisions by a small circle

Two measures are counted separately:

- **quorum**: what share of eligible voters took part;
- **result**: how the votes cast were split.

Initial values. These are reference points, not adopted figures:

| Type of decision | Quorum | Requirement |
|---|---|---|
| Minor interface change | 5% | majority |
| New feature | 10% | majority |
| Ordinary rule | 15% | majority |
| Protected rule | 30% | two-thirds |
| Permanent principle | — | prohibited |

Initial periods, also reference points: discussion 14 days, finalization and reflection 3 days, voting 7 days, implementation 48 hours.

Results are shown honestly: 15,000 for, 5,000 against, 80,000 did not vote. Saying "75% of the community supported it" is not acceptable.

## Who a result applies to

Not every decision has to apply to everyone. Often it is enough to give those who voted for something what they wanted, and to give everyone else a switch in their settings.

| Mode | Effect |
|---|---|
| `UNIVERSAL` | mandatory for all: security, integrity, archive format |
| `DEFAULT` | on by default, can be changed in settings |
| `OPTIONAL` | the feature becomes available, and each person turns it on |
| `PARALLEL` | several compatible options exist side by side |
| `REJECTED` | not adopted |

Anything that affects the security of the whole system, such as encryption, cannot be split into options.

## Groups and options

If some people need something different, they are neither forbidden it nor pushed into conflict. People gather around the conditions they prefer, and each person chooses their own option. This is not part of the MVP, but the architecture must allow for it.

## How people learn about votes

Without intrusive reminders:

- A "Project governance" section lists initiatives and upcoming votes. People visit it when they choose.
- People can subscribe by category: important changes, technical, policy, finance, archive, new features, everything.
- Importance makes an event more visible in that section; it does not increase the number of notifications.
- Anyone who has turned notifications off receives none.

Participation modes: observer, participant, active participant. Vote delegation is postponed: it is a powerful mechanism and also a source of concentrated power.

## Councils and auditors (after the MVP)

Technical and legal councils and auditors give opinions but do not decide in place of the community.

## Reputation (after the MVP)

No points. A proposal can be marked "confirmed in practice" once its result has been verified.

## The role of AI

AI summarizes discussions: arguments, risks, contradictions, and unresolved questions. A "Show sources" button is always available. AI takes no part in decisions.

## Decision record

Number of eligible voters, turnout, votes, whether the quorum was reached, result mode, main arguments and risks, expected result, cost, and review date.
