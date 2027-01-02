import { useCallback, useEffect, useMemo, useState } from 'react'
import { api, type Assistant, type Close, type Listener, type Memory, type Participant, type Relative, type Sign, type User } from './api.ts'
import { AssistantFacts, IntoWords, useAssistant, WrittenDown } from './assistant.tsx'
import { AsStory, BeginBranch, GoOnListening, NewBranch, OpenOther, Related, StaysIn, TakeOut, TellAnother } from './branches.tsx'
import { AskedAbout, AskedYou, Listeners, useFresh } from './people.tsx'
import { InCollections } from './life.tsx'
import { ThemeLinks, Themes } from './themes.tsx'
import { Help } from './help.tsx'
import { StoryLanguage } from './speech.tsx'
import { applyDictated, DictateButton, intoEmpty, Notes, settleDictated, SpeakNote } from './notes.tsx'
import { PlayAll, stepsOf } from './playAll.tsx'
import { SaidBy, SaidHere } from './said.tsx'
import { Donate } from './own.tsx'
import { PhotoGallery } from './photo.tsx'
import { Deck, originalOf } from './voice.tsx'
import { FACES, Form, Named, Problem, useAction } from './parts.tsx'
import { useStories, type Kind } from './stories.ts'
import { clock, delayed } from './tell.tsx'
import type { Language, Text } from './text.ts'
import { Recorded } from './words.tsx'

/** Other ways to look at and organise the same stories. */
export const OtherViews = ({ t }: { t: Text }) => (
  <section className="page-block">
    <h2>{t.memories.myArchive}</h2>
    <div className="sub-grid three">
      <a className="sub-card link-card pastel pastel-cream" href="#/life">
        <h3>{t.life.title}</h3>
        <p>{t.memories.lifeDesc}</p>
      </a>
      <a className="sub-card link-card pastel pastel-mint" href="#/collections">
        <h3>{t.collections.title}</h3>
        <p>{t.memories.collectionsDesc}</p>
      </a>
      <a className="sub-card link-card pastel pastel-sky" href="#/legacy">
        <h3>{t.legacy.title}</h3>
        <p>{t.memories.legacyDesc}</p>
      </a>
    </div>
  </section>
)

export const day = (language: Language, at: string) => new Intl.DateTimeFormat(language, { dateStyle: 'long' }).format(new Date(at))
export const nameOf = (t: Text, m: { title: string }) => m.title || t.memories.untitled

const lasting = (m: Memory) => { const ms = m.media.reduce((sum, f) => sum + (f.duration_ms ?? 0), 0); return ms ? ` · ${clock(ms)}` : '' }

export const weight = (language: Language, bytes: number) => bytes < 1e6 ? new Intl.NumberFormat(language, { style: 'unit', unit: 'kilobyte', maximumFractionDigits: 0 }).format(Math.max(1, bytes / 1e3)) : new Intl.NumberFormat(language, { style: 'unit', unit: 'megabyte', maximumFractionDigits: 1 }).format(bytes / 1e6)

export const Icon = ({ kind }: { kind: Kind }) => (
  <svg className="icon" viewBox="0 0 24 24" aria-hidden="true" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
    {kind === 'video' ? <path d="M3 7h12v10H3zM15 11l6-3v8l-6-3" /> : <path d="M9 5a3 3 0 0 1 6 0v6a3 3 0 0 1-6 0zM5 11a7 7 0 0 0 14 0M12 18v3" />}
  </svg>
)
export const Talk = () => <svg className="icon" viewBox="0 0 24 24" aria-hidden="true" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><path d="M4 5h16v11h-9l-5 4v-4H4zM8 9.5h8M8 12.5h5" /></svg>
const People = () => <svg className="icon" viewBox="0 0 24 24" aria-hidden="true" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><circle cx="8" cy="8" r="3" /><circle cx="17" cy="9" r="2.4" /><path d="M2.5 19a5.5 5.5 0 0 1 11 0M14.8 14.2a4.6 4.6 0 0 1 6.7 4.3" /></svg>
export function Choice({ t, video }: { t: Text; video: boolean }) {
  return (
    <section className="page-block">
      <h2>{t.memories.newStory}</h2>
      <div className="sub-grid three">
        <div className="sub-card pastel pastel-cream">
          <h3>{t.memories.tellNow}</h3>
          <p>{t.memories.tellNowLead}</p>
          <div className="sub-actions">
            <a className="choice-btn talk" href="#/tell/audio"><Icon kind="audio" />{t.memories.byVoice}</a>
            {video && <a className="choice-btn video" href="#/tell/video"><Icon kind="video" />{t.memories.onVideo}</a>}
          </div>
        </div>
        <div className="sub-card pastel pastel-sky">
          <h3>{t.memories.talkStart}</h3>
          <p>{t.memories.talkStartLead}</p>
          <div className="sub-actions">
            <a className="choice-btn talk" href="#/talk"><Talk />{t.memories.talkGo}</a>
          </div>
        </div>
        <div className="sub-card pastel pastel-mint">
          <h3>{t.circle.title}</h3>
          <p>{t.circle.togetherLead}</p>
          <div className="sub-actions">
            <a className="choice-btn talk" href="#/circles"><People />{t.circle.together}</a>
          </div>
        </div>
      </div>
    </section>
  )
}

/** Active conversation waiting to be continued, shown on the Memories page as well as Home. */
export function WaitingTalk({ t }: { t: Text }) {
  const [all] = useFresh<{ talk: { memory: string; title: string; question: string } | null }>('/overview', useStories().arrived)
  if (!all?.talk) return null
  return (
    <section className="page-block pastel pastel-sky">
      <h2>{t.home.goOn}{all.talk.title && ` «${all.talk.title}»`}</h2>
      <p className="question">{all.talk.question}</p>
      <p className="row"><a className="main button" href={`#/talk/${all.talk.memory}`}>{t.home.goOnButton}</a></p>
    </section>
  )
}

/** Stories that are still on this device, for example because there was no connection. */
export function OnTheWay({ t }: { t: Text }) {
  const { stories, problem } = useStories()
  const sending = stories.filter((s) => !s.hold)
  return sending.length > 0 && <div className="panel notice"><p><b>{t.memories.onTheWay}: {sending.length}.</b> {problem ? delayed(t, problem) : t.tell.sending}</p></div>
}

const LATEST = 5
/** The latest stories. All of them, with a search and everything about each, are on their own page; see shelf.tsx. */
export function Memories({ t, language }: { t: Text; language: Language }) {
  const [items, setItems] = useState<Memory[] | null>(null)
  const { stories, arrived } = useStories()
  const { error, run } = useAction(t)
  useEffect(() => { run(async () => setItems((await api<{ items: Memory[] }>('GET', `/memories?limit=${LATEST}`)).items)) }, [arrived])
  return (
    <section className="page-block">
      <h2>{t.memories.title}</h2>
      <OnTheWay t={t} />
      <Problem>{error}</Problem>
      {items?.length === 0 && !stories.length && <p>{t.memories.empty}</p>}
      <ul className="list memories rows">
        {items?.map((m) => (
          <li key={m.id} className="story-row pastel pastel-cream">
            <a href={`#/memory/${m.id}`}>
              <Icon kind={m.media[0]?.kind ?? 'audio'} />
              <span><b>{nameOf(t, m)}</b><small>{m.circle && `${t.circle.one} · `}{m.when && `${m.when} · `}{day(language, m.recorded_at)}{lasting(m)}{Boolean(m.access?.people) && ` · ${t.people.openTo}: ${m.access!.people}`}</small></span>
              {m.access && m.access.signs.length > 0 && <span className="face" role="img" aria-label={[...new Set(m.access.signs)].map((x) => t.signs[x]).join(', ')}>{m.access.signs.map((x) => FACES[x]).join(' ')}</span>}
            </a>
            <a className="quiet button story-talk-btn" href={`#/talk/${m.id}`}>{t.memories.continueTalk}</a>
          </li>
        ))}
      </ul>
      {/* Deleted stories are there too, so the way stays open when there is nothing here. */}
      {items && <p className="row"><a className="main button" href="#/stories">{t.shelf.all}</a></p>}
    </section>
  )
}

/** Removes the leading `Name: ` prefix when the speaker's name is already shown above the question. */
const questionBody = (question: string, by?: string | null) =>
  by && question.startsWith(`${by}: `) ? question.slice(by.length + 2) : question

/** Detects the asker's name even on older records whose `question_by` was not sent separately. */
const inferSpeaker = (question: string, by?: string | null) =>
  by ?? question.match(/^([^\s:?!.,;«»"()]{1,40}(?:\s+[^\s:?!.,;«»"()]{1,40}){0,2}): /)?.[1] ?? null

/** Colour key at the top of a story page so older eyes never have to guess what each colour means. */
function Legend({ t, showWaiting = true }: { t: Text; showWaiting?: boolean }) {
  const e = t.memories.entry
  return (
    <div className="palette" role="note">
      <span className="swatch s-author">{e.legendAuthor}</span>
      <span className="swatch s-close">{e.legendClose}</span>
      <span className="swatch s-ai">{e.legendHelper}</span>
      {showWaiting && <span className="swatch s-wait">{e.legendWaiting}</span>}
    </div>
  )
}

/** The questions and the answers as they follow one another, for listening to all of them in a row. */
const Everything = ({ t, memory, onKnown }: { t: Text; memory: Memory; onKnown?: () => void }) => {
  const steps = useMemo(() => stepsOf(memory.media, (f) => {
    const who = f.question ? inferSpeaker(f.question, f.question_by) : null
    return { who: who ?? (f.question_voice ? null : t.memories.entry.helperSpeaker), text: f.question ? questionBody(f.question, who) : t.people.spoken }
  }), [memory.media, t])
  return <PlayAll t={t} memory={memory.id} language={memory.language} steps={steps} onKnown={onKnown} after={<GoOnListening t={t} memory={memory} />} />
}

/** The author has the texts from the assistant, together with the right to correct them. */
function Recordings({ t, memory, onKnown, own }: { t: Text; memory: Memory; onKnown?: () => void; own?: { state: Assistant | null; onChange: (s: Assistant) => void; onMemory: (m: Memory) => void } }) {
  const textOf = (media: string) => own?.state?.transcript.find((x) => x.media_id === media)
  const e = t.memories.entry
  const owner = memory.owner
  return memory.media.map((f, i) => {
    const dur = f.listening?.duration_ms ?? f.duration_ms
    const durPart = dur ? ` · ${clock(dur)}` : ''
    const recording = <AsStory t={t} media={f} first={i === 0}>
      <Recorded
        t={t}
        memory={memory.id}
        file={f}
        words={own ? textOf(f.id) : f.words}
        onKnown={onKnown}
        beside={f.also?.length ? <OpenOther t={t} media={f} /> : own && <BeginBranch t={t} memory={memory} media={f} />}
        fix={own && textOf(f.id) && { version: textOf(f.id)!.version, onChange: own.onChange }}
      />
      {own && Boolean(f.also?.length) && <div className="as-story-more side-by-side"><BeginBranch t={t} memory={memory} media={f} /><TakeOut t={t} memory={memory} media={f} onChange={own.onMemory} /></div>}
    </AsStory>
    const wrapClass = i === 0 ? 'entry-wrap first' : 'entry-wrap'
    const speaker = f.question ? inferSpeaker(f.question, f.question_by) : null

    if (f.question && speaker) {
      const body = questionBody(f.question, speaker)
      return (
        <div key={f.id} className={wrapClass}>
          <article className="entry qa-close">
            <div className="entry-top">
              <div className="entry-head">
                <span className="entry-tag">{owner ? e.questionToStory : e.askedYou}</span>
                <span className={f.question_voice ? 'entry-pill voice' : 'entry-pill text'}>
                  {f.question_voice ? e.askedByVoice : e.writtenAsText}
                </span>
              </div>
              <p className="q-who"><b>{speaker}</b> {t.people.asks}:</p>
              <p className="q-text">{body || t.people.spoken}</p>
              {f.question_voice && (
                <>
                  {body && body !== t.people.spoken && <p className="q-voice-hint">{e.transcribedBy}</p>}
                  <p className="q-listen-label">{e.listenQuestion}</p>
                  <Deck t={t} src={`/api/v1/asks/${f.question_voice}/voice`} />
                </>
              )}
            </div>
            <div className="a-attach">
              <p className="a-label">
                <span className="a-arrow" aria-hidden="true">»</span>
                <span>{owner ? `${e.answerOf} (${owner.name}) ${e.toQuestionOf} · ${speaker}` : `${e.yourAnswerTo} · ${speaker}`}</span>
              </p>
              {recording}
            </div>
          </article>
        </div>
      )
    }

    if (f.question) {
      return (
        <div key={f.id} className={wrapClass}>
          <article className="entry qa-ai">
            <div className="entry-top">
              <div className="entry-head">
                <span className="entry-tag">{e.helperTalk}</span>
                <span className="entry-pill helper">{e.helperBadge}</span>
              </div>
              <p className="q-who"><b>{e.helperSpeaker}:</b></p>
              <p className="q-text">{f.question}</p>
            </div>
            <div className="a-attach">
              <p className="a-label">
                <span className="a-arrow" aria-hidden="true">»</span>
                <span>{owner ? `${e.answerOf} (${owner.name}) ${e.toHelper}` : e.yourAnswerHelper}</span>
              </p>
              {recording}
            </div>
          </article>
        </div>
      )
    }

    const isStory = i === 0
    return (
      <div key={f.id} className={wrapClass}>
        <article className={isStory ? 'entry story' : 'entry addition'}>
          <div className="entry-top">
            <div className="entry-head">
              <span className="entry-tag">
                {isStory
                  ? (owner ? `${e.story} · ${owner.name}` : e.yourStory)
                  : (owner ? `${e.addition} · ${owner.name}` : e.yourAddition)}
              </span>
              <span className="entry-pill voice">
                {isStory
                  ? (f.kind === 'video' ? e.videoRecording : e.voiceRecording)
                  : e.addedLater}
                {durPart}
              </span>
            </div>
            {recording}
          </div>
        </article>
      </div>
    )
  })
}

/** Who takes part. Where a name was said aloud, it can be heard. */
const Names = ({ t, names, beside }: { t: Text; names: string[]; beside: string }) => names.map((x, i) => <span key={`${i} ${x}`}>{x}{i < names.length - 1 && ','} <SaidBy t={t} beside={beside} field="participant" text={x} /> </span>)

/** Thanks without a word to type. Pressing the same one again takes it back. */
export function Warmth({ t, memory, name }: { t: Text; memory: Pick<Memory, 'id' | 'sign'>; name: string }) {
  const [sign, setSign] = useState(memory.sign ?? null)
  const { busy, error, run } = useAction(t)
  const give = (next: Sign | null) => run(async () => setSign((await api<{ sign: Sign | null }>('PUT', `/memories/${memory.id}/sign`, { sign: next })).sign))
  return (
    <section className="warmth">
      <h2>{t.signs.title}</h2>
      <div className="faces">
        {(Object.keys(FACES) as Sign[]).map((k) => (
          <button key={k} className="quiet" aria-pressed={sign === k} disabled={busy} onClick={() => give(sign === k ? null : k)}><span className="face" aria-hidden="true">{FACES[k]}</span>{t.signs[k]}</button>
        ))}
      </div>
      <p role="status" className="hint after">{sign ? `${t.signs.given} ${name}.` : t.signs.hint}</p>
      <Problem>{error}</Problem>
    </section>
  )
}

/** A story that someone close has opened to this person. */
function Heard({ t, language, memory, owner }: { t: Text; language: Language; memory: Memory; owner: { id: string; name: string } }) {
  const [told, setTold] = useState(Boolean(memory.heard))
  const heard = () => { if (!told) { setTold(true); api('POST', `/memories/${memory.id}/heard`).catch(() => setTold(false)) } }
  return (
    <section className="card wide">
      <Help t={t} topic="heard" showBack />
      <h1>{nameOf(t, memory)} <SaidBy t={t} beside={`memory:${memory.id}`} field="title" /></h1>
      <p>{t.people.tells} <a className="link" href={`#/person/${owner.id}`}><b>{owner.name}</b></a><br />{day(language, memory.recorded_at)}{lasting(memory)}</p>
      {memory.participants && memory.participants.length > 0 && (
        <p className="story-participants"><b>{t.memories.participantsShared}:</b> <Names t={t} beside={`memory:${memory.id}`} names={memory.participants.map((p) => p.name)} /></p>
      )}
      <Legend t={t} showWaiting={false} />
      <Everything t={t} memory={memory} onKnown={heard} />
      <Recordings t={t} memory={memory} onKnown={heard} />
      {memory.photos && memory.photos.length > 0 && (
        <div className="story-photos-wrap">
          <PhotoGallery
            t={t}
            photos={memory.photos}
            urlOf={(pid) => `/api/v1/memories/${memory.id}/photos/${pid}`}
            readOnly
            beside={`memory:${memory.id}`}
            allowMain={false}
            title={t.memories.photosTitle}
          />
        </div>
      )}
      <Related t={t} language={language} memory={memory} />
      <p className="hint after heard-note">{t.people.heardHint}</p>
      <div className="story-sections">
        <section className="story-section">
          <Warmth t={t} memory={memory} name={owner.name} />
        </section>
        <section className="story-section">
          <div className="big"><a className="speak-go button" href={`#/ask/${owner.id}/${memory.id}`}>{t.people.askAbout}</a></div>
          <AskedAbout t={t} memory={memory.id} />
        </section>
      </div>
      <p className="links"><a className="link" href="#/memories">{t.memories.back}</a></p>
    </section>
  )
}

const DESC_MAX_MS = 2 * 60_000
const Pencil = () => <svg className="icon" viewBox="0 0 24 24" aria-hidden="true" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><path d="M4 20l1-5L16.5 3.5a2.1 2.1 0 0 1 3 0l1 1a2.1 2.1 0 0 1 0 3L9 19zM14 6l4 4" /></svg>
/** Leads down to a part of the same page. */
const lookAt = (part: string) => document.getElementById(part)?.scrollIntoView({ block: 'start', behavior: 'smooth' })

/** For a field that was dictated and left without an answer. What has been written there meanwhile stays. */
export async function fillStory(id: string, field: 'title' | 'when', words: string) {
  const { memory } = await api<{ memory: Memory }>('GET', `/memories/${id}`)
  const text = intoEmpty(memory[field], words.trim().slice(0, field === 'title' ? 200 : 60))
  return (await api<{ memory: Memory }>('PATCH', `/memories/${id}`, { version: memory.version, [field]: text })).memory
}

const sameName = (a: string, b: string) => a.trim().toLowerCase() === b.trim().toLowerCase()

/** Lets the author note who else spoke in a family or group recording, and optionally open the story to them. */
function ParticipantsEditor({ t, memory, onChange, onShared }: { t: Text; memory: Memory; onChange: (m: Memory) => void; onShared: () => void }) {
  const [close, setClose] = useState<Close[]>([])
  const [tree, setTree] = useState<Relative[]>([])
  const [listeners, setListeners] = useState<Listener[]>([])
  const [extra, setExtra] = useState('')
  const { busy, error, run } = useAction(t)

  const loadMeta = useCallback(() => {
    Promise.all([
      api<{ items: Close[] }>('GET', '/people').catch(() => ({ items: [] })),
      api<{ items: Relative[] }>('GET', '/me/tree').catch(() => ({ items: [] })),
      api<{ people: Listener[] }>('GET', `/memories/${memory.id}/access`).catch(() => ({ people: [] })),
    ]).then(([c, tr, acc]) => { setClose(c.items); setTree(tr.items); setListeners(acc.people) })
  }, [memory.id])

  useEffect(() => { loadMeta() }, [loadMeta])

  const current = memory.participants ?? []
  const keepVoice = (name: string) => settleDictated((home) => `${home}|${name}`, (home) => home === `memory:${memory.id}:participant`)
  const saveList = (next: Participant[], spoken?: string) => run(async () => {
    const clean = next.map((p) => ({ name: p.name.trim(), person_id: p.person_id ?? null, relative_id: p.relative_id ?? null })).filter((p) => p.name)
    const fresh = (await api<{ memory: Memory }>('GET', `/memories/${memory.id}`)).memory
    const updated = (await api<{ memory: Memory }>('PATCH', `/memories/${memory.id}`, { version: fresh.version, participants: clean })).memory
    if (spoken) keepVoice(spoken)
    onChange(updated)
  })

  // Build deduplicated quick-pick candidates from Close People + Family Tree.
  const candidates: Participant[] = []
  for (const c of close) candidates.push({ name: c.name, person_id: c.id, relative_id: null })
  for (const r of tree) {
    const known = candidates.filter((x) => x.person_id && r.person_ids.includes(x.person_id))
    if (known.length) {
      for (const x of known) x.relative_id = r.id
      continue
    }
    if (!candidates.some((x) => sameName(x.name, r.name))) candidates.push({ name: r.name, person_id: r.person_ids[0] ?? null, relative_id: r.id })
  }

  const isSelected = (cand: Participant) => current.some((p) => (cand.person_id && p.person_id === cand.person_id) || sameName(p.name, cand.name))
  const toggle = (cand: Participant) => {
    if (isSelected(cand)) {
      saveList(current.filter((p) => !((cand.person_id && p.person_id === cand.person_id) || sameName(p.name, cand.name))))
    } else {
      saveList([...current, cand])
    }
  }
  const addCustom = () => {
    const parts = extra.split(',').map((s) => s.trim()).filter(Boolean)
    if (!parts.length) return
    const next = [...current]
    for (const name of parts) {
      if (next.some((p) => sameName(p.name, name))) continue
      const match = candidates.find((c) => sameName(c.name, name))
      next.push(match ?? { name, person_id: null, relative_id: null })
    }
    setExtra('')
    // Several names said in one breath have one voice; it stands beside the first of them.
    saveList(next, next.find((p) => sameName(p.name, parts[0]!))?.name.trim())
  }

  const customOnly = current.filter((p) => !candidates.some((c) => (c.person_id && p.person_id === c.person_id) || sameName(c.name, p.name)))
  const closedParticipants = current
    .map((p) => (p.person_id ? listeners.find((l) => l.id === p.person_id && !l.open) : undefined))
    .filter((l): l is Listener => Boolean(l))

  const openTo = (personId: string) => run(async () => {
    const r = await api<{ people: Listener[] }>('PUT', `/memories/${memory.id}/access/${personId}`)
    setListeners(r.people)
    onShared()
  })

  return (
    <div className="section-sub">
      <h3>{t.memories.participantsTitle}</h3>
      <p className="hint after" style={{ marginBottom: '0.7rem' }}>{t.memories.participantsLead}</p>
      {(candidates.length > 0 || customOnly.length > 0) && (
        <div className="part-chips">
          {candidates.map((cand) => {
            const on = isSelected(cand)
            return (
              <button key={`${cand.person_id ?? ''}-${cand.name}`} type="button" className={`part-chip${on ? ' active' : ''}`} aria-pressed={on} disabled={busy} onClick={() => toggle(cand)}>
                {cand.name}
              </button>
            )
          })}
          {customOnly.map((p) => (
            <button key={`custom-${p.name}`} type="button" className="part-chip active" aria-pressed="true" disabled={busy} onClick={() => toggle(p)}>
              {p.name} ×
            </button>
          ))}
        </div>
      )}
      <div className="row" style={{ marginTop: '0.65rem' }}>
        <label style={{ flex: '1 1 14rem', marginBottom: 0 }}>
          {t.memories.participantsAdd}
          <input maxLength={120} value={extra} placeholder={t.memories.participantsPlaceholder} onChange={(e) => setExtra(e.target.value)} onKeyDown={(e) => { if (e.key === 'Enter') { e.preventDefault(); addCustom() } }} />
        </label>
        <button type="button" className="quiet" style={{ alignSelf: 'flex-end' }} disabled={busy || !extra.trim()} onClick={addCustom}>{t.memories.participantsAddBtn}</button>
      </div>
      <DictateButton t={t} place="participant" home={`memory:${memory.id}:participant`} compact hasText={Boolean(extra.trim())} onText={(w, m) => setExtra((prev) => applyDictated(prev, w, m).slice(0, 120))} />
      {closedParticipants.length > 0 && (
        <div className="part-open-box pastel pastel-mint">
          <p>{t.memories.participantsOpenOffer}</p>
          <p className="row" style={{ marginBottom: 0 }}>
            {closedParticipants.map((l) => (
              <button key={l.id} type="button" className="speak-go small-btn" disabled={busy} onClick={() => openTo(l.id)}>
                {t.memories.participantsOpenBtn} · {l.name}
              </button>
            ))}
          </p>
        </div>
      )}
      <Problem>{error}</Problem>
    </div>
  )
}

export function MemoryPage({ t, user, language, id, from, video, able, onLeave }: { t: Text; user: User; language: Language; id: string; /** The conversation from which the person wants to begin another story. */ from: string; video: boolean; able: boolean; onLeave: () => void }) {
  const [memory, setMemory] = useState<Memory | null>(null)
  const [title, setTitle] = useState('')
  const [when, setWhen] = useState('')
  const [description, setDescription] = useState('')
  const [spoken, setSpoken] = useState(0)
  const [gathered, setGathered] = useState(0)
  const [saved, setSaved] = useState(false)
  const [shared, setShared] = useState(0)
  const [removing, setRemoving] = useState(false)
  const { busy, error, run } = useAction(t)
  const { stories, problem, arrived } = useStories()
  // An answer has arrived: a name the person is typing at the moment stays as it is.
  const latest = Object.values(arrived).findLast((m) => m.id === id)
  const [helper, setHelper] = useAssistant(memory && !memory.owner ? id : undefined, latest)
  const put = (m: Memory) => { setMemory(m); setTitle(m.title); setWhen(m.when ?? ''); setDescription(m.description ?? '') }
  useEffect(() => { run(async () => put((await api<{ memory: Memory }>('GET', `/memories/${id}`)).memory)) }, [id])
  useEffect(() => { if (latest) setMemory((cur) => (!cur || latest.media.length >= cur.media.length ? latest : cur)) }, [latest])
  const back = <p className="links"><a className="link" href="#/stories">{t.memories.back}</a></p>
  const file = memory?.media[0]
  if (!memory || !file) return <section className="card"><Problem>{error}</Problem>{back}</section>

  if (memory.owner) return <Heard t={t} language={language} memory={memory} owner={memory.owner} />
  const begins = memory.media.find((f) => f.id === from)
  if (begins) return <NewBranch t={t} user={user} language={language} memory={memory} media={begins} />

  const save = () => run(async () => { put((await api<{ memory: Memory }>('PATCH', `/memories/${id}`, { version: memory.version, title, when, description })).memory); settleDictated(); setSaved(true) })
  const beside = `memory:${id}`
  const write = () => { const field = document.querySelector<HTMLTextAreaElement>('[name=description]'); field?.focus(); field?.scrollIntoView({ block: 'center', behavior: 'smooth' }) }
  const waiting = stories.some((s) => s.memory === id)
  const dirty = title.trim() !== memory.title || when.trim() !== (memory.when ?? '') || description.trim() !== (memory.description ?? '')
  return (
    <section className="card wide">
      <Help t={t} topic="memory" showBack />
      <div className="title-row">
        <h1>{nameOf(t, memory)} <SaidBy t={t} beside={beside} field="title" /></h1>
        <button type="button" className="pencil" aria-label={t.memories.edit} title={t.memories.edit} onClick={() => lookAt('story-details')}><Pencil /></button>
      </div>
      <p>{memory.when && <><b>{memory.when}</b> <SaidBy t={t} beside={beside} field="when" /><br /></>}{memory.when && `${t.life.recorded} `}{day(language, memory.recorded_at)}{lasting(memory)}</p>
      <p><button type="button" className="quiet small-btn" onClick={() => lookAt('who-hears')}>{shared ? `${t.people.openTo}: ${shared}` : t.memories.onlyYouShort} <span aria-hidden="true">›</span></button></p>
      {memory.participants && memory.participants.length > 0 && (
        <p className="story-participants"><b>{t.memories.participantsHeader}:</b> <Names t={t} beside={`memory:${memory.id}`} names={memory.participants.map((p) => p.name)} /></p>
      )}
      <ThemeLinks t={t} themes={memory.themes ?? []} beside={beside} />
      {memory.circle && <p><a className="quiet button" href={`#/circle/${memory.circle}`}>{t.circle.partOf}</a></p>}
      {memory.description && <p className="story-desc">{memory.description} <SaidBy t={t} beside={beside} field="description" /></p>}
      <section className="page-block go-on">
        <h2>{t.memories.continueTitle}</h2>
        <p>{t.memories.continueLead}</p>
        <div className="go-on-ways">
          <a className="choice-btn speak-go" href={`#/answer/${id}`}>{t.assistant.more}</a>
          <a className="choice-btn talk" href={`#/talk/${id}`}>{t.talk.aboutStory}</a>
        </div>
      </section>
      <Everything t={t} memory={memory} />
      <Legend t={t} showWaiting />
      <Recordings t={t} memory={memory} own={{ state: helper, onChange: setHelper, onMemory: setMemory }} />
      {waiting && <div className="entry-wrap"><p className="panel" role="status">{problem ? delayed(t, problem) : t.tell.sending}</p></div>}
      <TellAnother t={t} memory={memory} />
      <div className="story-photos-wrap">
        <PhotoGallery
          t={t}
          photos={memory.photos ?? []}
          urlOf={(pid) => `/api/v1/memories/${memory.id}/photos/${pid}`}
          allowMain={false}
          beside={beside}
          able={able}
          uploadPath={`/memories/${memory.id}/photos`}
          title={t.memories.photosTitle}
          lead={t.memories.photosLead}
          privacyHint={t.memories.photosPrivacy}
          onChange={(next) => setMemory((cur) => (cur ? { ...cur, photos: next } : cur))}
        />
      </div>
      <AskedYou t={t} video={video} memory={id} changed={latest} />
      <IntoWords t={t} memory={memory} state={helper} setState={setHelper} />
      <Related t={t} language={language} memory={memory} onChange={(linked) => setMemory((cur) => (cur ? { ...cur, linked } : cur))} />

      <div className="story-sections">
        <Listeners key={gathered} t={t} user={user} memory={memory.id} onChange={setShared} />

        <section className="story-section" id="story-details">
          <h2>{t.memories.entry.detailsTitle}</h2>
          <div className="topic-part details pastel pastel-cream">
          <Form onSubmit={() => save()}>
            <label>{t.tell.name}<input name="title" maxLength={200} value={title} placeholder={t.tell.nameExample} onChange={(e) => { setTitle(e.target.value); setSaved(false) }} /></label>
            <DictateButton t={t} place="title" home={`${beside}:title`} accept={(w) => fillStory(id, 'title', w ?? title)} compact hasText={Boolean(title.trim())} onText={(w, m) => { setTitle((prev) => applyDictated(prev, w, m).slice(0, 200)); setSaved(false) }} />
            <label>{t.life.when}<input name="when" maxLength={60} value={when} placeholder={t.life.whenExample} onChange={(e) => { setWhen(e.target.value); setSaved(false) }} /></label>
            <DictateButton t={t} place="when" home={`${beside}:when`} accept={(w) => fillStory(id, 'when', w ?? when)} compact hasText={Boolean(when.trim())} onText={(w, m) => { setWhen((prev) => applyDictated(prev, w, m).slice(0, 60)); setSaved(false) }} />
            <label>{t.memories.aboutStory}<textarea name="description" maxLength={5000} rows={3} value={description} placeholder={t.memories.aboutStoryPlaceholder} onChange={(e) => { setDescription(e.target.value); setSaved(false) }} /></label>
            <SpeakNote t={t} kind="memory" of={id} longest={DESC_MAX_MS} hasText={Boolean(description.trim())} able={able} first={t.memories.aboutVoice} onSent={() => setSpoken((n) => n + 1)}
              before={async () => { if (description.trim() !== (memory.description ?? '').trim()) put((await api<{ memory: Memory }>('PATCH', `/memories/${id}`, { version: memory.version, description })).memory) }} />
            <SaidHere t={t} beside={beside} field="description" />
            <Notes t={t} kind="memory" of={id} able={able} version={spoken} onWrite={write} onText={() => run(async () => { const m = (await api<{ memory: Memory }>('GET', `/memories/${id}`)).memory; setMemory(m); setDescription(m.description ?? '') })} />
            <Problem>{error}</Problem>
            <p className="row"><button className="main" disabled={busy || !dirty}>{t.profile.save}</button> <span role="status">{saved ? t.profile.saved : ''}</span></p>
          </Form>
          <Themes t={t} memory={memory.id} texts={helper?.transcript.length} onChange={setMemory} />
          <WrittenDown t={t} memory={memory.id} state={helper} setState={setHelper} />
          <StoryLanguage t={t} user={user} memory={memory} onChange={(m, a) => { setMemory(m); setHelper(a) }} />
          <ParticipantsEditor t={t} memory={memory} onChange={setMemory} onShared={() => setGathered((n) => n + 1)} />
          <InCollections t={t} memory={memory.id} onChange={() => setGathered((n) => n + 1)} />
          {helper && <AssistantFacts t={t} state={helper} memory={memory.id} onChange={setHelper} />}
          </div>
        </section>

        <Donate t={t} language={language} memory={memory.id} hasParticipants={Boolean(memory.participants?.length)} />

        <section className="story-section">
          <h2>{t.memories.downloads}</h2>
          <p>{t.memories.downloadsLead}</p>
          <ul className="list">
            {memory.media.map((f, i) => (
              <li key={f.id}>
                <span><span className="said">{memory.media.length > 1 && `${i + 1}. `}{f.question ? <Named name={inferSpeaker(f.question, f.question_by)}>{f.question}</Named> : i ? t.assistant.addition : t.memories.itself}</span><small>{f.duration_ms ? `${clock(f.duration_ms)} · ` : ''}{weight(language, f.size)}</small></span>
                <a className="quiet button" href={originalOf(memory.id, f.id)} download>{t.memories.download}</a>
              </li>
            ))}
          </ul>
        </section>

        <section className="story-section story-danger">
          <h2>{t.memories.removeTitle}</h2>
          <p>{t.memories.removeHint}</p>
          <StaysIn t={t} memory={memory} />
          {removing ? (
            <div className="confirm-inline">
              <p><b>{t.memories.removeConfirm}</b></p>
              <p className="row">
                <button type="button" className="danger" disabled={busy} onClick={() => run(async () => { await api('DELETE', `/memories/${id}`); onLeave() })}>{t.memories.removeFinal}</button>
                <button type="button" className="quiet" disabled={busy} onClick={() => setRemoving(false)}>{t.confirm.cancel}</button>
              </p>
            </div>
          ) : (
            <p><button type="button" className="quiet" disabled={busy} onClick={() => setRemoving(true)}>{t.memories.remove}</button></p>
          )}
        </section>
      </div>
      {back}
    </section>
  )
}
