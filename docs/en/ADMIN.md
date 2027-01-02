# Operator Panel (Admin Panel)

Status: v1 is done (`server/admin.ts`, `server/panel.ts`, the page `#/admin` of the application). Section 5 and whatever else belongs to v2 is still a plan.

The panel exists so the operator can keep servers healthy, monitor backups, stop abuse, and carry out death-document verification — **without ever gaining access to the contents of people's memories**.

## Core principle: a "blind panel"

The admin panel is structurally separated from personal memory content (threats **T3** and **T8** in [THREAT_MODEL.md](THREAT_MODEL.md)):

- `/api/v1/admin/*` routes **never** unwrap memory keys (`wrapped_key`) and never read story files from `vault`;
- the panel never shows story titles, transcripts, extracted facts, close people's names, collections, questions, or letters to keepers;
- there is **no "sign in as user" (impersonation)** feature and no ability for an admin to download someone else's archive;
- **the single narrow exception** is viewing an uploaded death certificate inside the `farewell.ts` verification workflow, strictly after the 30-day waiting window (`WAIT_MS`) has passed;
- **no silent actions:** every operator action affecting an account requires a written reason, is recorded in an immutable hash-chained admin audit log, **and** is appended to that user's own private event log.

## Roles and access security

The database defines two staff roles (`db.ts`):

| Role | Permitted | Forbidden |
|---|---|---|
| `moderator` (reviewer) | view system health summary; take part in death-document verification as one of two independent reviewers | change quotas, issue invitations, suspend accounts, change runtime switches, assign roles |
| `admin` (operator) | everything in sections 1–5 below | read or listen to memories, erase the audit log, verify the same death document twice |

Access requirements:

- fresh re-confirmation of identity required (`confirmed_at` within the last 30 minutes);
- short admin session timeout (60 minutes of inactivity);
- email alert to the administrator on every panel sign-in from a new device;
- strict rate limits on `/api/v1/admin/*`.

## 1. System health and preservation

The first screen gives a 10-second operational overview of data safety:

- **Disk and database:** disk used/free (amber warning approaching `MIN_FREE_GB`, red when new uploads are paused), MongoDB size, total encrypted file storage.
- **Second copy in the cloud (`copies` / `copier`):** originals copied, waiting to be copied, or failing (`ok: false`); date of the last monthly SHA-256 verification run.
- **Erasure queue (`erasures`):** files waiting for final physical deletion on disk and in the cloud (monitoring threat **T12**).
- **Job queue and AI worker (`jobs`, `listening`):** queue depth for transcription, assistant extraction, and fast-seeking audio copies (`listening_tries`); average processing time over the last 24 hours; failed jobs list (only job ID, type, attempts, and technical error code — never story text) with a **Retry** button.
- **External services:** email delivery errors (Resend) over 24 hours, OAuth provider status (Google / Microsoft), push delivery errors.

## 2. Project statistics (anonymized aggregates only)

Metrics exist for capacity planning and budgeting, never for tracking individuals:

- **People:** total accounts, new (7 / 30 days), active (7 / 30 days), deleted; breakdown by sign-in method (**email / Google / Microsoft / paper QR card only** — shows the real share of people without email); share who accepted the current [TERMS.md](TERMS.md).
- **Volume and growth:** total stories, total **hours of speech**, total **GB**; average and 95th-percentile storage per person; weekly and monthly GB growth rate (for forecasting storage budgets); breakdown by **spoken language** (`speech_language` — guides where `GEMMA_LISTENS` is needed).
- **Family engagement and trust:** confirmed close-person links, questions sent between close people and share answered, archives with a nominated keeper, full archive exports downloaded.
- **Voluntary corpus (counts only):** number of stories and **hours of speech** ticked "For science" and separately "For AI," broken down by language and [DATA_AGREEMENT.md](DATA_AGREEMENT.md) version. Story content itself is never exposed.

## 3. Invitations, quotas, and abuse protection (`fair-use`)

- **Invitations (while `REGISTRATION=invited`):** issue a new one-time invite link (with an optional internal note such as "trial family #4"), view status (pending / used / revoked), revoke unused links.
- **Abuse signals (`Use` collection, threats T27 and T28):**
  - accounts hitting the daily upload limit (`sent`) in the last 7 days;
  - accounts with an abnormally high ratio of immediate deletions right after transcription (`dropped / sent` — signature of a free transcription farm);
  - registration or sign-in failure spikes from a single address.
- **Targeted account lookup for support:** only by exact `user_id` or exact email address (no browsable master table of all emails). The account card shows only operational fields: ID, created date, role, `death_status`, `used_bytes / quota_bytes`, story count (no titles), `fair-use` status, second-copy status.
- **Operator actions** *(every action requires a `reason` and is written to both logs)*:
  - adjust storage quota (`quota_bytes`) — e.g., for a trial family or after support/payment;
  - temporarily pause or resume automatic transcription for a `fair-use` abuser (voice recording and full export remain available);
  - suspend or unsuspend an account in clear cases of attack or unlawful use (preserving archive download unless barred by law);
  - grant or revoke the `moderator` role.

## 4. Death-report verification (`farewell.ts`, threat T18)

- Queue of reports (`deaths` in `open` and `verified` status): report ID, date filed, days remaining in the 30-day waiting window (`WAIT_MS`), number of "I am alive" reminders sent to the owner, whether a document is attached, and review count (`0 / 2`, `1 / 2`, `2 / 2`).
- Verification buttons are locked server-side until the 30-day window expires.
- After 30 days, two **different** reviewers (`moderator` or `admin`) independently inspect the attached document (each view is logged) and record **Approve document** or **Reject** with a required reason.
- When a report is rejected, withdrawn, or refuted by the owner pressing "I am alive," the document is automatically queued in `erasures` and destroyed.

## 5. Runtime switches and "Where the money goes" reporting

- **Operational switches** *(changes written to the audit log)*:
  - registration mode (`invited` / `open` / temporarily `closed` during an incident or attack);
  - pause background AI processing under server overload (voice recording and saving continue uninterrupted).
- **Accounting for the "Where the money goes" page (stage 7):**
  - monthly entry of real figures: voluntary donations, (later) operator revenue and Preservation Fund allocations, expenses by category (servers, second-copy cloud, email, domain, engineering), reserve balance, and progress toward the 5D glass archiving goal;
  - export of a public JSON summary for the `vestigia.men` website.

## Permanently forbidden in the panel

- listening to recordings (except a message that its author dictated to the developer) or viewing transcripts, notes, collections, questions, or letters to keepers;
- user impersonation ("sign in as user") or admin-initiated export of another person's archive;
- editing or deleting someone's stories outside formal procedures;
- deleting or altering entries in the admin audit log.

## How v1 works

- **An operator is made only at the computer of the server:** `npm run operator -- email`. A reviewer can be made there too (`npm run checker -- email`) or in the panel. The panel can neither appoint, dismiss, nor block another operator.
- **Entering.** To come in, to change anything, and to open a death document, identity must have been confirmed within the last 30 minutes. Looking works as long as less than an hour passes between requests. A letter is sent when the panel is first opened from a new sign-in.
- **Every action needs a reason.** The person sees it in their own log. When an action concerns nobody else's account (entering, an invitation), the second entry goes to the operator's own log. Looking up an account changes nothing and is written only to the admin audit log.
- **A blocked person** can sign in, confirm their identity, download the whole archive, answer “I am alive and well,” read their log, and delete the account. Their links for chats and their connected AI stop working.
- **Pausing transcription** does not stop recording: the voice is kept and the work waits in the queue.
- **Bursts of attempts** are shown as the number of refusals by each limit, without addresses: network addresses are kept only as hashes.
- **Deleted accounts and refusals** are counted from the installation of v1; there were no such counters before.
- **No names in the queue of reports.** The reviewer sees the name to compare with only together with the opened document, and never sees the name of the keeper.
- **The log is hash-chained**, and the panel checks all of it when it is opened. This makes tampering visible, not impossible: whoever controls both the server and the database could rewrite the whole chain. An independent copy of the last hash will protect against that.
- **Closed test and “Write to us” (tab “Test & ideas”).** The panel collects blind messages from testers and from the “Write to us” form on the home page (no `user_id` or email). While Vestigia is being developed, a dictated message may come with the voice, if its author chose to send it; the voice is erased together with the message. At the bottom of every page a tester finds “You are a tester”: how to write a clear message and what becomes of it. The operator can publish good ideas to the “Improvement proposals” voting page, post short notices to testers, and toggle the `tester` flag on an account. The `tester` flag needs a reason and goes to both logs. Sorting feedback, proposals, and notices concern nobody personally, so they are not logged.

## Rollout order

| Phase | Scope |
|---|---|
| **v1 — before moving to a dedicated server** | System health (disk, second copy, `jobs`, `erasures`), basic aggregates, invitations, targeted account lookup + quota edit + `Use` abuse signals, death-document verification queue (`farewell.ts`), immutable audit log |
| **v2 — when payments and the fund launch** | Runtime switches, monthly open-reporting form for "Where the money goes," expanded growth and per-language corpus statistics |
