# Storage and Preservation

Status: draft v0.1.

## Original first

```text
ORIGINAL ─┬─ transcript
          ├─ cleaned audio
          ├─ translation
          ├─ metadata, topics, people, places
          └─ timeline
```

The original is untouchable; everything else can be recreated. In 30 years it can be processed again with a different algorithm. An accent, pauses, laughter, and tears are part of the recording.

## Integrity

- A SHA-256 hash is computed on upload and stored with the size, time, and storage version.
- Later, the archive will periodically publish a Merkle root. This will make it possible to prove that a file existed in this form at that time.
- No blockchain is needed.

## Four independent concepts

| Concept | Question |
|---|---|
| Ownership | who the memory belongs to |
| Access | who can see it |
| Preservation | how long and how reliably it is kept |
| Funding | who pays for keeping it |

These are separate fields in the model; none is derived from another.

## Redundancy

The minimum is the 3–2–1 rule: three copies, two types of storage, one copy in a different physical location. A copy on another disk of the same server does not count as a backup.

How it works now:

- **What is copied.** The same encrypted files that lie on the server, and a sealed copy of the database. The master key is not in the cloud, so nothing can be read there, not even by the owner of the cloud.
- **When.** A new recording goes to the cloud within five minutes, followed at once by a copy of the database with its key. Copies of the database are all kept for two days, then one for each day, for no more than 30 days.
- **Checks.** Once a month every recording is read whole in both places and compared with its SHA-256. A damaged copy is replaced with the good one.
- **Deletion.** What is erased on the server is erased in the cloud. An empty or damaged database cannot erase the copy: only what is named one by one is removed.
- **Access.** Only a separate program, `server/copier.ts`, has the key of the cloud. The server itself does not know it.
- **The way back.** `npm run restore -- a/new/folder` brings back the database and the recordings, and every recording is compared with its SHA-256. It needs the keys of the cloud and the file with the master key, which is kept apart. The working folder is not touched. The whole way, step by step, for anyone who is trusted with it: [how to bring the archive back on another computer](RESTORE.md).

Any storage that speaks S3 will do. This is the second copy; the third, on another kind of medium, is still ahead. The settings are described in `app/.env.example`.

Further ahead: another country, another continent, independent providers, offline copies, and erasure coding across independent nodes as an additional layer.

## Storage tiers

| Tier | Purpose |
|---|---|
| Hot | opened often |
| Warm / Cold | opened rarely |
| Deep archive | low-cost digital cold storage (multiple independent providers, tape) |
| Physical glass archive | zero-power optical glass media (5D optical glass) designed for multi-millennium preservation |
| Permanent | several geographically separated independent copies of especially important objects |

## Long-term horizon: 5D optical glass storage

The project aims not to depend forever on monthly cloud server rent. As the target physical medium for deep archiving, Vestigia tracks 5D optical data storage in quartz and borosilicate glass:

- **Microsoft Project Silica:** [results published in Nature](https://doi.org/10.1038/s41586-025-10042-w) show 4.8 TB in 301 layers inside a 12×12 cm, 2 mm thick plate of fused quartz, written at 25.6 Mbit/s per laser beam. Borosilicate glass is the cheaper and simpler medium but holds less; accelerated ageing tests suggest that writing in it lasts more than 10,000 years. The research is finished, and there is no service to order yet.
- **5D Memory Crystal (University of Southampton / SPhotonix, fused quartz glass):** projected capacity of up to 250–360 TB per disc with extraordinary room-temperature stability.

In Vestigia voice terms (64 kbit/s ≈ 30 MB/hour), **a single 4.8 TB glass plate holds roughly 160,000 hours of human speech** — equivalent to the full 1 GB life archives of nearly 4,800 people etched onto one palm-sized piece of glass requiring zero electricity.

As these technologies reach commercial, affordable availability, the Preservation Fund plans to periodically batch-write sealed archives (in open format, together with SHA-256 checksums, Merkle roots, and open decoding specifications) onto multiple geographically separated glass plates.

## Preservation horizon calculator

Rather than offering a vague promise of "forever," the project gives each participant a **transparent mathematical calculation**:

- how much has been accumulated in their personal or family preservation reserve;
- the **minimum funded horizon in years** that this reserve covers for their current archive volume at prevailing cold-storage rates;
- when their reserve reaches the **self-sustaining threshold** (where conservative yield covers ongoing cold storage and migration costs) and qualifies for future physical glass-plate archiving.

An approximate version is already open to everyone: [Where the money goes](https://vestigia.men/money/). Its formula is shown under the result.

## If payments stop or the owner dies

```text
FUNDED → LOW RESERVE → DEEP ARCHIVE → UNFUNDED
```

Speed of access degrades first, not the content. If a person finishes saying everything they wanted to leave behind and stops paying for active service (or after the death of the owner of a large archive), recordings are not deleted: the archive moves from fast storage (`Hot`) to low-cost cold storage (`Deep Archive`), where retrieval takes 24–72 hours. Cold storage (and future etching onto 5D glass) is funded by the **dedicated preservation reserve** accumulated from the owner's own payments ([FUNDING.md](FUNDING.md)), without shifting the cost onto other participants.

If the reserve becomes critically low, a decision is made: preserve it at the archive fund's expense, pass it to an heir, or export it to external media. Deletion is the last resort, and only if both the established rules and the owner's wishes allow it.

## Premium features and preservation

Paid options may unlock convenience features — such as daily journal mode, an annual highlights reel of the past year, extended storage, video recording, or family plans. **Declining or cancelling premium features never degrades the integrity or preservation of already recorded memories** and never restricts full archive export.

## Personal storage and the shared archive

The goal is to preserve the history of millions of ordinary people without using shared funds to pay for someone's free cloud drive. Content is not censored; resources are separated:

| Layer | Who pays |
|---|---|
| Base personal quota (1 GB) | included for every participant |
| Personal storage above quota | the person or family (+ automatic contribution to the preservation reserve) |
| Community archive | the archive fund |
| Preservation archive | the archive fund, with stronger protection for irreplaceable material |

Small everyday entries are welcome and can be recorded in personal daily journal mode. In a hundred years they may prove valuable. They are not all sent to the public archive.

## Preservation priority

`Archive Priority` shows how much of the shared resources it is reasonable to spend on an object. It is not a rating of the person or a judgment of their life. Criteria: uniqueness, first-hand origin, context, irreplaceability, representativeness, and long-term significance.

## Storage quota and abuse protection

- **Base storage quota:** 1 GB ([question 12](OPEN_QUESTIONS.md)). At 64 kbit/s (~0.5 MB per minute), this holds roughly **33 hours of recorded speech** — enough to record a thorough life story.
- **No AI minutes counter.** Built-in open models are not billed per minute and do not show a ticking meter: people should be able to speak calmly at their own pace.
- **Protection against transcription farming (fair use).** To prevent abuse as a free bulk transcription loop ("upload → export text → delete → repeat"), the free tier applies quiet limits invisible to ordinary users: daily upload caps and queue deprioritization or temporary throttling of automatic transcription if freshly transcribed recordings are systematically deleted.
- View counts and raw volume of published recordings do not automatically grant extra quota, so spam or synthetic flooding is never rewarded.

## Export

A person downloads the entire archive as one package:

```text
vestigia-archive-2026-12-29.zip
  OPEN ME.html      all stories with players and texts, opens in any browser without the internet
  READ ME.txt
  archive.json      the same for programs: texts with times, people and places, consents, SHA-256 checksums
  Stories/<date> <title>/   voice-1.webm, voice-2.webm, story.txt
  Questions/                questions asked with the voice
```

The export is free, needs no Vestigia to be read, and asks the person to confirm that it is them. Recordings are exactly as they were kept. If one of them is damaged, the others still arrive, and the damaged one is named in a separate file.

The format is open. The reference point is the E-ARK approach: separate packages for submission, storage, and delivery. It needs to be studied before the format is designed.

## What can be promised

Not "eternal storage," but a long-term preservation program: the original is kept, several copies exist, the checksum is known, media are checked, data is migrated, and the history of migrations is kept.
