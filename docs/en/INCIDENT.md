# If something has happened: a plan for a leak

Status: draft v0.1, needs a lawyer's review.

This plan is for the person who looks after the server. Print it and keep it next to the [instructions for bringing the archive back](RESTORE.md): when something happens, there will be no time to search.

Act on a suspicion too. Asking people to sign in once more for nothing is far better than being late.

## Who acts

| Role | Who it is now | What they do |
|---|---|---|
| The person in charge | the owner of the project | stops the leak, changes the keys, writes to people |
| The second trusted person | not chosen yet | does the same if the person in charge cannot be reached |

While there is no second person, the plan depends on one. Write names and telephone numbers by hand on the printed copy; they do not have to be published.

## The first hour

1. **Stop the leak.** If it is not clear what is going on, close the window with `npm run live`. The archive becomes unavailable, but nothing is lost: new stories wait on people's devices.
2. **Write down on paper** when and what you noticed and what you have already done. Delete nothing: no logs, no letters, no files. They will show what has happened.
3. **Change the keys** according to the table below.
4. **Sign everybody out.** Start `npm run live` again and, in another window, also in the folder `app`, run:

```sh
npm run alarm -- doors
```

Everybody is signed out on all devices, links for chats and temporary family tree links are closed, and connected AIs are disconnected. Stories, close people, and settings do not change. People sign in again as usual. Those who have no way to come back (no email, no card, and nothing else) stay signed in, so that they do not lose their stories. The command says how many of them there are.

## What happened and what to change

| What a stranger has got | What they can do | What to do |
|---|---|---|
| The phone or the sign-in of one person | listen to and change the archive of that person | together with them, end the other sessions in Settings and change the way to sign in |
| Only the key of the cloud copy | download or erase the encrypted copy. They cannot read it | delete the R2 key in Cloudflare, make a new one, write it into `app/.env` |
| Only the file `.env.live` | nothing by itself: the database and the recordings are needed too | make sure that they have not leaked; change the key of the cloud copy |
| A flash drive with both files | download the copy and open all of it | delete the R2 key at once. If it may have been used already, treat the archive as read |
| The computer with the archive | open everything if the disk is not encrypted | do everything in this table, treat the archive as read, bring it back on another computer |
| The Cloudflare account | take over the address and show people a false page; erase the copy | get the access back through Cloudflare, change the password, delete keys and DNS records that are not ours |
| The project's mailbox or Resend | write to people in the name of Vestigia | change the password, delete the Resend key, make a new one |
| The sign-in keys of Google, Facebook, or Telegram | pretend to be our program | issue new ones in the console of that service, write them into `app/.env` |
| The GitHub account | replace the program | change the password, compare the latest changes, download nothing until they are checked |
| A mistake in the program showed something to the wrong person | it depends on the mistake | stop the archive, fix it, write a test for it, find out whom it concerns |

After the keys are changed, close the window with `npm run live` and start it again. Renew both flash drives.

**What cannot be done yet.** The program cannot replace the main key (`MASTER_KEY`) of recordings that already exist. So if it has leaked together with the database, the copy that a stranger holds can no longer be closed, and people have to be told so plainly. Do not change `APP_SECRET` without need: all paper cards would stop working.

## The first three days

1. **Find out whom it concerns** and what exactly has leaked: voices, texts, email addresses, names.
2. **Tell the data protection authority** of your country. In the EU and the EEA there are 72 hours for this from the moment you learned of the leak. It may be left out only if people are most unlikely to be at risk; write the reason down all the same. If not everything is known yet, tell what you know and add the rest later.
3. **Write to people.** If the risk to them is high, the law requires it without delay. We write whenever a stranger may have seen or heard their stories: it is their life, and they should learn of it from us.

## How to write to everybody at once

Save the letter in a file, for example `D:/letter.txt`: first in Russian, then a line with three hyphens, then in English. The first line of each part becomes its subject.

```sh
npm run alarm -- letter D:/letter.txt
npm run alarm -- letter D:/letter.txt send
```

The first command only shows the letter and the number of people. The second one sends it: by email to those who have an address, and to the first page of the application for everybody. If some letters were not sent, run the second command again: nobody gets a second letter. While there are places in square brackets in the text, the command refuses to work.

Both ready letters, in Russian and English, are in the [Russian version of this plan](../ru/INCIDENT.md#как-написать-всем-сразу): each block there can be saved as it is.

## Afterwards

- Write down what happened, why, and what has been changed. Leave personal details out of it.
- If the program is to blame, add a test that would have caught it earlier.
- Publish a short, honest account of what happened when the hole is closed.
- Correct this plan where it let you down.

## What to do in advance

- [ ] Encrypt the disk of the computer with the archive (BitLocker in Windows): then a stolen computer opens nothing by itself.
- [ ] Turn on two-step sign-in for the GitHub, Cloudflare, Google, and Resend accounts and for the project's mailbox.
- [ ] Choose a second trusted person and give them the printed plan.
- [ ] Find the address of the data protection authority of your country and write it on the printed plan.
- [ ] Twice a year read the plan aloud, and look at the letters with the first command, without sending them.
