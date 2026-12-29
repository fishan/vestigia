import { useEffect, useState } from 'react'
import { api, ApiFailure, type User } from './api.ts'
import { Problem, useAction } from './parts.tsx'
import { hashOf } from './stories.ts'
import type { Language, Text } from './text.ts'
import { Confirm, useGuarded } from './ways.tsx'

const day = (language: Language, at: string) => new Intl.DateTimeFormat(language, { dateStyle: 'long' }).format(new Date(at))
/** At the end of a sentence. In Russian the date may end with a full stop of its own. */
const until = (language: Language, at: string) => day(language, at).replace(/\.?$/, '.')

export type Reported = { by: string; at: string }
/** Stands above every page until the person presses the button. Nothing else is asked of them. */
export function AreYouWell({ t, language, reported, onDone }: { t: Text; language: Language; reported: Reported; onDone: () => void }) {
  const { busy, error, run } = useAction(t)
  return (
    <section className="panel notice alive" role="alert">
      <h2>{t.farewell.glad}</h2>
      <p>{t.farewell.told} <b>{reported.by}</b>, {until(language, reported.at)} {t.farewell.toldMore}</p>
      <div className="big"><button className="main" disabled={busy} onClick={() => run(async () => { await api('POST', '/me/alive'); onDone() })}>{t.farewell.alive}</button></div>
      <Problem>{error}</Problem>
    </section>
  )
}

type Report = { status: 'open' | 'verified'; at: string; mine: boolean; document: boolean; from: string } | null
const TYPES = ['application/pdf', 'image/jpeg', 'image/png']

/** For the keeper of an archive. */
export function FarewellPage({ t, user, language, person }: { t: Text; user: User; language: Language; person: string }) {
  const [data, setData] = useState<{ name: string; report: Report } | null>(null)
  const { busy, error, run, pending, forget } = useGuarded(t)
  const path = `/keeping/${person}/death`
  useEffect(() => { run(async () => setData(await api('GET', path))) }, [])
  if (!data) return <Problem>{error}</Problem>
  const { name, report } = data
  const take = (r: { report: Report }) => setData({ name, report: r.report })
  const send = (file: File | undefined) => file && run(async () => {
    if (!TYPES.includes(file.type)) throw new ApiFailure('document_kind')
    if (file.size > 10 * 1024 ** 2) throw new ApiFailure('document_size')
    const bytes = await file.arrayBuffer()
    take(await api<{ report: Report }>('PUT', `${path}/document?type=${encodeURIComponent(file.type)}`, new Blob([bytes], { type: 'application/octet-stream' }), { 'X-Part-SHA256': await hashOf(bytes) }))
  })
  return (
    <section>
      <h1>{name}</h1>
      {!report ? (
        <>
          <p className="lead">{t.farewell.sorry}</p>
          <p>{t.farewell.what}</p>
          <ul>{t.farewell.steps.map((x) => <li key={x}>{x}</li>)}</ul>
          {!pending && <p className="row"><button className="main" disabled={busy} onClick={() => run(async () => take(await api<{ report: Report }>('POST', path)))}>{t.farewell.report}</button></p>}
        </>
      ) : (
        <>
          <p className="lead">{report.status === 'verified' ? t.farewell.verified : `${t.farewell.received} ${until(language, report.at)}`}</p>
          {report.status === 'open' && (
            <>
              <p>{report.document ? `${t.farewell.documentHere} ${until(language, report.from)}` : t.farewell.documentLead}</p>
              <label className={`button ${report.document ? 'quiet' : 'main'} file`}>{report.document ? t.farewell.documentOther : t.farewell.document}
                <input type="file" name="document" accept={TYPES.join()} disabled={busy} onChange={(e) => { send(e.target.files?.[0]); e.target.value = '' }} />
              </label>
              <p className="hint after">{t.farewell.documentSafe}</p>
              {report.mine && <p className="links"><button className="link" disabled={busy} onClick={() => run(async () => take(await api<{ report: Report }>('DELETE', path)))}>{t.farewell.mistake}</button></p>}
            </>
          )}
        </>
      )}
      {pending && <Confirm t={t} user={user} onDone={() => run(pending.work)} onCancel={forget} onLost={() => {}} />}
      <Problem>{error}</Problem>
      <p className="links"><a className="link" href="#/people">{t.people.title}</a></p>
    </section>
  )
}

type Check = { id: string; person: string; by: string; at: string; from: string; mime: string; checked: boolean; others: number }
/** For the few who look at documents. The picture is loaded together with its hash, so that they agree with exactly what they have seen. */
function OneCheck({ t, language, item, onDecide }: { t: Text; language: Language; item: Check; onDecide: (good: boolean, sha256: string) => void }) {
  const [seen, setSeen] = useState<{ url: string; sha256: string } | null>(null)
  const { busy, error, run } = useAction(t)
  useEffect(() => () => { if (seen) URL.revokeObjectURL(seen.url) }, [seen])
  const look = () => run(async () => {
    const reply = await fetch(`/api/v1/checks/${item.id}/document`)
    if (!reply.ok) throw new ApiFailure('not_found')
    setSeen({ url: URL.createObjectURL(await reply.blob()), sha256: reply.headers.get('X-Document') ?? '' })
  })
  const early = Date.parse(item.from) > Date.now()
  return (
    <li className="check">
      <span><b>{item.person}</b><small>{t.farewell.from}: {item.by} · {day(language, item.at)}</small><small>{t.farewell.agreed}: {item.others + (item.checked ? 1 : 0)} / 2</small></span>
      {!seen ? <button className="quiet" disabled={busy} onClick={look}>{t.farewell.look}</button> : (
        <div>
          {item.mime === 'application/pdf' ? <p><a className="quiet button" href={seen.url} download="document.pdf">{t.farewell.save}</a></p> : <img src={seen.url} alt={t.farewell.documentName} />}
          {early && <p>{t.farewell.early} {until(language, item.from)}</p>}
          <p className="row">
            <button className="main" disabled={early || item.checked} onClick={() => onDecide(true, seen.sha256)}>{t.farewell.good}</button>
            <button className="quiet" onClick={() => onDecide(false, seen.sha256)}>{t.farewell.bad}</button>
          </p>
        </div>
      )}
      <Problem>{error}</Problem>
    </li>
  )
}

export function ChecksPage({ t, user, language }: { t: Text; user: User; language: Language }) {
  const [items, setItems] = useState<Check[] | null>(null)
  const { error, run, pending, forget } = useGuarded(t)
  useEffect(() => { run(async () => setItems((await api<{ items: Check[] }>('GET', '/checks')).items)) }, [])
  const decide = (item: Check, good: boolean, sha256: string) => run(async () => setItems((await api<{ items: Check[] }>('POST', `/checks/${item.id}`, { good, sha256 })).items))
  return (
    <section>
      <h1>{t.farewell.checks}</h1>
      <p className="lead">{t.farewell.checksLead}</p>
      {items?.length === 0 && <p>{t.farewell.none}</p>}
      <ul className="list">{items?.map((x) => <OneCheck key={`${x.id}-${x.checked}`} t={t} language={language} item={x} onDecide={(good, sha256) => decide(x, good, sha256)} />)}</ul>
      {pending && <Confirm t={t} user={user} onDone={() => run(pending.work)} onCancel={forget} onLost={() => {}} />}
      <Problem>{error}</Problem>
    </section>
  )
}
