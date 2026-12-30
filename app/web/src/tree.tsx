import { useCallback, useEffect, useState } from 'react'
import { api, type Close, type Relative, type RelativeRole, type User } from './api.ts'
import { useAwake } from './awake.ts'
import { Form, Problem, useAction } from './parts.tsx'
import { recordShort } from './recorder.ts'
import { hashOf } from './stories.ts'
import { Live, reason } from './tell.tsx'
import type { Text } from './text.ts'

const DICTATE_MAX_MS = 90_000

/** Short voice-to-text button used inside "About me" and "Family tree" forms. */
export function DictateButton({ t, onText, disabled }: { t: Text; onText: (words: string) => void; disabled?: boolean }) {
  const [live, setLive] = useState<Awaited<ReturnType<typeof recordShort>> | null>(null)
  const [pending, setPending] = useState<string | null>(null)
  const [problem, setProblem] = useState('')
  const { busy, error, run } = useAction(t)
  useEffect(() => () => live?.stop(), [live])
  useAwake(live !== null)
  useEffect(() => {
    if (!pending) return
    let active = true
    const timer = setInterval(() => {
      api<{ ready: boolean; text: string }>('GET', `/me/dictate/${pending}`).then((r) => {
        if (!active || !r.ready) return
        setPending(null)
        if (r.text) onText(r.text)
        else setProblem(t.tell.emptyRecording)
      }, () => {})
    }, 1500)
    return () => { active = false; clearInterval(timer) }
  }, [pending])

  const start = () => run(async () => {
    setProblem('')
    try {
      setLive(await recordShort(DICTATE_MAX_MS, (s) => {
        setLive(null)
        if (s.empty || s.duration_ms < 700) { setProblem(t.tell.emptyRecording); return }
        void run(async () => {
          const r = await api<{ id: string }>('POST', '/me/dictate', s.sound, { 'Content-Type': s.mime, 'X-Part-SHA256': await hashOf(await s.sound.arrayBuffer()) })
          setPending(r.id)
        })
      }))
    } catch (e) {
      setProblem(reason(t, e, 'audio'))
    }
  })

  if (live) {
    return (
      <div className="panel">
        <Live t={t} recording={live} paused={false} kind="audio" />
        <div className="big"><button type="button" className="main" onClick={live.stop}>{t.about.dictateDone}</button></div>
      </div>
    )
  }
  return (
    <div className="dictate-wrap">
      {pending ? (
        <p className="person-note pending" role="status">{t.about.dictateWriting}<span className="dots" aria-hidden="true"><i /><i /><i /></span></p>
      ) : (
        <button type="button" className="speak-go" disabled={busy || disabled} onClick={start}>{t.about.dictate}</button>
      )}
      <Problem>{problem || error}</Problem>
    </div>
  )
}

type LifePerson = { name: string; note: string; stories: { id: string; title: string }[] }

const ROLES: RelativeRole[] = ['parent', 'grandparent', 'great_grandparent', 'spouse', 'sibling', 'child', 'grandchild', 'aunt_uncle', 'other']

const FLOORS: { key: keyof Text['tree']['floors']; roles: RelativeRole[]; tone: string; includesMe?: boolean }[] = [
  { key: 'great_grandparent', roles: ['great_grandparent'], tone: 'pastel-peach' },
  { key: 'grandparent', roles: ['grandparent'], tone: 'pastel-cream' },
  { key: 'parents', roles: ['parent', 'aunt_uncle'], tone: 'pastel-sky' },
  { key: 'mine', roles: ['spouse', 'sibling'], tone: 'pastel-mint', includesMe: true },
  { key: 'child', roles: ['child'], tone: 'pastel-lavender' },
  { key: 'grandchild', roles: ['grandchild'], tone: 'pastel-peach' },
  { key: 'other', roles: ['other'], tone: 'pastel-cream' },
]

const norm = (v: string) => v.toLowerCase().replaceAll('ё', 'е').replace(/[^\p{L}\p{N}\s]+/gu, ' ').replace(/\s+/g, ' ').trim()

function matchStories(rel: Relative, people: LifePerson[]): { id: string; title: string }[] {
  const words = norm(rel.name).split(' ').filter((w) => w.length >= 3)
  if (!words.length) return []
  const out = new Map<string, { id: string; title: string }>()
  for (const p of people) {
    const pn = norm(p.name)
    if (words.some((w) => pn.includes(w.slice(0, Math.max(3, w.length - 1))))) {
      for (const s of p.stories) out.set(s.id, s)
    }
  }
  return [...out.values()]
}

function guessRole(note: string, name: string): RelativeRole {
  const s = norm(`${note} ${name}`)
  if (/прабаб|прадед|great.?grand/.test(s)) return 'great_grandparent'
  if (/бабуш|дедуш|дед\b|grandm|grandf|grandp/.test(s)) return 'grandparent'
  if (/мам|отц|отец|пап|mother|father|mom|dad/.test(s)) return 'parent'
  if (/тет|дяд|aunt|uncle/.test(s)) return 'aunt_uncle'
  if (/муж|жен|супруг|husband|wife|spouse/.test(s)) return 'spouse'
  if (/брат|сестр|brother|sister/.test(s)) return 'sibling'
  if (/сын|доч|son|daughter/.test(s)) return 'child'
  if (/внук|внуч|grandson|granddaughter/.test(s)) return 'grandchild'
  return 'other'
}

const emptyDraft = (): Relative => ({ id: crypto.randomUUID(), role: 'parent', label: '', name: '', years: '', note: '', person_id: null })

/** Interactive generations family tree, linked to Vestigia close people and mentioned stories. */
export function FamilyTree({ t, user, readOnly = false, items: givenItems, ownerName }: { t: Text; user?: User; readOnly?: boolean; items?: Relative[]; ownerName?: string }) {
  const [items, setItems] = useState<Relative[]>(givenItems ?? [])
  const [loaded, setLoaded] = useState(Boolean(givenItems))
  const [people, setPeople] = useState<LifePerson[]>([])
  const [close, setClose] = useState<Close[]>([])
  const [selected, setSelected] = useState<string | null>(null)
  const [editing, setEditing] = useState<string | null>(null)
  const [removing, setRemoving] = useState<string | null>(null)
  const [draft, setDraft] = useState<Relative>(emptyDraft)
  const [dismissed, setDismissed] = useState<string[]>([])
  const { busy, error, run } = useAction(t)

  const load = useCallback(async () => {
    if (readOnly) return
    const [tree, life, friends] = await Promise.all([
      api<{ items: Relative[] }>('GET', '/me/tree'),
      api<{ people: LifePerson[] }>('GET', '/life').catch(() => ({ people: [] })),
      api<{ items: Close[] }>('GET', '/people').catch(() => ({ items: [] })),
    ])
    setItems(tree.items)
    setPeople(life.people)
    setClose(friends.items)
    setLoaded(true)
  }, [readOnly])

  useEffect(() => { if (!readOnly) run(load) }, [load, readOnly])
  useEffect(() => { if (givenItems) setItems(givenItems) }, [givenItems])

  const persist = (next: Relative[]) => run(async () => {
    const saved = await api<{ items: Relative[] }>('PUT', '/me/tree', { items: next })
    setItems(saved.items)
  })

  const saveDraft = () => run(async () => {
    const clean: Relative = {
      ...draft,
      name: draft.name.trim(),
      label: draft.label.trim(),
      years: draft.years.trim(),
      note: draft.note.trim(),
    }
    if (!clean.name) return
    const exists = items.some((x) => x.id === clean.id)
    const next = exists ? items.map((x) => (x.id === clean.id ? clean : x)) : [...items, clean]
    const saved = await api<{ items: Relative[] }>('PUT', '/me/tree', { items: next })
    setItems(saved.items)
    setSelected(clean.id)
    setEditing(null)
    setDraft(emptyDraft())
  })

  const startEdit = (rel: Relative) => {
    setDraft({ ...rel })
    setEditing(rel.id)
    setRemoving(null)
  }

  const remove = (id: string) => run(async () => {
    await persist(items.filter((x) => x.id !== id))
    if (selected === id) setSelected(null)
    if (editing === id) { setEditing(null); setDraft(emptyDraft()) }
    setRemoving(null)
  })

  // Confirmed people from stories that are not yet placed in the tree.
  const suggestions = readOnly ? [] : people.filter((p) => {
    const pn = norm(p.name)
    if (!pn || dismissed.includes(p.name)) return false
    return !items.some((r) => norm(r.name).includes(pn) || pn.includes(norm(r.name)))
  }).slice(0, 4)

  const addSuggestion = (p: LifePerson) => {
    const role = guessRole(p.note, p.name)
    setDraft({ id: crypto.randomUUID(), role, label: p.note, name: p.name, years: '', note: '', person_id: null })
    setEditing('new')
    document.getElementById('tree-form')?.scrollIntoView({ behavior: 'smooth', block: 'center' })
  }

  if (!loaded) return <Problem>{error}</Problem>

  const activeFloors = FLOORS.filter((f) => f.includesMe || items.some((r) => f.roles.includes(r.role)))
  const current = items.find((r) => r.id === selected) ?? null
  const currentStories = current && !readOnly ? matchStories(current, people) : []
  const currentClose = current?.person_id ? close.find((c) => c.id === current.person_id) ?? null : null
  const meName = ownerName || user?.display_name || t.tree.thisIsYou

  return (
    <div className="page-blocks">
      {suggestions.length > 0 && (
        <section className="page-block pastel pastel-cream">
          <h2>{t.tree.foundTitle}</h2>
          <p className="hint after" style={{ marginBottom: '0.7rem' }}>{t.tree.foundLead}</p>
          <div className="suggest-chips">
            {suggestions.map((p) => (
              <div key={p.name} className="suggest-chip">
                <span><b>{p.name}</b>{p.note && <small>{p.note}</small>}</span>
                <span className="row tight">
                  <button type="button" className="speak-go small-btn" onClick={() => addSuggestion(p)}>+ {t.tree.addToTree}</button>
                  <button type="button" className="link" onClick={() => setDismissed([...dismissed, p.name])}>{t.card.later}</button>
                </span>
              </div>
            ))}
          </div>
        </section>
      )}

      <section className="page-block">
        {items.length === 0 && !readOnly && <p className="hint after" style={{ marginBottom: '0.9rem' }}>{t.tree.empty}</p>}
        <div className="gen-stack">
          {activeFloors.map((floor, idx) => {
            const members = items.filter((r) => floor.roles.includes(r.role))
            const [floorTitle, floorSub] = t.tree.floors[floor.key]
            return (
              <div key={floor.key}>
                {idx > 0 && <div className="gen-connector" aria-hidden="true" />}
                <div className={`gen-floor pastel ${floor.tone}`}>
                  <div className="gen-label"><span>{floorTitle}</span><span>{floorSub}</span></div>
                  <div className="gen-cards">
                    {floor.includesMe && (
                      <div className="rel-card is-me">
                        <span className="rel-role">{readOnly ? ownerName : t.tree.thisIsYou}</span>
                        <span className="rel-name">{meName}</span>
                      </div>
                    )}
                    {members.map((rel) => {
                      const linked = !readOnly ? matchStories(rel, people) : []
                      const inApp = Boolean(rel.person_id)
                      const roleText = rel.label || t.tree.roles[rel.role]
                      return (
                        <button
                          key={rel.id}
                          type="button"
                          className={`rel-card${selected === rel.id ? ' selected' : ''}`}
                          onClick={() => { setSelected(selected === rel.id ? null : rel.id); setRemoving(null) }}
                        >
                          <span className="rel-role">{roleText}</span>
                          <span className="rel-name">{rel.name}</span>
                          {rel.years && <span className="rel-years">{rel.years}</span>}
                          {(inApp || linked.length > 0) && (
                            <div className="rel-pills">
                              {inApp && <span className="rel-pill in-app">{t.tree.inVestigia}</span>}
                              {linked.length > 0 && <span className="rel-pill stories">{t.tree.storiesAbout} {linked.length}</span>}
                            </div>
                          )}
                        </button>
                      )
                    })}
                  </div>
                </div>
              </div>
            )
          })}
        </div>

        {current && (
          <div className="rel-detail">
            <div className="rel-detail-head">
              <div>
                <small>{current.label || t.tree.roles[current.role]}{current.years && ` · ${current.years}`}</small>
                <h3>{current.name}</h3>
              </div>
              <button type="button" className="link" onClick={() => setSelected(null)}>{t.tree.close}</button>
            </div>
            {current.note && <p className="story-desc">{current.note}</p>}
            {currentClose && (
              <p><a className="choice-btn voice small-choice" href={`#/person/${currentClose.id}`}>{t.tree.openClose} ({currentClose.name}) »</a></p>
            )}
            {!readOnly && (
              currentStories.length > 0 ? (
                <>
                  <p className="rel-stories-head">{t.tree.storiesLinked}</p>
                  <ul className="rel-stories-list">
                    {currentStories.map((s) => (
                      <li key={s.id}><a href={`#/memory/${s.id}`}><span>{s.title || t.memories.untitled}</span><span>»</span></a></li>
                    ))}
                  </ul>
                </>
              ) : (
                <p className="hint after">{t.tree.noLinkedStories}</p>
              )
            )}
            {!readOnly && (
              removing === current.id ? (
                <div className="confirm-inline">
                  <p><b>{t.tree.removeConfirm}</b></p>
                  <p className="row">
                    <button type="button" className="danger" disabled={busy} onClick={() => remove(current.id)}>{t.tree.removeFinal}</button>
                    <button type="button" className="quiet" onClick={() => setRemoving(null)}>{t.confirm.cancel}</button>
                  </p>
                </div>
              ) : (
                <p className="row" style={{ marginTop: '0.8rem', marginBottom: 0 }}>
                  <button type="button" className="quiet" onClick={() => { startEdit(current); document.getElementById('tree-form')?.scrollIntoView({ behavior: 'smooth', block: 'center' }) }}>{t.assistant.fix}</button>
                  <button type="button" className="link" onClick={() => setRemoving(current.id)}>{t.assistant.drop}</button>
                </p>
              )
            )}
          </div>
        )}
      </section>

      {!readOnly && (
        <section className="page-block pastel pastel-mint" id="tree-form">
          <h2>{editing && editing !== 'new' ? t.tree.editTitle : t.tree.addTitle}</h2>
          <p className="hint after" style={{ marginBottom: '0.6rem' }}>{t.tree.whoIs}</p>
          <div className="role-grid">
            {ROLES.map((role) => (
              <button
                key={role}
                type="button"
                className={`role-btn${draft.role === role ? ' picked' : ''}`}
                onClick={() => setDraft({ ...draft, role })}
              >
                {t.tree.roles[role]}
              </button>
            ))}
          </div>
          <div className="editor-box">
            <Form onSubmit={saveDraft}>
              <label>{t.tree.nameField}<input required maxLength={120} value={draft.name} placeholder={t.tree.namePlaceholder} onChange={(e) => setDraft({ ...draft, name: e.target.value })} /></label>
              <label>{t.tree.roleLabel}<input maxLength={60} value={draft.label} placeholder={t.tree.roleLabelPlaceholder} onChange={(e) => setDraft({ ...draft, label: e.target.value })} /></label>
              <label>{t.tree.yearsField}<input maxLength={60} value={draft.years} placeholder={t.tree.yearsPlaceholder} onChange={(e) => setDraft({ ...draft, years: e.target.value })} /></label>
              <label>{t.tree.noteField}<textarea rows={2} maxLength={500} value={draft.note} placeholder={t.tree.notePlaceholder} onChange={(e) => setDraft({ ...draft, note: e.target.value })} /></label>
              <DictateButton t={t} disabled={busy} onText={(words) => setDraft((cur) => ({ ...cur, note: cur.note.trim() ? `${cur.note.trim()} ${words}` : words }))} />
              {close.length > 0 && (
                <label>{t.tree.linkClose}
                  <select value={draft.person_id ?? ''} onChange={(e) => setDraft({ ...draft, person_id: e.target.value || null })}>
                    <option value="">{t.tree.notLinked}</option>
                    {close.map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}
                  </select>
                </label>
              )}
              <Problem>{error}</Problem>
              <p className="row" style={{ marginBottom: 0 }}>
                <button className="main" disabled={busy || !draft.name.trim()}>{t.tree.saveBtn}</button>
                {editing && <button type="button" className="link" onClick={() => { setEditing(null); setDraft(emptyDraft()) }}>{t.confirm.cancel}</button>}
              </p>
            </Form>
          </div>
        </section>
      )}
    </div>
  )
}
