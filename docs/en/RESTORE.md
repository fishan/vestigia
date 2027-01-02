# How to bring the archive back on another computer

These instructions are for the person whom the owner of Vestigia has trusted to save the archive if the computer that holds it breaks, is lost, or burns. You do not have to be a programmer. Take the steps in order and do not hurry: nothing you do changes the copy in the cloud before step 6.

## What you need at hand

Prepare this **in advance**, while everything works. Later there will be nowhere to take it from.

| What | Why |
|---|---|
| The file `app/.env.live` | the main keys. Without it nobody will ever open a single recording |
| The file `app/.env` | the keys of the cloud copy, of letters, and of signing in with Google and other services |
| Access to the Cloudflare account | the copy is there, and so is the address app.vestigia.men |
| These instructions, printed on paper | the website may not open |

Put both files on two flash drives and keep them in different homes, like spare keys. Whenever something new is added to `app/.env`, renew the flash drives. It is useful to keep the program there too: on the [page of the project](https://github.com/fishan/vestigia) press Code → Download ZIP.

Together these files open the whole archive. Do not send them by email or in messages, do not publish them, and do not show them to anyone. If a flash drive is lost, delete the old key of the storage (R2) in Cloudflare at once, make a new one, and write it into `app/.env`. The old key will no longer reach the copy.

## Step 1. Make sure that the old computer is not running

Vestigia must run on one computer only. If the old one still starts, close the window with `npm run live` there and do not start it again. Do not delete its folder `app/.data/live` until you have finished: it may hold the recordings of the last minutes.

## Step 2. Install the programs

1. [Node.js](https://nodejs.org), version 24 or newer.
2. [MongoDB Community Server](https://www.mongodb.com/try/download/community), version 8. Accept everything the installer suggests.
3. Vestigia itself: download the ZIP from the [page of the project](https://github.com/fishan/vestigia) or take it from the flash drive, and unpack it, for example into `D:\vestigia`.

The disk needs room for all the recordings and about 6 GB more for the assistant.

## Step 3. Put the keys back

Copy both files, `.env` and `.env.live`, from the flash drive into the folder `app`. Their names begin with a dot and do not end in `.txt`. If Windows has added that ending, remove it.

Then open a command window in the folder `app` (in Explorer, type `powershell` in the address line and press Enter) and run:

```sh
npm ci
```

## Step 4. Bring the recordings back

Do not run `npm run live` before this step: it would begin a new, empty archive.

```sh
npm run restore -- .data/live
```

The program downloads the database and all recordings and compares each recording with the fingerprint taken on the day it was made. At the end it shows the numbers:

```text
People: 12. Stories: 85. Recordings that match their hashes: 140. Nothing is missing.
```

| What it says | What it means |
|---|---|
| `Nothing is missing` | everything is back, go to step 5 |
| `MISSING: 2` | two recordings are not in the cloud or are damaged, and the rest are whole. Their names are above. Look for them on the old computer in `app/.data/live/files` |
| `The file app/.env.live … is missing` | go back to step 3 |
| `COPY_URL … are missing` | there is no file `.env` in the folder `app`, or it is a different one |
| `… is not empty` | an earlier attempt broke off. If there have been no stories on this computer yet, delete the folder `app/.data/live` and try again |
| `It did not work: …` | most often there is no internet, or the key of the cloud is no longer valid. Delete the folder that was begun and try again |

### If you need an earlier day

Copies of the database are kept for a month: all of them for the last two days, then one for each day. This shows the list and takes the one you need:

```sh
npm run restore -- list
npm run restore -- .data/live 20261230T212252Z
```

The time on the left of the list is Greenwich time, and the usual time stands next to it. What people have erased since that day does not come back and is named among the `MISSING` ones. This is as it should be: what is erased is erased in the cloud too.

## Step 5. Bring the assistant back

```sh
npm run models
```

This is about 5.8 GB, once. Everything works without the assistant too: people can speak and listen, but new recordings are not turned into text. So you may take step 6 first.

## Step 6. Open the archive to people

1. Sign in at [dash.cloudflare.com](https://dash.cloudflare.com), choose `vestigia.men`, then DNS → Records. Delete the one record named `app`: it leads to the old computer. Leave the others alone.
2. Run:

```sh
npm run live
```

3. A page of Cloudflare opens. Choose `vestigia.men` and press Authorize. This is needed only once.
4. Wait until the window says `https://app.vestigia.men is open to the world`. A new address sometimes begins to answer after a few minutes.

Do not close this window and do not let the computer sleep: the archive works while the window is open.

## Step 7. Check

- Sign in to the application as usual.
- Open one old story and one of the latest, and listen to both.
- Record a short new story. Within five minutes it goes to the cloud.

### If a new version has damaged the database

When a new version changes the order of things in the database, `npm run live` first copies the database as it was into `app/.data/live/mongo-before` and keeps it for a month. To go back: stop the program, rename `mongo` to something else, rename `mongo-before` to `mongo`, delete the file `layout`, and start the version of the program you had before. Stories recorded since then stay only in the folder you have renamed, so do not delete it.

## What changes for people

- Everyone has to sign in again. Email, Google, the card, and the other ways to sign in stay the same.
- Notifications have to be turned on once more.
- Recordings of the last minutes before the breakdown may not have reached the cloud. A story that has not yet reached the archive waits on the phone or computer where it was recorded and is sent by itself when the person signs in.
- The copies for quick listening are made anew. In the first hours moving along a recording may be slower.

## Rehearse in advance

Twice a year, and after every change of keys, try to bring the archive back into a new empty folder. The working archive does not change and goes on working:

```sh
npm run restore -- D:/vestigia-trial
```

If it ends with `Nothing is missing`, the keys and the copy are in order. The number of stories may be slightly larger than on the first page: recently deleted and unfinished ones are counted here too. Then delete that folder: it holds the recordings of real people. It is best to do this on another computer and from the flash drive, so that the keys on it are tested as well.

## If the file `.env.live` is lost

While the old computer works, copy the file from it right now. If neither the computer nor any flash drive is left, nobody can open the recordings: not Cloudflare, and not the authors of Vestigia. This is how the archive is protected from strangers, and there is no way around it. That is why there must be two flash drives.

---

How the copies are made: [Preservation](PRESERVATION.md).
