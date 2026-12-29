# A User's Death and Posthumous Wishes

Status: draft v0.1; requires legal work.

## Principles

- A report of death does not change a person's rights and opens nothing.
- The number of people reporting does not matter: ten clicks on "deceased" do not make someone dead.
- Even a verified death does not open the archive by itself. It starts the scenario the person set up during their lifetime.

## States

Full model:

```text
ACTIVE → INACTIVE → DEATH_REPORTED → DEATH_VERIFIED → POSTHUMOUS
```

In the MVP: `ALIVE`, `DEATH_REPORTED`, `DEATH_VERIFIED`.

## Levels of confidence

| Level | Basis | Effect |
|---|---|---|
| 0 | a rumor, or a report from anyone | nothing happens |
| 1 | a statement by the designated executor | the report is noted; the account stays protected |
| 2 | an official document of death | material for verification |
| 3 | independent confirmation from an official system, where possible | confirmation |

It is not yet decided whether level 2 is enough for `DEATH_VERIFIED`. The legal specification must settle this.

## "I am alive"

On signing in, a person sees that someone has reported their death and can refute it with one button. The report is marked `FALSE_DEATH_REPORT` and stays in the log. After several false reports, the reporter loses the right to submit new ones. This is decided by the security system, not by a vote.

## What a person specifies during their lifetime

- an executor of the archive and a backup executor;
- what to open, what to pass on and to whom, and what never to publish;
- which consents apply after death, for example for research.

Storage mode after death:

| Mode | Effect |
|---|---|
| A | archive everything |
| B | keep selected collections |
| C | keep public memories (put aside together with the public section) |
| D | pass the archive to an heir |
| E | delete personal data after the transfer |

"Archive everything" requires a source of funding ([FUNDING.md](FUNDING.md)). No one can decide after the fact that a person's recordings are uninteresting: the person's wishes and the rules of the chosen mode apply.

## MVP boundary

In the MVP, a person names executors and records their posthumous wishes. Transferring the archive to heirs and carrying out the scenario automatically come later. This is done: on the page “The archive in the future” the executor is called a keeper, a close person has to agree to become one, and changing the wishes needs a confirmation of identity. If the keeper is no longer a close person, the place becomes free and the owner learns about it. The program has no mode C: the public section has been removed from the plan.
