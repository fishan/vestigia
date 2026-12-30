# Organization and Funding

Status: draft v0.2; requires review by a lawyer and a financial specialist.

## Two-tier model

The project separates the **archive (the non-profit layer and user guarantees)** from the **operating company (a sustainable commercial layer that runs the service)**.

Memories and the rules of their preservation belong to people and the non-profit archive. Servers, engineering, support, and optional features are funded regularly through transparent paid services, so the project does not depend on unpredictable donations and does not bankrupt its creators.

## Who owns what

| Party | Role |
|---|---|
| The person | owns their recordings, controls access and consents, can download or delete their entire archive at any time, and pass it on to heirs |
| The non-profit archive / Preservation Fund | holds the ring-fenced long-term preservation reserve, oversees the shared archive and open corpus rules, and serves as data steward if an operator changes or shuts down |
| The commercial operating company | builds the software, pays for servers, AI compute, and staff, and offers paid subscriptions and premium features; acquires no ownership of memories |
| The community (after the MVP) | governs the non-profit archive layer, oversees the archive fund, and may choose or replace the service operator |

### Protection against operator greed and lock-in

Users must never become hostages of the operating company:

- the code is open (GNU AGPL-3.0) and the archive format is open;
- full export of all recordings, transcripts, and metadata is always available without fees or barriers;
- preservation of already recorded memories never depends on buying premium convenience features;
- if the operator breaches its commitments or overcharges, participants and the archive fund can move operations to another operator or run an independent instance.

The legal forms and countries of registration for the operator and the archive fund have not yet been chosen.

## Revenue sources: pay-for-work and archive self-sufficiency

Payment is structured not as a rigid flat subscription subsidizing strangers, but as **transparent payment for actual work performed and the self-sufficiency of your own archive**.

People pay for the service being there and working: the servers are on day and night, even when nobody is there, recordings are kept with quick access, and traffic is spent when families listen and talk. The assistant is included. Its work is not counted, neither by the minute nor by how well the text turned out: the voice is what matters here.

- **A user starts out inexpensive**, and over the years, as their data accumulates, servicing, backing up, and preserving *their own* archive requires more resources — so billing scales transparently with actual work (gigabytes stored, backups, optional convenience features, and personal preservation reserve funding). Built-in local AI models are not billed by the minute.
- **Your own archive's self-sufficiency comes first.** No one is forced to subsidize strangers: every payment first covers ongoing service for your data and builds your personal long-term preservation reserve (cold archive and future 5D glass etching).
- **You can stop anytime once your story is told.** If a person finishes saying what they wanted to leave behind and stops recording and paying, the reserve already accumulated from their payments funds self-sustaining cold preservation (and future physical glass archiving) of their recorded data.
- **You can prepay ahead.** A participant may pay in advance to reserve future storage and preservation capacity for themselves (for years of recordings ahead) or for their children and family.
- **Supporting others is strictly optional.** Above what is needed for their own archive, a participant may optionally use a separate slider to help preserve other people's stories.

### Honest framing of the free (trial) tier

The base (free) tier states plainly and respectfully in the interface: **your ability to preserve your first 1 GB of voice and try the assistant for free is funded by participants who voluntarily chose to support the shared fund**. There are no ads and no hidden sale of personal data.

### Transparent account breakdown

Every participant sees a clear breakdown of the work they pay for and what is already secured:

1. **Current service and work (operating company):** active storage copies, backups, servers running built-in private AI, engineering, and optional convenience features (**daily journal mode**, **annual highlights reel**, printed books, family packs, video).
2. **Personal preservation reserve (non-profit archive fund):** funds ring-fenced for your data volume. A live **preservation horizon calculator** shows how many years of cold preservation your already recorded gigabytes are funded for, and how close you are to full **self-sustenance** (endowment + 5D glass queue).
3. **Future reserve for children and family:** a dedicated option to pre-fund storage quotas and preservation reserves for children or loved ones.
4. **Optional solidarity contribution (default 0):** if a person wants to help others preserve their voices in history, they can add an extra contribution above their own needs and see how many other people it supports.

Additional revenue sources:

- **One-time deposit for bulk uploads:** when someone uploads a large pre-existing archive at once, the calculation immediately includes its dedicated long-term preservation reserve.
- **Institutional hosting and deployment:** museums, libraries, universities, oral-history projects, and care homes.
- **Voluntary Science & AI corpus (at scale):** non-exclusive licensing of cleaned materials where authors explicitly checked "for science" and/or "for AI" under the Data Contribution Agreement ([PRIVACY.md](PRIVACY.md)). Proceeds fund maintenance and long-term preservation of the archive.
- **Donations and grants:** directed to the non-profit archive fund and open development. Many small contributions are better than one large sponsor; donors gain no power over the archive.

## Open reporting

For the non-profit archive fund and shared resources, the project publishes income, storage and backup expenses, the size of the long-term preservation reserve, volumes of personal and public data, and the terms of any open corpus licensing.

To begin with, transparent tracking of infrastructure costs, preservation reserve allocations, and a ["Where the money goes" page](https://vestigia.men/money/) are enough.

## The economics of large archives after death

The problem: while alive and paying a subscription, a person might record 10,000 hours of speech (about 300 GB at 64 kbit/s), and stop paying after death. Those memories must not vanish, yet they must not be subsidized indefinitely at the expense of living users.

The solution is a **three-stage self-sustaining preservation mechanism**:

1. **Stage 1 — Reserve accumulation while alive.** A fixed share of every paid contribution (target: 20–25%, or a dedicated per-GB deposit) is continuously set aside into a ring-fenced **Preservation Fund**, legally separated from the operating company's budget. The account calculator clearly displays the accumulated reserve and the minimum funded preservation horizon in years.
2. **Stage 2 — Self-sustaining cold storage (endowment).** While a subscription is active, recordings sit in fast storage (`Hot`). When payments stop after death, the archive is not deleted; it moves automatically to low-cost cold storage (`Deep Archive`, two independent copies). Once the reserve crosses the calculated threshold (target: ~€1.50 per GB assuming ~3.5% conservative annual yield), interest from the owner's own reserve pays for decades of cold preservation without drawing on other users' payments.
3. **Stage 3 — Migration to zero-power physical archival media (5D optical glass).** As commercial optical glass writing technologies mature (see [PRESERVATION.md](PRESERVATION.md)), the Preservation Fund batch-writes sealed archives onto independent glass plates that require no electricity and no recurring cloud rent. This converts long-term preservation from perpetual operating rent into one-time physical archiving with geographic redundancy.
4. **Family participation and public status.** Heirs can at any time pay for hot access, download the entire archive locally, or top up the reserve.

Every archive has a source of funding:

| Source | Who pays |
|---|---|
| Personal and reserve | the person while alive (subscription + automatic contributions to their preservation reserve) |
| Family | an heir or the family (for fast access or extension) |
| Community | the archive fund, if the material is recognized as socially significant |
| Archive fund | a dedicated long-term preservation endowment |

- People do not buy an open-ended promise of "eternal storage" — they contribute to a dedicated long-term preservation reserve.
- Archive fund assets are legally separate from the operating company's budget. Investments are allowed only if legal, low-risk, and consistent with the constitution.
- A unique testimony must not be lost because its author had little money; community preservation under established rules exists for this purpose.

[PRESERVATION.md](PRESERVATION.md) describes what happens when money runs short.
