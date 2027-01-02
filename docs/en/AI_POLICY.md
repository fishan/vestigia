# The Role of AI

Status: draft v0.1.

## The main rule

AI is an archivist, not an author. It does not write memories in a person's place, does not own memory, and does not govern people.

## Recording assistant

The assistant is part of the MVP and helps fill in the fields through conversation, so that the person records a memory instead of struggling with a form.

```text
story → AI understands the context → extracts information → notices gaps
      → asks a few questions → shows the result → the person checks it
```

Rules of behavior:

- the person tells the story first, then the system structures it;
- do not interrupt; ask only after a natural break in the story;
- ask one fitting question, not a "title, date, place" questionnaire;
- do not create new memories without permission;
- do not keep an endless conversation going for its own sake.

Opening line: "Tell it in your own words. Where would you like to start?"

### How it works in the first version

- It listens only after the person has agreed: for one story or for all new ones. The answer can be changed at any time.
- It works on the project's own computers. Speech becomes text with the open model Parakeet v3 by NVIDIA (CC-BY-4.0), which knows 25 European languages; an open language model (Gemma 4 E4B, or a smaller Qwen on a weak computer) asks questions in a conversation and finds people, places, and dates. Both can be replaced.
- A person chooses the language of their stories, and the assistant asks in that language. On a fast server Gemma can also listen to languages that Parakeet does not know.
- **The assistant asks questions only in a conversation,** which the person begins with “Remember with the assistant” and ends whenever they like. On the page of a story there are neither its questions nor its suggestions: a program there only writes the voice down in words and notes names, places, and years.
- If the language model is absent, the conversation goes on with questions written by people.
- A person, place, or date is shown only if its exact words are found in the story. Until the author confirms it, it remains a guess of the program.
- If the assistant is absent or makes a mistake, the recording does not suffer.

A question from someone close always matters more than a question from a program: see "Close people" in the [API](API.md).

### Modes

| Mode | What it does |
|---|---|
| Free storytelling (default) | the person speaks, the system structures |
| Recall more | suggests returning to something mentioned |
| Timeline | helps put events in order |
| Family history | suggests a separate memory about a person |

### Checking the result

After the story, the person sees "Did I get this right?" with the title, when, where, who, and what it is about. Actions: "All correct," "Edit," "Add."

### What to keep

By default, the original recording, the transcript, and the structured information are kept. The AI's questions and answers, summary, and analysis are kept only if the person wants them. The conversation with AI does not have to become part of the memory.

Short texts can be dictated too: a description of a story or a collection, words for the keeper of the archive, a line about oneself, a note for the family tree or about someone close. The assistant only turns them into words on the Vestigia server and adds nothing of its own. The voice stays beside the text until the person removes it; it may also be left instead of a text. Only words said to the program itself, for example for a search, are erased. If the assistant does not know the language, this is said before the recording, and the voice is kept all the same.

### If the language of a story is changed

The language can be put right on the page of the story, under "Story details", on any day and as many times as needed. The screen itself explains this too, under the button "How it works".

| What | What happens to it |
|---|---|
| The voice | never changes |
| Text corrected by the author | stays |
| Names, places, and dates confirmed by the author | stay |
| Text written by the program | stays until the new one is ready; an empty result does not replace it |
| Unconfirmed guesses, a suggested name, an unanswered question | go, and the assistant thinks of them anew |
| A conversation with the assistant, if one is going on | ends; what was said is saved, and it can be started again |
| Those to whom the story is open | hear it as before and see the new text when it is ready |

- The assistant listens again only if the author has allowed it to listen to this story.
- "Another language" means that the assistant does not know it. The story stays as a voice, and the text written by the program is removed, because it did not understand the words. Text corrected by the author stays.
- Parakeet recognises the language by itself among its 25. So after a change from one of them to another the text may stay almost the same, while the questions, names of stories, and people found will be in the new language.
- The change of the language is recorded in the event log.

## Stated and inferred

Three states are distinguished: stated by the person, inferred by AI, and unknown. The fields are described in [EVIDENCE.md](EVIDENCE.md). Even years later, authors must be able to see which details they gave themselves and which the model suggested.

## Audio processing

Long pauses are not cut out. In the copy for listening they are only marked, and the listener decides whether to skip or to hear them. A quiet voice, a sigh, laughter, or a song in the distance does not count as a pause. The original stays as it was recorded.

## Science, AI training, and corpus licensing

- Collecting data for AI is not the goal of the project. A person first leaves memories for themselves and loved ones, and only by explicit choice may an individual story become part of shared knowledge.
- Each story has two separate optional checkboxes (off by default): **"for science"** and **"for AI / neural networks"**, confirmed under the Data Contribution Agreement ([PRIVACY.md](PRIVACY.md)).
- Private and unchecked recordings are never used for research or AI training.
- Before inclusion in any external corpus, materials pass automated and sampled review: redaction of personal and third-party data and authenticity screening for genuine human speech.
- Licenses are always non-exclusive, terms and outcomes are public, and proceeds fund the maintenance and long-term preservation of the archive.

## Protecting built-in AI from abuse

The built-in open models run locally on the project's servers (and in time partly on the user's own device), so there is **no ticking AI minutes counter or per-minute billing** — a person should never feel a taxi meter running while telling a story. At the same time, server capacity and the open corpus are protected from abuse:

- **Fair-use safeguards.** Gentle daily upload and assistant rate limits apply, invisible to normal human use. Systematic abuse (such as looping "upload → export text → delete" for free bulk transcription) triggers lower queue priority or temporary throttling of automatic transcription.
- **Defenses against AI-generated stories and spam:**
  - a memory is grounded in a genuine voice recording (the original is primary, P3);
  - no automatic quota bonuses or payouts are given for volume;
  - recordings failing authenticity screening (signs of synthetic TTS speech, repetitive spam, empty noise, or bot-like account behavior) are excluded from public archives and licensed corpora.

## Optional convenience features (premium)

Paid features may run on top of untouched originals without ever gating preservation:

- **Daily journal mode:** short daily voice entries with gentle prompts gathered into a personal diary;
- **Annual highlights reel:** a curated summary and compilation of the past year's standout stories and moments;
- structured memory-book preparation.

## A conversation

A person can talk with the built-in assistant: it asks, they answer with their voice, the answer is written down in words, and the next question is about what they have just told.

- Everything happens on our own side; neither the voice nor the text goes to other companies.
- There is no list of first questions. The person begins to speak at once, names a subject with their voice or in writing, or takes a question from someone close. Whoever does not know what to begin with can ask for a suggestion.
- A suggestion comes from the names of the person's own stories and from people and places they have confirmed, and only from stories the assistant is allowed to know.
- The assistant names the conversation from the person's words. The name is always in sight, and the person can change it.
- The page says that this is a program and that it will listen. Beginning the conversation is the consent for this story.
- The assistant listens during the answer: finished phrases are written down every 10 to 15 seconds, cut at pauses, so the next question comes sooner. What has been heard is encrypted with the key of the story and is erased together with it.
- Every answer is kept in its original voice, together with the question. The conversation is one story in the archive.
- So that a long conversation stays quick and its beginning is not forgotten, the program writes a short note for itself about every answer, using only the words that were said. The notes are encrypted, nobody sees them, they do not become part of the story, and they are deleted when the person ends the conversation.
- The assistant is a companion: it responds with a short phrase, asks one question, and keeps to the subject. A new subject comes from the person. Asked who it is, it says that it is a program.
- What it says is shown only if it is a short response with one question, without links and not about passwords, documents, or money. Otherwise it tries once more, and then a question written by people is asked.
- The person can ask for another question or end the conversation at any moment, and go on with it another day.

## Replaceable AI and the user's own agent

AI is connected as a replaceable module. The archive works without it: recording and keeping the original never depend on AI.

A person can connect an AI agent they already use through MCP, an open standard. With that person's permission, the agent reads the text of the stories they have opened to it, talks with them, and may leave a question. The archive does not ask for their AI account password, and the project does not charge for the connection.

Rules for such an agent:

- the voice is recorded in Vestigia, so the original never depends on the agent;
- it sees only the recordings the person has opened to it, and access can be revoked at any time;
- it gets only the text of stories and the facts the person has confirmed: no voice, no photographs, no family tree, no “About me” page, and no list of close people;
- it adds nothing to the stories: it can only leave a question (at most three may wait), and the person answers it with their own voice;
- it cannot publish, delete, change access or consents, or vote;
- its actions are recorded in the person's private event log;
- before connecting, the person is told which company will receive the text.

Many chats, above all on phones, cannot be connected. For them a person makes a secret link to the text of chosen stories, or sends the text itself:

- no story is chosen in advance, and only text leaves, never a recording;
- the person is told beforehand that the company that owns the chat will receive the text, and that anyone who has the link can read it;
- the link stops working after 7 days or as soon as the person closes it, and they see how many times it was opened;
- the conversation in the chat does not come back into the archive. If the AI offers a question worth recording, the person answers it in Vestigia with their voice.

Connecting one's own agent is optional. People without an AI subscription must be able to do everything in the MVP.

Our own models work by default; the remaining details are in [question 2](OPEN_QUESTIONS.md).
