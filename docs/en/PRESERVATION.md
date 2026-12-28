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

Further ahead: another country, another continent, independent providers, offline copies, and erasure coding across independent nodes as an additional layer.

## Storage tiers

| Tier | Purpose |
|---|---|
| Hot | opened often |
| Warm / Cold | opened rarely |
| Deep archive | may not be opened for decades: tape, optical media, glass |
| Permanent | several independent copies of especially important objects |

## If the money runs out

```text
FUNDED → LOW RESERVE → UNFUNDED
```

Speed of access degrades first, not the content. The archive moves to a cheaper tier, where retrieval may take 24–72 hours. If the shortage becomes critical, a decision is made: preserve it at the fund's expense, pass it to an heir, or export it to external media. Deletion is the last resort, and only if both the established rules and the owner's wishes allow it.

## Personal storage and the shared archive

The goal is not to miss what is valuable, and not to use shared funds to pay for someone's free cloud drive. Content is not censored; resources are separated:

| Layer | Who pays |
|---|---|
| Personal storage | the person's quota; they pay for anything beyond it |
| Community archive | the project |
| Preservation archive | the project, with stronger protection for irreplaceable material |

Small everyday entries are welcome and are gathered into a personal diary. In a hundred years they may prove valuable. They are not all sent to the public archive.

## Preservation priority

`Archive Priority` shows how much of the shared resources it is reasonable to spend on an object. It is not a rating of the person or a judgment of their life. Criteria: uniqueness, first-hand origin, context, irreplaceability, representativeness, and long-term significance.

## Quota

- Base quota: provisionally 10 GB ([question 12](OPEN_QUESTIONS.md)).
- The quota grows when a person voluntarily publishes material.
- View counts do not affect the quota; otherwise people would start making recordings for views.

## Export

A person downloads the entire archive as one package:

```text
MyMemory/
  originals/  audio/  video/  transcripts/
  metadata/   timeline/  permissions/  checksums/
```

The format is open. The reference point is the E-ARK approach: separate packages for submission, storage, and delivery. It needs to be studied before the format is designed.

## What can be promised

Not "eternal storage," but a long-term preservation program: the original is kept, several copies exist, the checksum is known, media are checked, data is migrated, and the history of migrations is kept.
