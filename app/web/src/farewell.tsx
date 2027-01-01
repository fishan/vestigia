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
  const [confirming, setConfirming] = useState(false)
  const { busy, error, run, pending, forget } = useGuarded(t)
  const path = `/keeping/${person}/death`
  useEffect(() => { run(async () => setData(await api('GET', path))) }, [])
  if (!data) return <Problem>{error}</Problem>
  const { name, report } = data
  const take = (r: { report: Report }) => { setConfirming(false); setData({ name, report: r.report }) }
  const send = (file: File | undefined) => file && run(async () => {
    if (!TYPES.includes(file.type)) throw new ApiFailure('document_kind')
    if (file.size > 10 * 1024 ** 2) throw new ApiFailure('document_size')
    const bytes = await file.arrayBuffer()
    take(await api<{ report: Report }>('PUT', `${path}/document?type=${encodeURIComponent(file.type)}`, new Blob([bytes], { type: 'application/octet-stream' }), { 'X-Part-SHA256': await hashOf(bytes) }))
  })
  return (
    <section className="card tell-card">
      <h1>{name}</h1>
      <div className="page-blocks">
        {!report ? (
          <section className="page-block pastel pastel-sky">
            <p className="lead" style={{ marginBottom: '1rem' }}>{t.farewell.sorry}</p>
            <p>{t.farewell.what}</p>
            <ul className="steps">{t.farewell.steps.map((x) => <li key={x}>{x}</li>)}</ul>
            {!pending && (confirming ? (
              <div className="confirm-inline">
                <p><b>{t.farewell.reportConfirm}</b></p>
                <p className="row">
                  <button type="button" className="danger" disabled={busy} onClick={() => run(async () => take(await api<{ report: Report }>('POST', path)))}>{t.farewell.reportYes}</button>
                  <button type="button" className="quiet" onClick={() => setConfirming(false)}>{t.confirm.cancel}</button>
                </p>
              </div>
            ) : (
              <p className="row" style={{ marginBottom: 0 }}>
                <button type="button" className="main" disabled={busy} onClick={() => setConfirming(true)}>{t.farewell.report}</button>
              </p>
            ))}
          </section>
        ) : (
          <section className="page-block pastel pastel-cream">
            <p className="lead" style={{ marginBottom: '1rem' }}>{report.status === 'verified' ? t.farewell.verified : `${t.farewell.received} ${until(language, report.at)}`}</p>
            {report.status === 'open' && (
              <>
                <p>{report.document ? `${t.farewell.documentHere} ${until(language, report.from)}` : t.farewell.documentLead}</p>
                <label className={`button ${report.document ? 'quiet' : 'main'} file`}>{report.document ? t.farewell.documentOther : t.farewell.document}
                  <input type="file" name="document" accept={TYPES.join()} disabled={busy} onChange={(e) => { send(e.target.files?.[0]); e.target.value = '' }} />
                </label>
                <p className="hint after">{t.farewell.documentSafe}</p>
                {report.mine && <p className="links"><button type="button" className="link" disabled={busy} onClick={() => run(async () => take(await api<{ report: Report }>('DELETE', path)))}>{t.farewell.mistake}</button></p>}
              </>
            )}
          </section>
        )}
        {pending && <Confirm t={t} user={user} onDone={() => run(pending.work)} onCancel={forget} onLost={() => {}} />}
      </div>
      <Problem>{error}</Problem>
      <p className="links"><a className="link" href="#/people">{t.people.title}</a></p>
    </section>
  )
}
