import { useEffect, useState } from 'react'
import { api, type Memory, type User } from './api.ts'
import { day, nameOf } from './memories.tsx'
import { applyDictated, DictateButton, saidForStory, settleDictated } from './notes.tsx'
import { Form, Problem, useAction } from './parts.tsx'
import { SpaceLeft } from './space.tsx'
import { discardStory, placeStory, readStoryBlob, useStories } from './stories.ts'
import { delayed, Live, useVoice } from './tell.tsx'
import type { Language, Text } from './text.ts'
import { Deck } from './voice.tsx'

type Step = 'idle' | 'choose' | 'new' | 'existing'
type Placed = { id: string; mode: 'new' | 'existing'; memoryId?: string; storyTitle?: string }

/**
 * One-tap voice recording block for the top of Home and Memories:
 * starts recording immediately on press, then walks through placing the recording
 * as either a new story (with title & description) or an addition to an existing story.
 */
export function QuickRecord({ t, user, language }: { t: Text; user: User; language: Language }) {
  const { stories, arrived, problem: sendingProblem } = useStories()
  const [draftId, setDraftId] = useState<string | null>(null)
  const [step, setStep] = useState<Step>('idle')
  const [title, setTitle] = useState('')
  const [description, setDescription] = useState('')
  const [discarding, setDiscarding] = useState(false)
  const [list, setList] = useState<Memory[] | null>(null)
  const [search, setSearch] = useState('')
  const [placed, setPlaced] = useState<Placed | null>(null)
  const [previewUrl, setPreviewUrl] = useState<string | null>(null)
  const { busy, error, run } = useAction(t)

  const { recording, paused, problem, start, stop, pause, ...voice } = useVoice(t, user, 'audio', (id) => {
    setDraftId(id)
    setDiscarding(false)
    setStep('choose')
  })

  const held =
    (draftId ? stories.find((s) => s.id === draftId && s.hold && s.finished) : undefined) ??
    stories.find((s) => s.hold && s.finished) ??
    null

  // Load a local playable audio preview while the recording is waiting to be placed.
  useEffect(() => {
    if (!held) { setPreviewUrl(null); return }
    let cancelled = false
    let url: string | null = null
    readStoryBlob(held.id, held.parts, held.mime).then((blob) => {
      if (cancelled || !blob) return
      url = URL.createObjectURL(blob)
      setPreviewUrl(url)
    }).catch(() => {})
    return () => {
      cancelled = true
      if (url) URL.revokeObjectURL(url)
    }
  }, [held?.id, held?.parts, held?.mime])

  // Load existing stories when the person chooses "Add to an existing story".
  useEffect(() => {
    if (step !== 'existing') return
    let cancelled = false
    setList(null)
    api<{ items: Memory[] }>('GET', '/memories?limit=50')
      .then((r) => { if (!cancelled) setList(r.items) })
      .catch(() => { if (!cancelled) setList([]) })
    return () => { cancelled = true }
  }, [step])

  const q = t.quick
  const beginNow = () => {
    setPlaced(null)
    setDiscarding(false)
    setTitle('')
    setDescription('')
    setStep('idle')
    start({ question: null, hold: true })
  }

  const saveNew = () => run(async () => {
    if (!held) return
    const said = saidForStory()
    settleDictated()
    const id = held.id
    await placeStory(id, { title, description, said })
    setDraftId(null)
    setStep('idle')
    setPlaced({ id, mode: 'new' })
  })

  const saveExisting = (target: Memory) => run(async () => {
    if (!held) return
    const id = held.id
    await placeStory(id, { memory: target.id })
    setDraftId(null)
    setStep('idle')
    setPlaced({ id, mode: 'existing', memoryId: target.id, storyTitle: nameOf(t, target) })
  })

  const removeDraft = () => run(async () => {
    if (!held) return
    await discardStory(held.id)
    setDraftId(null)
    setDiscarding(false)
    setStep('idle')
  })

  // 1. Actively recording
  if (recording) {
    return (
      <section className="page-block pastel pastel-mint quick-start">
        <h2>{q.recordingTitle}</h2>
        <Live t={t} recording={recording} paused={paused} kind="audio" />
        <Problem>{problem || voice.error}</Problem>
        <div className="big">
          <button type="button" className="main" disabled={voice.busy} onClick={stop}>{q.stop}</button>
          <button type="button" className="quiet" onClick={pause}>{paused ? t.tell.resume : t.tell.pause}</button>
        </div>
      </section>
    )
  }

  // 2. Step-by-step placement for a finished recording
  if (held) {
    const activeStep: Step = step === 'idle' ? 'choose' : step

    if (activeStep === 'new') {
      return (
        <section className="page-block pastel pastel-cream quick-start">
          <h2>{q.newTitle}</h2>
          <p>{q.newLead}</p>
          <Form onSubmit={saveNew}>
            <label>
              {t.tell.name}
              <input name="quick-title" maxLength={200} value={title} placeholder={t.tell.nameExample} onChange={(e) => setTitle(e.target.value)} />
            </label>
            <DictateButton t={t} place="quick.title" home="memory:new:title" stays compact hasText={Boolean(title.trim())} onText={(w, m) => setTitle((prev) => applyDictated(prev, w, m).slice(0, 200))} />
            <label>
              {t.memories.aboutStory}
              <textarea name="quick-desc" maxLength={5000} rows={3} value={description} placeholder={t.memories.aboutStoryPlaceholder} onChange={(e) => setDescription(e.target.value)} />
            </label>
            <DictateButton t={t} place="quick.description" home="memory:new:description" stays able={user.features.understood} hasText={Boolean(description.trim())} onText={(w, m) => setDescription((prev) => applyDictated(prev, w, m))} />
            <Problem>{error}</Problem>
            <div className="big">
              <button type="submit" className="speak-go" disabled={busy}>{q.saveNew}</button>
            </div>
            <p className="links">
              <button type="button" className="link" disabled={busy} onClick={() => setStep('choose')}>{q.back}</button>
            </p>
          </Form>
        </section>
      )
    }

    if (activeStep === 'existing') {
      const needle = search.trim().toLowerCase()
      const filtered = (list ?? []).filter((m) => !needle || nameOf(t, m).toLowerCase().includes(needle))
      return (
        <section className="page-block pastel pastel-sky quick-start">
          <h2>{q.existingTitle}</h2>
          <Problem>{error}</Problem>
          {list === null ? (
            <p role="status">{q.loadingStories}</p>
          ) : list.length === 0 ? (
            <>
              <p>{q.noStories}</p>
              <div className="big">
                <button type="button" className="speak-go" onClick={() => setStep('new')}>{q.asNew}</button>
              </div>
            </>
          ) : (
            <>
              {list.length > 5 && (
                <>
                  <label>
                    {q.findStory}
                    <input value={search} placeholder={q.findPlaceholder} onChange={(e) => setSearch(e.target.value)} />
                  </label>
                  <DictateButton t={t} place="quick.search" compact hasText={Boolean(search.trim())} onText={(w, m) => setSearch((prev) => applyDictated(prev, w, m).slice(0, 100))} />
                </>
              )}
              <ul className="list memories rows quick-pick-list">
                {filtered.map((m) => (
                  <li key={m.id} className="story-row pastel pastel-cream">
                    <span className="quick-pick-info">
                      <b>{nameOf(t, m)}</b>
                      <small>{day(language, m.recorded_at)}</small>
                    </span>
                    <button type="button" className="speak-go small-btn" disabled={busy} onClick={() => saveExisting(m)}>{q.addHere}</button>
                  </li>
                ))}
              </ul>
            </>
          )}
          <p className="links">
            <button type="button" className="link" disabled={busy} onClick={() => setStep('choose')}>{q.back}</button>
          </p>
        </section>
      )
    }

    // Step 1: listen and choose where to put the recording
    return (
      <section className="page-block pastel pastel-mint quick-start">
        <h2>{q.readyTitle}</h2>
        <p>{q.chooseLead}</p>
        <Problem>{problem || voice.error || error}</Problem>
        {previewUrl && <Deck t={t} src={previewUrl} ms={held.duration_ms} />}
        <div className="big quick-choices">
          <button type="button" className="speak-go" disabled={busy} onClick={() => { setTitle(''); setDescription(''); setStep('new') }}>{q.asNew}</button>
          <button type="button" className="quiet" disabled={busy} onClick={() => { setSearch(''); setStep('existing') }}>{q.asAdd}</button>
        </div>
        {discarding ? (
          <div className="confirm-inline">
            <p><b>{q.discardConfirm}</b></p>
            <p className="row">
              <button type="button" className="danger" disabled={busy} onClick={removeDraft}>{q.discardYes}</button>
              <button type="button" className="quiet" disabled={busy} onClick={() => setDiscarding(false)}>{t.confirm.cancel}</button>
            </p>
          </div>
        ) : (
          <p className="links">
            <button type="button" className="link" disabled={busy} onClick={() => setDiscarding(true)}>{q.discard}</button>
          </p>
        )}
      </section>
    )
  }

  // 3. Just saved: show confirmation and link to open the story
  if (placed) {
    const doneMemory = arrived[placed.id]
    const targetId = doneMemory?.id ?? placed.memoryId
    return (
      <section className="page-block pastel pastel-mint quick-start">
        <h2>{doneMemory ? q.doneTitle : q.savingTitle}</h2>
        <p role="status" className={doneMemory ? 'good' : ''}>
          {doneMemory
            ? (placed.mode === 'existing' ? `${q.doneAdded}${placed.storyTitle ? ` «${placed.storyTitle}»` : ''}.` : q.doneNew)
            : (sendingProblem ? delayed(t, sendingProblem) : t.tell.sending)}
        </p>
        <div className="row">
          {targetId && <a className="main button" href={`#/memory/${targetId}`}>{q.openStory}</a>}
          <button type="button" className="speak-go" disabled={voice.busy} onClick={beginNow}>{q.recordMore}</button>
          <button type="button" className="quiet" onClick={() => setPlaced(null)}>{q.closeDone}</button>
        </div>
      </section>
    )
  }

  // 4. Default idle state: one big green button to start immediately
  return (
    <section className="page-block pastel pastel-mint quick-start">
      <h2>{q.title}</h2>
      <p>{q.lead}</p>
      <SpaceLeft t={t} />
      <Problem>{problem || voice.error}</Problem>
      <div className="big">
        <button type="button" className="speak-go" disabled={voice.busy} onClick={beginNow}>{q.start}</button>
      </div>
    </section>
  )
}
