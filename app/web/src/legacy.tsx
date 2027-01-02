import { useEffect, useRef, useState } from 'react'
import { api, ApiFailure, type Person, type User } from './api.ts'
import { applyDictated, DictateButton, Notes, settleDictated, SpeakNote, useSought } from './notes.tsx'
import { Form, Problem, useAction } from './parts.tsx'
import { useFresh } from './people.tsx'
import type { Text } from './text.ts'
import { Confirm, useGuarded } from './ways.tsx'

const MODES = ['archive_all', 'selected_collections', 'transfer_to_heir', 'delete_after_transfer'] as const
type Mode = (typeof MODES)[number]
type Keeper = { person: string | null; name: string; contact: string; answer: 'waiting' | 'yes' | 'no' | 'outside' }
type Legacy = { mode: Mode | null; collections: string[]; keepers: Keeper[]; letter: string; donations: boolean; updated_at: string | null }
const OTHER = 'other'
const LETTER_MAX_MS = 5 * 60_000

/** Someone close, or anybody else in words. */
function Choose({ t, label, name, value, people, taken, onChange }: { t: Text; label: string; name: string; value: Keeper | undefined; people: Person[]; taken: string | null | undefined; onChange: (k: Keeper | undefined) => void }) {
  const pick = (v: string) => onChange(v === '' ? undefined : v === OTHER ? { person: null, name: '', contact: '', answer: 'outside' } : { person: v, name: people.find((p) => p.id === v)!.name, contact: '', answer: 'waiting' })
  useSought(name, () => { if (!value) pick(OTHER) })
  return (
    <div>
      <label>{label}
        <select name={name} value={value ? value.person ?? OTHER : ''} onChange={(e) => pick(e.target.value)}>
          <option value="">{t.legacy.nobody}</option>
          {people.filter((p) => p.id !== taken).map((p) => <option key={p.id} value={p.id}>{p.name}</option>)}
          <option value={OTHER}>{t.legacy.other}</option>
        </select>
      </label>
      {value?.answer === 'outside' ? (
        <>
          <label>{t.legacy.name}<input name={`${name}-name`} required maxLength={100} value={value.name} onChange={(e) => onChange({ ...value, name: e.target.value })} /></label>
          <DictateButton t={t} place={`${name}.name`} home={`legacy::keeper|${value.name.trim()}`} compact hasText={Boolean(value.name.trim())} onText={(w, m) => onChange({ ...value, name: applyDictated(value.name, w, m).slice(0, 100) })} />
          <label>{t.legacy.contact}<input name={`${name}-contact`} maxLength={200} value={value.contact} onChange={(e) => onChange({ ...value, contact: e.target.value })} /></label>
          <DictateButton t={t} place={`${name}.contact`} home={`legacy::contact|${value.contact.trim()}`} compact hasText={Boolean(value.contact.trim())} onText={(w, m) => onChange({ ...value, contact: applyDictated(value.contact, w, m).slice(0, 200) })} />
        </>
      ) : value && <p className="hint">{t.legacy.answers[value.answer]}</p>}
    </div>
  )
}

export function LegacyPage({ t, user }: { t: Text; user: User }) {
  const [wishes, setWishes] = useState<Legacy | null>(null)
  const [people, setPeople] = useState<Person[]>([])
  const [collections, setCollections] = useState<{ id: string; title: string }[]>([])
  const [saved, setSaved] = useState(false)
  const [spoken, setSpoken] = useState(0)
  const { busy, error, run, pending, forget } = useGuarded(t)
  useEffect(() => { run(async () => {
    const [w, p, c] = await Promise.all([api<Legacy>('GET', '/me/legacy'), api<{ items: Person[] }>('GET', '/people'), api<{ mine: { id: string; title: string }[] }>('GET', '/collections')])
    setPeople(p.items)
    setCollections(c.mine)
    setWishes(w)
  }) }, [])
  const part = useRef<HTMLDivElement>(null)
  const question = useRef<HTMLDivElement>(null)
  useEffect(() => { if (pending) question.current?.scrollIntoView({ block: 'center', behavior: 'smooth' }) }, [pending])
  if (!wishes) return <Problem>{error}</Problem>
  const put = (change: Partial<Legacy>) => { setWishes({ ...wishes, ...change }); setSaved(false) }
  const [first, second] = wishes.keepers
  const keep = async () => {
    setWishes(await api<Legacy>('PUT', '/me/legacy', {
      mode: wishes.mode, collections: wishes.mode === 'selected_collections' ? wishes.collections : [], letter: wishes.letter, donations: wishes.donations,
      keepers: wishes.keepers.map((k) => (k.person ? { person: k.person } : { name: k.name, contact: k.contact })),
    }))
    settleDictated()
    setSaved(true)
  }
  const save = () => run(keep)
  // Everything on the page is saved first, so that the spoken words come after what is typed. It may ask to confirm who is speaking.
  const beforeSpeaking = () => keep().catch((e) => {
    if (e instanceof ApiFailure && e.code === 'confirmation_required') {
      // The question stands below the form. When it is answered, the person is led back to the button.
      let asked = false
      void run(async () => { if (!asked) { asked = true; throw e } else { await keep(); part.current?.scrollIntoView({ block: 'center', behavior: 'smooth' }) } })
    }
    throw e
  })
  const reread = () => run(async () => { const { letter } = await api<Legacy>('GET', '/me/legacy'); setWishes((w) => w && { ...w, letter }) })
  const write = () => { const field = document.querySelector<HTMLTextAreaElement>('[name=letter]'); field?.focus(); field?.scrollIntoView({ block: 'center', behavior: 'smooth' }) }
  return (
    <section>
      <h1>{t.legacy.title}</h1>
      <p className="lead">{t.legacy.lead}</p>
      <Form onSubmit={save}>
        <div className="page-blocks">
          <section className="page-block">
            <h2>{t.legacy.keeper}</h2>
            <p>{t.legacy.keeperLead}</p>
            <div className="topic-part pastel pastel-mint">
            <Choose t={t} name="keeper" label={t.legacy.main} value={first} people={people} taken={second?.person} onChange={(k) => put({ keepers: k ? [k, ...wishes.keepers.slice(1)] : wishes.keepers.slice(1) })} />
            {first && <Choose t={t} name="second" label={t.legacy.second} value={second} people={people} taken={first.person} onChange={(k) => put({ keepers: k ? [first, k] : [first] })} />}
            </div>
          </section>
          <section className="page-block">
            <h2 id="what">{t.legacy.what}</h2>
            <div className="topic-part pastel pastel-cream" role="radiogroup" aria-labelledby="what">
              <ul className="list rows">
                {MODES.map((m) => (
                  <li key={m} className="option">
                    <label className="tick"><input type="radio" name="mode" value={m} checked={wishes.mode === m} onChange={() => put({ mode: m })} /><span>{t.legacy.modes[m][0]}<small>{t.legacy.modes[m][1]}</small></span></label>
                    {m === 'selected_collections' && wishes.mode === m && (
                      <div className="panel">
                        {collections.length === 0 && <p>{t.legacy.noCollections} <a className="link" href="#/collections">{t.collections.title}</a></p>}
                        {collections.map((c) => <label key={c.id} className="tick"><input type="checkbox" checked={wishes.collections.includes(c.id)} onChange={() => put({ collections: wishes.collections.includes(c.id) ? wishes.collections.filter((x) => x !== c.id) : [...wishes.collections, c.id] })} /><span>{c.title}</span></label>)}
                      </div>
                    )}
                  </li>
                ))}
              </ul>
            </div>
          </section>
          <section className="page-block">
            <h2>{t.legacy.letter}</h2>
            <div className="topic-part pastel pastel-sky" ref={part}>
            <label>{t.legacy.letterLead}<textarea name="letter" maxLength={5000} rows={4} value={wishes.letter} placeholder={t.legacy.letterExample} onChange={(e) => put({ letter: e.target.value })} /></label>
              <SpeakNote t={t} kind="legacy" of="" longest={LETTER_MAX_MS} hasText={Boolean(wishes.letter.trim())} able={user.features.understood} first={t.legacy.speak} onSent={() => setSpoken((n) => n + 1)} before={beforeSpeaking} />
              <Notes t={t} kind="legacy" able={user.features.understood} version={spoken} onWrite={write} onText={reread} />
            </div>
          </section>
          <section className="page-block">
            <h2>{t.legacy.donationsTitle}</h2>
            <p>{t.legacy.donationsLead}</p>
            <div className="topic-part pastel pastel-lavender">
            <label className="tick"><input type="checkbox" name="donations" checked={wishes.donations} onChange={() => put({ donations: !wishes.donations })} /><span>{t.legacy.donations}<small>{t.legacy.donationsHint}</small></span></label>
            <p className="tick-after">{t.legacy.donationsOff}</p>
            </div>
          </section>
          {!pending && <p className="row"><button className="main" disabled={busy}>{t.legacy.save}</button> <span role="status">{saved ? t.profile.saved : ''}</span></p>}
        </div>
      </Form>
      <div ref={question}>{pending && <Confirm t={t} user={user} onDone={() => run(pending.work)} onCancel={forget} onLost={() => {}} />}</div>
      <Problem>{error}</Problem>
      <p className="panel">{t.legacy.honest}</p>
      <p className="links"><a className="link" href="#/memories">{t.memories.back}</a></p>
    </section>
  )
}

/** Somebody close trusts this person with their archive. `all`: also those to whom they have already agreed. */
export function Keeping({ t, all = false }: { t: Text; all?: boolean }) {
  type Entrusted = { items: { id: string; name: string; agreed: boolean; reported: boolean }[] }
  const [data, setData] = useFresh<Entrusted>('/keeping')
  const { busy, error, run } = useAction(t)
  const reply = (person: string, yes: boolean) => run(async () => setData(await api<Entrusted>(yes ? 'POST' : 'DELETE', `/keeping/${person}`)))
  const agreed = data?.items.filter((p) => p.agreed) ?? []
  return (
    <>
      {data?.items.filter((p) => !p.agreed).map((p) => (
        <section key={p.id} className="panel ask notice">
          <p><b>{p.name}</b> {t.legacy.asks}</p>
          <p>{t.legacy.asksLead}</p>
          <div className="big">
            <button className="main" disabled={busy} onClick={() => reply(p.id, true)}>{t.legacy.agree}</button>
            <button className="link" disabled={busy} onClick={() => reply(p.id, false)}>{t.legacy.refuse}</button>
          </div>
        </section>
      ))}
      {all && agreed.length > 0 && (
        <section className="later">
          <h2>{t.legacy.entrusted}</h2>
          <ul className="list">{agreed.map((p) => <li key={p.id} className="wraps"><b>{p.name}</b><span className="row"><a className="link" href={`#/farewell/${p.id}`}>{p.reported ? t.farewell.open : t.farewell.begin}</a><button className="link" disabled={busy} onClick={() => reply(p.id, false)}>{t.legacy.stepBack}</button></span></li>)}</ul>
        </section>
      )}
      <Problem>{error}</Problem>
    </>
  )
}
